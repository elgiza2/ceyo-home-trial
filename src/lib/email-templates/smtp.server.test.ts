// @vitest-environment node
import { describe, expect, it } from "vitest";
import { buildMimeMessage, dotStuff } from "./smtp.server";

const config = { host: "smtp.hostinger.com", port: 465, user: "support@ceyo.si", pass: "x", from: "support@ceyo.si", name: "Ceyo" };

describe("smtp mime", () => {
  it("builds multipart alternative with encoded Arabic subject and no header injection", () => {
    const mime = buildMimeMessage(config, {
      to: "a@b.com",
      subject: "تجربة Plus\r\nBcc: evil@example.com",
      html: "<p>مرحبا</p>",
      text: "مرحبا",
      replyTo: "support@ceyo.si",
    });
    expect(mime).toContain("From: Ceyo <support@ceyo.si>");
    expect(mime).toContain("Reply-To: support@ceyo.si");
    expect(mime).toContain("Subject: =?UTF-8?B?");
    expect(mime).not.toContain("\r\nBcc:");
    expect(mime).toContain("multipart/alternative");
    expect(mime).toContain("text/plain");
    expect(mime).toContain("text/html");
  });

  it("dot-stuffs lines starting with a dot", () => {
    expect(dotStuff("a\r\n.b\r\n..c")).toBe("a\r\n..b\r\n...c");
    expect(dotStuff(".first")).toBe("..first");
  });
});
