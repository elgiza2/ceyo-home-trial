// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const emailMock = vi.hoisted(() => ({
  send: vi.fn(),
  smtp: vi.fn(),
}));
vi.mock("./smtp.server", () => ({
  sendSmtpEmail: (...args: unknown[]) => emailMock.smtp(...args),
}));
vi.mock("@lovable.dev/email-js", () => ({
  sendLovableEmail: (...args: unknown[]) => emailMock.send(...args),
  EmailAPIError: class extends Error {
    code: string;
    constructor(message: string, code: string) {
      super(message);
      this.code = code;
    }
  },
}));

import { sendTemplateEmail } from "./send-email";

beforeEach(() => {
  vi.clearAllMocks();
  emailMock.send.mockResolvedValue(undefined);
  emailMock.smtp.mockResolvedValue(undefined);
  delete process.env.LOVABLE_API_KEY;
  delete process.env.LOVABLE_SEND_URL;
  delete process.env.HOSTINGER_SMTP_USER;
  delete process.env.HOSTINGER_SMTP_PASSWORD;
});

afterEach(() => {
  delete process.env.LOVABLE_API_KEY;
  delete process.env.LOVABLE_SEND_URL;
  delete process.env.HOSTINGER_SMTP_USER;
  delete process.env.HOSTINGER_SMTP_PASSWORD;
});

describe("sendTemplateEmail", () => {
  it("rejects an unknown template", async () => {
    await expect(sendTemplateEmail("nope", "a@b.com")).rejects.toThrow(
      "Template 'nope' not found. Available: welcome, trial_day2, trial_expiry_24h, task_completed, account_notice",
    );
  });

  it("requires a recipient when the template has no fixed one", async () => {
    await expect(sendTemplateEmail("welcome", "")).rejects.toThrow("Recipient is required");
  });

  it("requires the email sender to be configured", async () => {
    await expect(sendTemplateEmail("welcome", "a@b.com")).rejects.toThrow("No email sender is configured");
  });

  it("sends the welcome template through the managed email API", async () => {
    process.env.LOVABLE_API_KEY = "key-1";
    const res = await sendTemplateEmail("welcome", "alex@example.com", { templateData: { name: "Alex" }, idempotencyKey: "k-1", replyTo: "support@ceyo.si" });
    expect(res).toEqual({ sent: true });
    expect(emailMock.send).toHaveBeenCalledTimes(1);
    const [payload, opts] = emailMock.send.mock.calls[0];
    expect(payload.to).toBe("alex@example.com");
    expect(payload.from).toEqual({ name: "Ceyo", address: "noreply@ceyo.si" });
    expect(payload.sender_domain).toBe("notify.ceyo.si");
    expect(payload.subject).toBe("Welcome to Ceyo, Alex");
    expect(payload.purpose).toBe("transactional");
    expect(payload.label).toBe("welcome");
    expect(payload.idempotency_key).toBe("k-1");
    expect(payload.reply_to).toBe("support@ceyo.si");
    expect(payload.html).toContain("Welcome, Alex.");
    expect(payload.text).toContain("Welcome, Alex.");
    expect(opts).toEqual({ apiKey: "key-1", sendUrl: undefined });
  });

  it("uses the static subject for task_completed", async () => {
    process.env.LOVABLE_API_KEY = "key-1";
    await sendTemplateEmail("task_completed", "a@b.com");
    expect(emailMock.send.mock.calls[0][0].subject).toBe("Your Ceyo task is ready");
  });

  it("reports a suppressed recipient instead of throwing", async () => {
    process.env.LOVABLE_API_KEY = "key-1";
    const { EmailAPIError } = await import("@lovable.dev/email-js");
    emailMock.send.mockRejectedValueOnce(new EmailAPIError("suppressed", "recipient_suppressed"));
    expect(await sendTemplateEmail("welcome", "a@b.com")).toEqual({ sent: false, reason: "recipient_suppressed" });
  });

  it("rethrows non-suppression failures", async () => {
    process.env.LOVABLE_API_KEY = "key-1";
    emailMock.send.mockRejectedValueOnce(new Error("api down"));
    await expect(sendTemplateEmail("welcome", "a@b.com")).rejects.toThrow("api down");
  });

  it("uses the Hostinger SMTP path when configured and skips the managed API", async () => {
    process.env.HOSTINGER_SMTP_USER = "support@ceyo.si";
    process.env.HOSTINGER_SMTP_PASSWORD = "secret";
    const res = await sendTemplateEmail("welcome", "a@b.com", { replyTo: "support@ceyo.si" });
    expect(res).toEqual({ sent: true });
    expect(emailMock.send).not.toHaveBeenCalled();
    expect(emailMock.smtp).toHaveBeenCalledTimes(1);
    const [config, message] = emailMock.smtp.mock.calls[0];
    expect(config).toMatchObject({ host: "smtp.hostinger.com", port: 465, user: "support@ceyo.si", from: "support@ceyo.si" });
    expect(message.to).toBe("a@b.com");
    expect(message.replyTo).toBe("support@ceyo.si");
    expect(message.html).toContain("Welcome");
    expect(message.text).toContain("Welcome");
  });
});
