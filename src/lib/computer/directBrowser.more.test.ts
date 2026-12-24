// @vitest-environment node
import { describe, expect, it, vi, afterEach } from "vitest";
import { directBrowser } from "./directBrowser.server";

type Listener = (event: { data?: string }) => void;

class FakeSocket {
  static instances: FakeSocket[] = [];
  /** DOM target the inspection evaluate reports (benign by default). */
  static domTarget: Record<string, unknown> | null = { tag: "BUTTON", type: "button", text: "Go", inForm: false };
  url: string;
  sent: string[] = [];
  closed = false;
  navigateErrorText: string | null = null;
  private listeners = new Map<string, Listener[]>();

  constructor(url: string) {
    this.url = url;
    FakeSocket.instances.push(this);
    queueMicrotask(() => this.emit("open", {}));
  }
  addEventListener(type: string, fn: Listener) {
    const list = this.listeners.get(type) ?? [];
    list.push(fn);
    this.listeners.set(type, list);
  }
  removeEventListener() {}
  emit(type: string, event: { data?: string }) {
    for (const fn of this.listeners.get(type) ?? []) fn(event);
  }
  send(data: string) {
    this.sent.push(data);
    const msg = JSON.parse(data);
    let result: unknown = {};
    switch (msg.method) {
      case "Target.getTargets":
        result = { targetInfos: [{ type: "page", targetId: "t1" }] };
        break;
      case "Target.attachToTarget":
        result = { sessionId: "s1" };
        break;
      case "Page.navigate":
        result = this.navigateErrorText ? { errorText: this.navigateErrorText } : { loaderId: "L1" };
        break;
      case "Page.getFrameTree":
        result = { frameTree: { frame: { loaderId: "L1" } } };
        break;
      case "Runtime.evaluate": {
        const expr: string = msg.params?.expression ?? "";
        if (expr.includes("const describe")) {
          result = { result: { value: { url: "https://example.com/login", target: FakeSocket.domTarget } } };
        } else if (expr === "location.href") result = { result: { value: "https://example.com/login" } };
        else if (expr.includes("location.href !== 'about:blank'")) result = { result: { value: true } };
        else if (expr.includes("url:location.href")) {
          result = { result: { value: { url: "https://example.com", text: "page text", controls: [{ tag: "BUTTON", id: "go", text: "Go" }] } } };
        } else result = { result: { value: undefined } };
        break;
      }
      case "Page.captureScreenshot":
        result = { data: "x".repeat(200) };
        break;
      default:
        result = {};
    }
    queueMicrotask(() => this.emit("message", { data: JSON.stringify({ id: msg.id, result }) }));
  }
  close() {
    this.closed = true;
  }
}

afterEach(() => {
  vi.unstubAllGlobals();
  FakeSocket.instances = [];
  FakeSocket.domTarget = { tag: "BUTTON", type: "button", text: "Go", inForm: false };
});

function installSocket() {
  vi.stubGlobal("WebSocket", FakeSocket);
}

