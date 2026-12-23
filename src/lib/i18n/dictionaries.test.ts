// @vitest-environment node
import { describe, expect, it } from "vitest";
import { EGYPTIAN_DICT } from "./egyptianDict";
import { EGYPTIAN_EXTRA } from "./egyptianExtra";
import { EGYPTIAN_PAGES } from "./egyptianPages";
import { EGYPTIAN_PAGES_2 } from "./egyptianPages2";
import { EGYPTIAN_PAGES_3 } from "./egyptianPages3";
import { EGYPTIAN_PAGES_4 } from "./egyptianPages4";
import { EGYPTIAN_PAGES_5 } from "./egyptianPages5";
import { CONTENT_REPORTING_AR } from "./contentReporting.ar";
import { CONTENT_REPORTING_EN } from "./contentReporting.en";

const AR = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/;

function dictInvariants(name: string, dict: Record<string, string>, opts: { allowNoArabicKeys?: string[]; allowSameAsKey?: string[]; allowTrailingWhitespaceKeys?: string[] }) {
  const entries = Object.entries(dict);
  describe(name, () => {
    it(`has ${entries.length} entries`, () => {
      expect(entries.length).toBeGreaterThan(50);
    });
    it("has no empty keys or values", () => {
      for (const [k, v] of entries) {
        expect(k.length).toBeGreaterThan(0);
        expect(v.length).toBeGreaterThan(0);
      }
    });
    it("has no duplicate keys after trimming (except documented whitespace keys)", () => {
      const seen = new Map<string, string>();
      for (const [k] of entries) {
        const trimmed = k.trim();
        if (seen.has(trimmed) && !(opts.allowTrailingWhitespaceKeys ?? []).includes(trimmed)) {
          throw new Error(`duplicate trimmed key: ${JSON.stringify(k)} (first: ${JSON.stringify(seen.get(trimmed))})`);
        }
        seen.set(trimmed, k);
      }
    });
    it("values are Arabic except the documented allowlist", () => {
      const allow = new Set(opts.allowNoArabicKeys ?? []);
      for (const [k, v] of entries) {
        if (allow.has(k)) continue;
        expect(AR.test(v), `value for ${JSON.stringify(k)} has no Arabic: ${JSON.stringify(v)}`).toBe(true);
      }
    });
    it("values differ from keys except the documented allowlist", () => {
      const allow = new Set(opts.allowSameAsKey ?? []);
      for (const [k, v] of entries) {
        if (allow.has(k)) continue;
        expect(v, `value for ${JSON.stringify(k)} is identical to the key`).not.toBe(k);
      }
    });
    it("values are trimmed except the two documented whitespace entries", () => {
      const allow = new Set(opts.allowTrailingWhitespaceKeys ?? []);
      for (const [k, v] of entries) {
        if (allow.has(k.trim())) continue;
        expect(v, `value for ${JSON.stringify(k)} has trailing whitespace`).toBe(v.trim());
      }
    });
  });
}

dictInvariants("EGYPTIAN_DICT", EGYPTIAN_DICT, {
  allowNoArabicKeys: [
    "Android — Chrome → ⋮ → Install app",
    "iOS — Safari → Share → Add to Home Screen",
  ],
});
dictInvariants("EGYPTIAN_EXTRA", EGYPTIAN_EXTRA, {});
dictInvariants("EGYPTIAN_PAGES", EGYPTIAN_PAGES, {});
dictInvariants("EGYPTIAN_PAGES_2", EGYPTIAN_PAGES_2, {});
dictInvariants("EGYPTIAN_PAGES_3", EGYPTIAN_PAGES_3, {});
dictInvariants("EGYPTIAN_PAGES_4", EGYPTIAN_PAGES_4, {});
dictInvariants("EGYPTIAN_PAGES_5", EGYPTIAN_PAGES_5, {
  allowNoArabicKeys: ["Ceyo Bot", "CVV", "Google Pay", "Visa", "Vodafone Cash", "t.me/Ceyois"],
  allowSameAsKey: ["Ceyo Bot", "CVV", "Google Pay", "Visa", "Vodafone Cash", "t.me/Ceyois"],
  // Real data quirk: these two entries carry a trailing space in BOTH key and value.
  allowTrailingWhitespaceKeys: [
    "Subscriptions renew automatically until cancelled. Cancel anytime.",
    "Today",
  ],
});

describe("dictionary totals", () => {
  it("combines to 3266 entries", () => {
    const total =
      Object.keys(EGYPTIAN_DICT).length +
      Object.keys(EGYPTIAN_EXTRA).length +
      Object.keys(EGYPTIAN_PAGES).length +
      Object.keys(EGYPTIAN_PAGES_2).length +
      Object.keys(EGYPTIAN_PAGES_3).length +
      Object.keys(EGYPTIAN_PAGES_4).length +
      Object.keys(EGYPTIAN_PAGES_5).length;
    expect(total).toBe(3266);
  });
  it("has the documented per-dictionary sizes", () => {
    expect(Object.keys(EGYPTIAN_DICT)).toHaveLength(1315);
    expect(Object.keys(EGYPTIAN_EXTRA)).toHaveLength(494);
    expect(Object.keys(EGYPTIAN_PAGES)).toHaveLength(102);
    expect(Object.keys(EGYPTIAN_PAGES_2)).toHaveLength(361);
    expect(Object.keys(EGYPTIAN_PAGES_3)).toHaveLength(333);
    expect(Object.keys(EGYPTIAN_PAGES_4)).toHaveLength(156);
    expect(Object.keys(EGYPTIAN_PAGES_5)).toHaveLength(505);
  });
});

describe("exact translations (spot checks)", () => {
  it.each([
    ["People", "الأشخاص"],
    ["Friends", "الأصدقاء"],
    ["Storage", "التخزين"],
    ["Vault", "الخزنة"],
    ["Notifications", "الإشعارات"],
    ["Permissions", "الأذونات"],
    ["Ceyo account", "حساب Ceyo"],
    ["Manage Subscription", "إدارة الاشتراك"],
  ])("EGYPTIAN_PAGES_5[%j] = %j", (key, expected) => {
    expect(EGYPTIAN_PAGES_5[key]).toBe(expected);
  });
});

describe("CONTENT_REPORTING", () => {
  it("has exact key parity between English and Arabic", () => {
    const enKeys = Object.keys(CONTENT_REPORTING_EN).sort();
    const arKeys = Object.keys(CONTENT_REPORTING_AR).sort();
    expect(arKeys).toEqual(enKeys);
    expect(enKeys).toHaveLength(23);
  });
  it("every Arabic value contains Arabic", () => {
    for (const [k, v] of Object.entries(CONTENT_REPORTING_AR)) {
      expect(AR.test(v), `AR value for ${k} has no Arabic`).toBe(true);
    }
  });
  it("every English value is non-empty and differs from the Arabic one", () => {
    for (const [k, v] of Object.entries(CONTENT_REPORTING_EN)) {
      expect(v.length).toBeGreaterThan(0);
      expect(v).not.toBe(CONTENT_REPORTING_AR[k]);
    }
  });
});
