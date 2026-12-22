// @vitest-environment node
import { describe, expect, it } from "vitest";
import { render } from "@react-email/render";
import * as React from "react";
import { CeyoAuthEmail } from "./ceyo-auth";
import { CeyoMessage } from "./ceyo-message";
import { MagicLinkEmail } from "./magic-link";
import { RecoveryEmail } from "./recovery";
import { SignupEmail } from "./signup";
import { InviteEmail } from "./invite";
import { EmailChangeEmail } from "./email-change";
import { ReauthenticationEmail } from "./reauthentication";
import { WelcomeEmail, template as welcomeTemplate } from "./welcome";

// React SSR splits interpolated text with <!-- --> comment nodes and escapes
// apostrophes as &#x27;; normalize both before asserting on visible text.
function clean(html: string) {
  return html.replace(/<!--.*?-->/g, "").replace(/&#x27;/g, "'");
}

const AUTH_CASES = [
  {
    name: "magic link",
    el: React.createElement(MagicLinkEmail, { confirmationUrl: "https://web.ceyo.si/confirm", token: "111222" }),
    texts: ["Your sign-in code", "Enter this code in Ceyo to sign in", "111222", "Sign in to Ceyo"],
    note: true,
  },
  {
    name: "recovery",
    el: React.createElement(RecoveryEmail, { confirmationUrl: "https://web.ceyo.si/reset", token: "333444" }),
    texts: ["Reset your password", "choose a new password", "333444", "Reset password"],
    note: false,
  },
  {
    name: "signup",
    el: React.createElement(SignupEmail, { recipient: "alex@example.com", confirmationUrl: "https://web.ceyo.si/confirm", token: "555666" }),
    texts: ["Confirm your email", "to confirm alex@example.com", "555666", "Confirm email"],
    note: true,
  },
  {
    name: "invite",
    el: React.createElement(InviteEmail, { confirmationUrl: "https://web.ceyo.si/invite", token: "777888" }),
    texts: ["You're invited to Ceyo", "Someone invited you", "777888", "Accept invite"],
    note: false,
  },
  {
    name: "email change",
    el: React.createElement(EmailChangeEmail, { oldEmail: "old@example.com", newEmail: "new@example.com", confirmationUrl: "https://web.ceyo.si/confirm", token: "999000" }),
    texts: ["Confirm your new email", "from old@example.com to new@example.com", "999000", "Confirm new email"],
    note: false,
  },
  {
    name: "reauthentication",
    el: React.createElement(ReauthenticationEmail, { token: "123123" }),
    texts: ["Confirm it's you", "Enter this code in Ceyo to continue", "123123"],
    note: true,
  },
] as const;

describe("auth email templates", () => {
  for (const c of AUTH_CASES) {
    it(`renders ${c.name} with title, lead, code and action`, async () => {
      const html = clean(await render(c.el));
      for (const text of c.texts) expect(html).toContain(text);
      // Only some templates carry the "Don't share" note.
      if (c.note) expect(html).toContain("Don't share this email with anyone");
      else expect(html).not.toContain("Don't share this email with anyone");
    });
  }

  it("signup omits the recipient when none is given", async () => {
    const html = clean(await render(React.createElement(SignupEmail, { confirmationUrl: "https://web.ceyo.si/confirm", token: "111" })));
    expect(html).not.toContain("to confirm");
    expect(html).toContain("You're one step away");
  });

  it("email change falls back to the generic lead without addresses", async () => {
    const html = clean(await render(React.createElement(EmailChangeEmail, { token: "111" })));
    expect(html).toContain("You asked to change the email on your Ceyo account");
  });

  it("email change prefers the email prop when oldEmail is missing", async () => {
    const html = clean(await render(React.createElement(EmailChangeEmail, { email: "a@b.com", newEmail: "c@d.com", token: "111" })));
    expect(html).toContain("from a@b.com to c@d.com");
  });

  it("reauthentication has no action button", async () => {
    const html = await render(React.createElement(ReauthenticationEmail, { token: "111" }));
    expect(html).not.toContain("Sign in to Ceyo");
  });
});

describe("CeyoAuthEmail", () => {
  it("renders without token or url", async () => {
    const html = clean(await render(
      React.createElement(CeyoAuthEmail, { preview: "P", eyebrow: "E", title: "T", lead: "L" }),
    ));
    expect(html).toContain("T");
    expect(html).toContain("L");
    expect(html).not.toContain("Your code");
    expect(html).toContain("Don't share this email with anyone");
  });

  it("renders a custom note", async () => {
    const html = await render(
      React.createElement(CeyoAuthEmail, { preview: "P", eyebrow: "E", title: "T", lead: "L", note: "Custom note" }),
    );
    expect(html).toContain("Custom note");
  });

  it("uses safeLink for the action url", async () => {
    const html = await render(
      React.createElement(CeyoAuthEmail, { preview: "P", eyebrow: "E", title: "T", lead: "L", url: "http://evil.com", action: "Go" }),
    );
    expect(html).toContain("https://web.ceyo.si");
    expect(html).not.toContain("http://evil.com");
  });
});

describe("CeyoMessage", () => {
  it("renders defaults", async () => {
    const html = await render(React.createElement(CeyoMessage, null));
    expect(html).toContain("Your workspace is ready");
    expect(html).toContain("Open Ceyo to continue with your bots.");
    expect(html).toContain("Open Ceyo");
    expect(html).toContain("This is an account notification");
  });

  it("renders a personalized message with a safe action url", async () => {
    const html = clean(await render(
      React.createElement(CeyoMessage, { name: "Alex", eyebrow: "Task finished", title: "Your task is ready", message: "Result is in.", actionUrl: "https://web.ceyo.si/chat/1", actionLabel: "View result" }),
    ));
    expect(html).toContain("Hi Alex,");
    expect(html).toContain("Result is in.");
    expect(html).toContain("View result");
    expect(html).toContain("https://web.ceyo.si/chat/1");
  });

  it("falls back to the app url for non-Ceyo action urls", async () => {
    const html = await render(React.createElement(CeyoMessage, { actionUrl: "https://evil.com/x" }));
    expect(html).toContain("https://web.ceyo.si");
    expect(html).not.toContain("https://evil.com/x");
  });

  it("accepts app.ceyo.si action urls", async () => {
    const html = await render(React.createElement(CeyoMessage, { actionUrl: "https://app.ceyo.si/chat" }));
    expect(html).toContain("https://app.ceyo.si/chat");
  });
});

describe("WelcomeEmail", () => {
  it("renders with and without a name", async () => {
    const named = clean(await render(React.createElement(WelcomeEmail, { name: "Alex" })));
    expect(named).toContain("Welcome, Alex.");
    expect(named).toContain("Ceyo");
    expect(named).toContain("Your bots are waiting");
    expect(named).toContain("No card needed"); expect(named).not.toContain("500,000");
    const anon = clean(await render(React.createElement(WelcomeEmail, null)));
    expect(anon).toContain("Welcome. ");
  });

  it("lists the three feature columns and the fact row", async () => {
    const html = await render(React.createElement(WelcomeEmail, null));
    expect(html).toContain("One bot that knows you");
    expect(html).toContain("Bots in groups");
    expect(html).toContain("Works on its own");
    expect(html).toContain("A cloud workspace");
    expect(html).toContain("Apps you approve");
    // Unproven / forbidden claims must not come back.
    expect(html).not.toMatch(/1,000\+ apps|own computer|separate computer|wallet|3-day|phone calls?|video calls?/i);
    expect(html).not.toMatch(/\d[\d,]*\s*tokens/i);
  });

  it("builds the subject with and without a name", () => {
    const subject = welcomeTemplate.subject as (d: Record<string, unknown>) => string;
    expect(subject({ name: "Alex" })).toBe("Welcome to Ceyo, Alex");
    expect(subject({})).toBe("Welcome to Ceyo");
    expect(subject({ name: "A".repeat(50) })).toBe(`Welcome to Ceyo, ${"A".repeat(40)}`);
    expect(welcomeTemplate.displayName).toBe("Welcome");
    expect(welcomeTemplate.previewData).toEqual({ name: "Alex" });
  });
});