describe("directBrowser over a Node WebSocket", () => {
  it("reads a page and returns url, text and controls", async () => {
    installSocket();
    const out = await directBrowser("wss://cdp.example.com/session", { action: "read" });
    expect(out.url).toBe("https://example.com");
    expect(out.text).toBe("page text");
    expect(out.controls).toEqual([{ tag: "BUTTON", id: "go", text: "Go" }]);
    expect(out.shot).toBe("x".repeat(200));
    const socket = FakeSocket.instances[0];
    expect(socket.closed).toBe(true);
    expect(socket.sent[0]).toContain("Target.getTargets");
  });

  it("captures a screenshot for look", async () => {
    installSocket();
    const out = await directBrowser("wss://cdp.example.com/session", { action: "look" });
    expect(out.shot).toBe("x".repeat(200));
  });

  it("navigates, waits for readiness, then observes", async () => {
    installSocket();
    const out = await directBrowser("wss://cdp.example.com/session", { action: "navigate", url: "https://example.com" });
    expect(out.url).toBe("https://example.com");
    const socket = FakeSocket.instances[0];
    const methods = socket.sent.map((s) => JSON.parse(s).method);
    expect(methods).toContain("Page.navigate");
    expect(methods).toContain("Page.getFrameTree");
    const nav = JSON.parse(socket.sent.find((s) => JSON.parse(s).method === "Page.navigate")!);
    expect(nav.params.url).toBe("https://example.com");
  });

  it("rejects a navigation error from the page", async () => {
    installSocket();
    const orig = FakeSocket.prototype.send;
    FakeSocket.prototype.send = function (this: FakeSocket, data: string) {
      this.navigateErrorText = "net::ERR_NAME_NOT_RESOLVED";
      return orig.call(this, data);
    };
    try {
      await expect(directBrowser("wss://cdp.example.com/session", { action: "navigate", url: "https://bad.example" })).rejects.toThrow("Navigation failed: net::ERR_NAME_NOT_RESOLVED");
    } finally {
      FakeSocket.prototype.send = orig;
    }
  });

  it("rejects unsupported keys for press", async () => {
    installSocket();
    await expect(directBrowser("wss://cdp.example.com/session", { action: "press", selector: "input", value: "F1" })).rejects.toThrow("Unsupported key");
  });

  it("sends key down/up events for supported keys", async () => {
    installSocket();
    // Enter in a real search field is ungated; anywhere else it submits.
    FakeSocket.domTarget = { tag: "INPUT", type: "search", name: "q" };
    const out = await directBrowser("wss://cdp.example.com/session", { action: "press", selector: "input", value: "Enter" });
    expect(out.url).toBe("https://example.com");
    const socket = FakeSocket.instances[0];
    const keyEvents = socket.sent.map((s) => JSON.parse(s)).filter((m) => m.method === "Input.dispatchKeyEvent");
    expect(keyEvents).toHaveLength(2);
    expect(keyEvents[0].params).toMatchObject({ type: "keyDown", key: "Enter", windowsVirtualKeyCode: 13, text: "\r" });
    expect(keyEvents[1].params).toMatchObject({ type: "keyUp", key: "Enter" });
  });

  it("clicks at coordinates and types text", async () => {
    installSocket();
    await directBrowser("wss://cdp.example.com/session", { action: "click_at", x: 100, y: 200 });
    const socket = FakeSocket.instances[0];
    const mouse = socket.sent.map((s) => JSON.parse(s)).filter((m) => m.method === "Input.dispatchMouseEvent");
    expect(mouse).toHaveLength(2);
    expect(mouse[0].params).toMatchObject({ type: "mousePressed", x: 100, y: 200 });
    expect(mouse[1].params).toMatchObject({ type: "mouseReleased", x: 100, y: 200 });

    FakeSocket.instances = [];
    await directBrowser("wss://cdp.example.com/session", { action: "type_text", value: "hello" });
    const socket2 = FakeSocket.instances[0];
    const typed = socket2.sent.map((s) => JSON.parse(s)).filter((m) => m.method === "Input.insertText");
    expect(typed).toHaveLength(1);
    expect(typed[0].params.text).toBe("hello");
  });

  it("rejects a non-wss/https endpoint", async () => {
    installSocket();
    await expect(directBrowser("http://cdp.example.com/session", { action: "read" })).rejects.toThrow("Invalid browser endpoint");
    await expect(directBrowser("ftp://cdp.example.com/session", { action: "read" })).rejects.toThrow("Invalid browser endpoint");
  });
});

describe("directBrowser DOM gate + vault origin binding", () => {
  const evaluates = (socket: FakeSocket) =>
    socket.sent.map((s) => JSON.parse(s)).filter((m) => m.method === "Runtime.evaluate").map((m) => String(m.params.expression));

  it("a Send button behind an innocent selector is blocked, nothing clicked", async () => {
    installSocket();
    FakeSocket.domTarget = { tag: "BUTTON", type: "button", text: "Send message", inForm: false };
    const out = await directBrowser("wss://cdp.example.com/session", { action: "click", selector: "#btn1", question: "open the menu" });
    expect(out.blocked?.kind).toBe("approval");
    expect(out.url).toBe("https://example.com/login");
    expect(evaluates(FakeSocket.instances[0]).some((e) => e.includes(".click()"))).toBe(false);
  });

  it("the same click runs when the user approved it", async () => {
    installSocket();
    FakeSocket.domTarget = { tag: "BUTTON", type: "button", text: "Send message", inForm: false };
    const out = await directBrowser("wss://cdp.example.com/session", { action: "click", selector: "#btn1" }, { approved: true });
    expect(out.blocked).toBeUndefined();
    expect(evaluates(FakeSocket.instances[0]).some((e) => e.includes(".click()"))).toBe(true);
  });

  it("typing into a real password field is blocked as secret, even approved", async () => {
    installSocket();
    FakeSocket.domTarget = { tag: "INPUT", type: "password", id: "f2" };
    const out = await directBrowser("wss://cdp.example.com/session", { action: "fill", selector: "#f2", value: "hunter2" }, { approved: true });
    expect(out.blocked?.kind).toBe("secret");
    expect(evaluates(FakeSocket.instances[0]).some((e) => e.includes("hunter2"))).toBe(false);
  });

  it("a server vault fill may type the password, guarded by expected_host in the same evaluation", async () => {
    installSocket();
    FakeSocket.domTarget = { tag: "INPUT", type: "password", id: "pw" };
    const out = await directBrowser(
      "wss://cdp.example.com/session",
      { action: "fill", selector: "#pw", value: "s3cret", expected_host: "login.example.com" },
      { vaultFill: true },
    );
    expect(out.blocked).toBeUndefined();
    const fillExpr = evaluates(FakeSocket.instances[0]).find((e) => e.includes("s3cret")) ?? "";
    expect(fillExpr).toContain("Vault origin mismatch");
    expect(fillExpr).toContain('host.endsWith(".example.com")');
  });

  it("inspect_url returns only the actual page URL", async () => {
    installSocket();
    const out = await directBrowser("wss://cdp.example.com/session", { action: "inspect_url" });
    expect(out).toEqual({ url: "https://example.com/login", text: "", controls: [] });
  });
});
