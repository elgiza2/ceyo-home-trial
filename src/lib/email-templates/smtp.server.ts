/**
 * Minimal server-only SMTP sender for Hostinger.
 *
 * Why not worker-mailer: it imports `cloudflare:sockets`, which breaks the
 * Vercel (Nitro/Node) production build even though the import was dynamic.
 * Node's built-in net/tls works on Vercel and in local tests; on a runtime
 * without Node sockets this throws a clear error and the caller can fall
 * back to the managed email API instead of failing the whole deployment.
 */

export interface SmtpConfig {
  host: string;
  port: number;
  user: string;
  pass: string;
  from: string;
  name: string;
}

export interface SmtpMessage {
  to: string;
  subject: string;
  html: string;
  text: string;
  replyTo?: string;
}

type SocketLike = {
  write: (data: string) => void;
  end: () => void;
  destroy: () => void;
  setTimeout: (ms: number, cb: () => void) => void;
  on: (event: string, cb: (...args: never[]) => void) => void;
  once: (event: string, cb: (...args: never[]) => void) => void;
};

const TIMEOUT_MS = 20_000;

function encodeHeader(value: string): string {
  // RFC 2047 encoded-word for non-ASCII (Arabic subjects/names); plain ASCII
  // passes through. CR/LF are stripped so a subject can never inject headers.
  const clean = value.replace(/[\r\n]+/g, " ").trim();
  if (/^[\x20-\x7e]*$/.test(clean)) return clean;
  return `=?UTF-8?B?${Buffer.from(clean, "utf8").toString("base64")}?=`;
}

function address(name: string, email: string): string {
  const cleanEmail = email.replace(/[\r\n<>]+/g, "").trim();
  return name ? `${encodeHeader(name)} <${cleanEmail}>` : cleanEmail;
}

