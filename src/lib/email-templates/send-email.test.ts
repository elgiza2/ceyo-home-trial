import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  poolSecret: vi.fn(),
  sendLovableEmail: vi.fn(),
}));

vi.mock("@/lib/keys/secrets.server", () => ({ poolSecret: mocks.poolSecret }));
vi.mock("@lovable.dev/email-js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@lovable.dev/email-js")>();
  return { ...actual, sendLovableEmail: mocks.sendLovableEmail };
});

import { sendTemplateEmail } from "./send-email";

describe("sendTemplateEmail", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.poolSecret.mockImplementation((name: string) =>
      Promise.resolve(name === "LOVABLE_API_KEY" ? "test-email-key" : null),
    );
    mocks.sendLovableEmail.mockResolvedValue({ status: "sent" });
  });

  it("uses Ceyo and the verified sender domain for managed delivery", async () => {
    const result = await sendTemplateEmail("task_completed", "person@example.test", {
      idempotencyKey: "task-completed-test-1",
      templateData: { eyebrow: "Task finished", title: "Ready", message: "Your result is ready." },
    });

    expect(result).toEqual({ sent: true });
    const [message, options] = mocks.sendLovableEmail.mock.calls[0] ?? [];
    expect(message).toMatchObject({
      to: "person@example.test",
      from: { name: "Ceyo", address: "noreply@notify.ceyo.si" },
      sender_domain: "notify.ceyo.si",
      purpose: "transactional",
      label: "task_completed",
      idempotency_key: "task-completed-test-1",
    });
    expect(options).toMatchObject({ apiKey: "test-email-key" });
    expect(message.html).toContain("Ceyo");
    expect(message.text).toContain("Your result is ready.");
  });
});
