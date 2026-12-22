import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { STALE_PRICING } from "./shared";

/** Raw generated country data must stay clean (cancelled 3-day trial, public
 *  token wording) — the serve-time sanitizer is a safety net, not the only
 *  line of defence. Regenerate/clean with scripts/clean-country-copy.py. */
describe("raw country data copy", () => {
  it("contains no stale trial/token wording in any language", () => {
    const dir = join(process.cwd(), "src/components/countries/data");
    const stale: string[] = [];
    for (const file of readdirSync(dir).filter((f) => f.endsWith(".json"))) {
      const data = JSON.parse(readFileSync(join(dir, file), "utf8"));
      const { code, lang, dir: _dir, flag, images, landmarks, ...copy } = data;
      void code;
      void lang;
      void _dir;
      void flag;
      void images;
      void landmarks;
      if (STALE_PRICING.test(JSON.stringify(copy))) stale.push(file);
    }
    expect(stale).toEqual([]);
  });
});
