import { describe, expect, it } from "vitest";
import { hasSeenWelcome, markWelcomeSeen, plansPathFromSearch, signupPathFromSearch, welcomeRedirect } from "./welcomeGate";

const mem = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
};

describe("welcome gate", () => {
  it("first-visit guest sees Welcome before signup", () => {
    expect(welcomeRedirect({ signedIn: false, seen: false, search: "" })).toBeNull();
    expect(welcomeRedirect({ signedIn: false, seen: false, search: "?plan=pro&interval=monthly" })).toBeNull();
  });

  it("returning guest who finished Welcome goes straight to signup, keeping plan/ref", () => {
    expect(welcomeRedirect({ signedIn: false, seen: true, search: "" })).toBe("/auth?mode=signup");
    expect(welcomeRedirect({ signedIn: false, seen: true, search: "?plan=ultra&interval=yearly&ref=abc_1" }))
      .toBe("/auth?mode=signup&plan=ultra&interval=yearly&ref=abc_1&redirect=%2Fsettings%2Fplans%3Fplan%3Dultra%26interval%3Dyearly");
  });

  it("signed-in users are unaffected", () => {
    expect(welcomeRedirect({ signedIn: true, seen: false, search: "?plan=pro" })).toBe("/settings/plans?plan=pro");
    expect(welcomeRedirect({ signedIn: true, seen: true, search: "" })).toBe("/");
  });

  it("drops non-allowlisted signup params", () => {
    expect(signupPathFromSearch("?plan=evil&interval=weekly&ref=<script>&redirect=https://evil.example"))
      .toBe("/auth?mode=signup");
  });

  it("keeps attribution through welcome to auth", () => {
    expect(signupPathFromSearch("?utm_source=qa&utm_medium=external&utm_campaign=dec27&fbclid=Ab_1-2"))
      .toBe("/auth?mode=signup&utm_source=qa&utm_medium=external&utm_campaign=dec27&fbclid=Ab_1-2");
  });

  it("signed-in welcome redirect keeps attribution, drops junk", () => {
    expect(welcomeRedirect({ signedIn: true, seen: true, search: "?utm_source=x&fbclid=y&next=/evil" }))
      .toBe("/?utm_source=x&fbclid=y");
    expect(welcomeRedirect({ signedIn: true, seen: true, search: "?plan=pro&utm_source=x" }))
      .toBe("/settings/plans?plan=pro&utm_source=x");
  });

  it("normalizes region=egypt/EG to canonical eg instead of dropping it", () => {
    expect(signupPathFromSearch("?plan=plus&interval=yearly&region=egypt"))
      .toContain("region=eg");
    expect(signupPathFromSearch("?plan=plus&interval=annual&region=EG"))
      .toContain("interval=yearly");
    expect(signupPathFromSearch("?plan=plus&interval=annual&region=EG"))
      .toContain("region=eg");
    expect(plansPathFromSearch("?plan=pro&interval=month&region=Egypt"))
      .toBe("/settings/plans?plan=pro&interval=monthly&region=eg");
  });

  it("seen flag round-trips through both keys", () => {
    const s = mem();
    expect(hasSeenWelcome(s)).toBe(false);
    markWelcomeSeen(s);
    expect(hasSeenWelcome(s)).toBe(true);
    const legacy = mem();
    legacy.setItem("megsy_seen_welcome_v2", "1");
    expect(hasSeenWelcome(legacy)).toBe(true);
  });
});
