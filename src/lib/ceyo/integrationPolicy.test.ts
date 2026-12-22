import { describe, expect, it } from "vitest";
import { isReadOnlyAction } from "./integrationPolicy";

describe("isReadOnlyAction", () => {
  it("lets reads run without approval", () => {
    expect(isReadOnlyAction("GMAIL_FETCH_EMAILS")).toBe(true);
    expect(isReadOnlyAction("GMAIL_LIST_THREADS")).toBe(true);
    expect(isReadOnlyAction("GOOGLESHEETS_GET_SPREADSHEET_INFO")).toBe(true);
  });
  it("keeps approval for sends, changes and deletes", () => {
    expect(isReadOnlyAction("GMAIL_SEND_EMAIL")).toBe(false);
    expect(isReadOnlyAction("GMAIL_CREATE_EMAIL_DRAFT")).toBe(false);
    expect(isReadOnlyAction("GMAIL_FETCH_AND_DELETE")).toBe(false);
    expect(isReadOnlyAction("SLACK_POST_MESSAGE")).toBe(false);
    // Money/state verbs hiding behind a read verb still need approval.
    expect(isReadOnlyAction("STRIPE_GET_AND_PAY_INVOICE")).toBe(false);
    expect(isReadOnlyAction("BANK_FETCH_AND_TRANSFER")).toBe(false);
    expect(isReadOnlyAction("YOUTUBE_GET_AND_SUBSCRIBE")).toBe(false);
    expect(isReadOnlyAction("GOOGLEBOOKS_GET_BOOK")).toBe(true);
  });
});