/** Build the RFC 5322 message (multipart/alternative, base64 bodies). */
export function buildMimeMessage(config: SmtpConfig, message: SmtpMessage): string {
  const boundary = `ceyo-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  const b64 = (s: string) =>
    Buffer.from(s, "utf8").toString("base64").replace(/(.{76})/g, "$1\r\n");
  const headers = [
    `From: ${address(config.name, config.from)}`,
    `To: ${address("", message.to)}`,
    ...(message.replyTo ? [`Reply-To: ${address("", message.replyTo)}`] : []),
    `Subject: ${encodeHeader(message.subject)}`,
    `Date: ${new Date().toUTCString()}`,
    `Message-ID: <${boundary}@ceyo.si>`,
    "MIME-Version: 1.0",
    `Content-Type: multipart/alternative; boundary="${boundary}"`,
  ];
  return [
    ...headers,
    "",
    `--${boundary}`,
    'Content-Type: text/plain; charset="UTF-8"',
    "Content-Transfer-Encoding: base64",
    "",
    b64(message.text),
    `--${boundary}`,
    'Content-Type: text/html; charset="UTF-8"',
    "Content-Transfer-Encoding: base64",
    "",
    b64(message.html),
    `--${boundary}--`,
    "",
  ].join("\r\n");
}

/** Dot-stuffing for the DATA phase (RFC 5321 §4.5.2). */
export function dotStuff(data: string): string {
  return data.replace(/\r\n\./g, "\r\n..").replace(/^\./, "..");
}

class SmtpSession {
  private buffer = "";
  private waiters: Array<{ resolve: (line: string) => void; reject: (e: Error) => void }> = [];
  private lines: string[] = [];
  private failure: Error | null = null;

  constructor(private socket: SocketLike) {
    socket.on("data", ((chunk: Buffer | string) => {
      this.buffer += chunk.toString();
      let idx: number;
      while ((idx = this.buffer.indexOf("\r\n")) >= 0) {
        const line = this.buffer.slice(0, idx);
        this.buffer = this.buffer.slice(idx + 2);
        const waiter = this.waiters.shift();
        if (waiter) waiter.resolve(line);
        else this.lines.push(line);
      }
    }) as never);
    socket.on("error", ((err: Error) => this.fail(err)) as never);
    socket.setTimeout(TIMEOUT_MS, () => this.fail(new Error("SMTP connection timed out")));
  }

  private fail(err: Error) {
    if (this.failure) return;
    this.failure = err;
    for (const w of this.waiters.splice(0)) w.reject(err);
    try { this.socket.destroy(); } catch { /* already gone */ }
  }

  private nextLine(): Promise<string> {
    if (this.failure) return Promise.reject(this.failure);
    const queued = this.lines.shift();
    if (queued !== undefined) return Promise.resolve(queued);
    return new Promise((resolve, reject) => this.waiters.push({ resolve, reject }));
  }

  /** Read a (possibly multiline) SMTP reply; returns its 3-digit code. */
  async readReply(): Promise<{ code: number; text: string }> {
    let text = "";
    for (;;) {
      const line = await this.nextLine();
      text += (text ? "\n" : "") + line;
      const m = /^(\d{3})([ -])/.exec(line);
      if (!m) throw new Error(`Unexpected SMTP reply: ${line.slice(0, 120)}`);
      if (m[2] === " ") return { code: Number(m[1]), text };
    }
  }

  async command(line: string, expect: number[]): Promise<string> {
    this.socket.write(`${line}\r\n`);
    const { code, text } = await this.readReply();
    if (!expect.includes(code)) {
      // Never echo credentials: AUTH payloads are base64, but keep errors clean.
      throw new Error(`SMTP command failed (${code}): ${text.slice(0, 200)}`);
    }
    return text;
  }

  writeRaw(data: string) {
    this.socket.write(data);
  }

  close() {
    try { this.socket.end(); } catch { /* ignore */ }
  }
}

async function connect(config: SmtpConfig): Promise<{ session: SmtpSession; upgrade?: () => Promise<SmtpSession> }> {
  const secure = config.port === 465;
  if (secure) {
    const tls = await import("node:tls");
    const socket = tls.connect({ host: config.host, port: config.port, servername: config.host });
    await new Promise<void>((resolve, reject) => {
      socket.once("secureConnect", resolve);
      socket.once("error", reject);
    });
    return { session: new SmtpSession(socket as unknown as SocketLike) };
  }
  const net = await import("node:net");
  const socket = net.connect({ host: config.host, port: config.port });
  await new Promise<void>((resolve, reject) => {
    socket.once("connect", resolve);
    socket.once("error", reject);
  });
  const session = new SmtpSession(socket as unknown as SocketLike);
  return {
    session,
    upgrade: async () => {
      const tls = await import("node:tls");
      const secureSocket = tls.connect({ socket, servername: config.host });
      await new Promise<void>((resolve, reject) => {
        secureSocket.once("secureConnect", resolve);
        secureSocket.once("error", reject);
      });
      return new SmtpSession(secureSocket as unknown as SocketLike);
    },
  };
}

/** Send one message through SMTP AUTH LOGIN. Throws on any failure. */
export async function sendSmtpEmail(config: SmtpConfig, message: SmtpMessage): Promise<void> {
  let { session, upgrade } = await connect(config);
  try {
    const greeting = await session.readReply();
    if (greeting.code !== 220) throw new Error(`SMTP greeting failed (${greeting.code})`);
    const ehlo = await session.command("EHLO ceyo.si", [250]);
    if (upgrade && /STARTTLS/i.test(ehlo)) {
      await session.command("STARTTLS", [220]);
      session = await upgrade();
      await session.command("EHLO ceyo.si", [250]);
    } else if (upgrade) {
      throw new Error("SMTP server does not offer STARTTLS; refusing to send credentials in clear text");
    }
    await session.command("AUTH LOGIN", [334]);
    await session.command(Buffer.from(config.user, "utf8").toString("base64"), [334]);
    await session.command(Buffer.from(config.pass, "utf8").toString("base64"), [235]);
    await session.command(`MAIL FROM:<${config.from.replace(/[\r\n<>]+/g, "")}>`, [250]);
    await session.command(`RCPT TO:<${message.to.replace(/[\r\n<>]+/g, "")}>`, [250, 251]);
    await session.command("DATA", [354]);
    session.writeRaw(`${dotStuff(buildMimeMessage(config, message))}\r\n.\r\n`);
    const done = await session.readReply();
    if (done.code !== 250) throw new Error(`SMTP DATA failed (${done.code}): ${done.text.slice(0, 200)}`);
    await session.command("QUIT", [221]).catch(() => undefined);
  } finally {
    session.close();
  }
}
