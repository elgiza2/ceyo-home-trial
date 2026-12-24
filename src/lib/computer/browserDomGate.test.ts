import { describe, expect, it } from "vitest";
import {
  browserApprovalReason, browserBlockedResult, domApprovalReason, domSecretRefusal, type DomTarget,
} from "./browserRules";

const target = (over: Partial<DomTarget>): DomTarget => ({ tag: "BUTTON", ...over });

describe("domApprovalReason: the real element decides, not the model's label", () => {
  it("an innocent label cannot ungate a Send/Pay/Delete button", () => {
    const input = { action: "click", selector: "#btn1", question: "open the menu" };
    expect(browserApprovalReason(input)).toBeNull();
    expect(domApprovalReason(input, target({ text: "Send message" }))).toMatch(/sends, buys, pays, deletes/);
    expect(domApprovalReason(input, target({ text: "Pay now" }))).toMatch(/sends, buys, pays, deletes/);
    expect(domApprovalReason(input, target({ ariaLabel: "حذف الحساب" }))).toMatch(/sends, buys, pays, deletes/);
  });
  it("submit controls gate by DOM type, incl. a plain button inside a form", () => {
    const input = { action: "click", selector: "#go", question: "continue" };
    expect(domApprovalReason(input, target({ tag: "INPUT", type: "submit", text: "Go" }))).toMatch(/submits a form/);
    expect(domApprovalReason(input, target({ tag: "BUTTON", type: "", inForm: true, text: "Go" }))).toMatch(/submits a form/);
    expect(domApprovalReason(input, target({ tag: "BUTTON", type: "button", inForm: true, text: "Go" }))).toBeNull();
  });
  it("consequential links gate by their real href", () => {
    const input = { action: "click", selector: "#x", question: "open" };
    expect(domApprovalReason(input, target({ tag: "A", text: "here", href: "https://shop.example.com/checkout" }))).toMatch(/deletes, confirms, pays/);
    expect(domApprovalReason(input, target({ tag: "A", text: "About", href: "https://shop.example.com/about" }))).toBeNull();
  });
  it("an unidentifiable click/type target fails safe (gated)", () => {
    expect(domApprovalReason({ action: "click", selector: "#nope" }, null)).toMatch(/could not be identified/);
    // click_at keeps its label gate when no element was identified.
    expect(domApprovalReason({ action: "click_at" }, null)).toMatch(/visual click/);
    expect(domApprovalReason({ action: "type_text", value: "hi" }, null)).toMatch(/could not be identified/);
  });
  it("click_at with a benign identified element is ungated; a consequential one gates", () => {
    const input = { action: "click_at" };
    expect(domApprovalReason(input, target({ tag: "A", text: "News", href: "https://example.com/news" }))).toBeNull();
    expect(domApprovalReason(input, target({ text: "Buy now" }))).toMatch(/sends, buys, pays, deletes/);
  });
  it("a consequential label still gates even when the DOM looks benign (union)", () => {
    const input = { action: "click", selector: "#send-btn", question: "send it" };
    expect(domApprovalReason(input, target({ tag: "DIV", text: "Menu" }))).toMatch(/sends, buys, pays, deletes/);
  });
  it("Enter gates except in a real search field; the model's word is not enough", () => {
    const press = { action: "press", selector: "#q", value: "Enter", question: "search box" };
    expect(domApprovalReason(press, target({ tag: "INPUT", type: "search" }))).toBeNull();
    // Even when the model's label never said "search", a real search field ungates.
    expect(domApprovalReason({ action: "press", selector: "#input", value: "Enter" }, target({ tag: "INPUT", type: "search", name: "q" }))).toBeNull();
    expect(domApprovalReason(press, target({ tag: "INPUT", type: "text", role: "searchbox" }))).toBeNull();
    // Label says search, DOM says a message box: gated.
    expect(domApprovalReason(press, target({ tag: "TEXTAREA", type: "", name: "message" }))).toMatch(/sends or submits/);
    expect(domApprovalReason({ action: "press", value: "Tab" }, target({ tag: "INPUT", type: "text" }))).toBeNull();
  });
  it("type_text with a trailing newline gates whatever the field is", () => {
    expect(domApprovalReason({ action: "type_text", value: "hello\n" }, target({ tag: "TEXTAREA" }))).toMatch(/sends or submits/);
    expect(domApprovalReason({ action: "type_text", value: "hello" }, target({ tag: "TEXTAREA" }))).toBeNull();
  });
  it("fill gates only on a submit control, not on ordinary fields", () => {
    expect(domApprovalReason({ action: "fill", selector: "#name" }, target({ tag: "INPUT", type: "text" }))).toBeNull();
    expect(domApprovalReason({ action: "fill", selector: "#go" }, target({ tag: "INPUT", type: "submit" }))).toMatch(/submits a form/);
  });
});

describe("domSecretRefusal: secret fields by DOM facts", () => {
  it("a password field named #f2 is refused", () => {
    const input = { action: "fill", selector: "#f2", value: "hunter2", question: "the code" };
    expect(domSecretRefusal(input, target({ tag: "INPUT", type: "password", id: "f2" }))).toMatch(/fill_vault|secure account box/);
  });
  it("credential/card autocomplete is refused even with a neutral type", () => {
    for (const autocomplete of ["current-password", "new-password", "one-time-code", "cc-number", "cc-csc"]) {
      expect(domSecretRefusal({ action: "type_text", value: "123456" }, target({ tag: "INPUT", type: "text", autocomplete })), autocomplete).not.toBeNull();
    }
  });
  it("secret-looking real name/id/label is refused; ordinary fields are not", () => {
    expect(domSecretRefusal({ action: "fill", selector: "#x" }, target({ tag: "INPUT", type: "text", name: "otp_code" }))).not.toBeNull();
    expect(domSecretRefusal({ action: "fill", selector: "#x" }, target({ tag: "INPUT", type: "text", ariaLabel: "كلمة المرور" }))).not.toBeNull();
    expect(domSecretRefusal({ action: "fill", selector: "#x" }, target({ tag: "INPUT", type: "email", name: "email", autocomplete: "username" }))).toBeNull();
    expect(domSecretRefusal({ action: "click", selector: "#x" }, target({ tag: "INPUT", type: "password" }))).toBeNull();
    expect(domSecretRefusal({ action: "fill", selector: "#x" }, null)).toBeNull();
  });
});

describe("browserBlockedResult: loop-side parsing of the DOM block", () => {
  it("parses approval and secret blocks with the actual page URL", () => {
    const approval = JSON.stringify({ browser_blocked: { kind: "approval", reason: "This click sends…" }, url: "https://shop.example.com/cart" });
    expect(browserBlockedResult(approval)).toEqual({ kind: "approval", reason: "This click sends…", url: "https://shop.example.com/cart" });
    const secret = JSON.stringify({ browser_blocked: { kind: "secret", reason: "Do not type passwords…" }, url: "https://example.com/login" });
    expect(browserBlockedResult(secret)?.kind).toBe("secret");
  });
  it("normal results and malformed blocks return null", () => {
    expect(browserBlockedResult(JSON.stringify({ url: "https://example.com", text: "hi", controls: [] }))).toBeNull();
    expect(browserBlockedResult("plain text")).toBeNull();
    expect(browserBlockedResult(JSON.stringify({ browser_blocked: { kind: "other", reason: "x" }, url: "u" }))).toBeNull();
    expect(browserBlockedResult("{browser_blocked")).toBeNull();
  });
});
