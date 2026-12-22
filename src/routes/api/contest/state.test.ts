import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { get, post } from "../testHelpers";
import { Route } from "./state";

/** Contest is closed: endpoint fails closed, page promises nothing. */
describe("/api/contest/state (closed)", () => {
  it("GET answers 410 contest_closed with no points/prizes", async () => {
    const res = await get(Route, "https://test.invalid/api/contest/state");
    expect(res.status).toBe(410);
    const body = await res.json();
    expect(body.code).toBe("contest_closed");
    expect(JSON.stringify(body)).not.toMatch(/GRAM|prizesGram|points|leaderboard|referral/i);
  });

  it("POST link_telegram / claim_ref also answer 410 and write nothing", async () => {
    for (const action of ["link_telegram", "claim_ref"]) {
      const res = await post(Route, { action, initData: "x", ref: "ABC123" });
      expect(res.status, action).toBe(410);
      expect((await res.json()).code).toBe("contest_closed");
    }
  });

  it("public contest page is a closed, noindex notice with no prize promise", () => {
    const html = readFileSync(join(process.cwd(), "public/contest/index.html"), "utf8");
    expect(html).toContain("This contest is closed");
    expect(html).toContain('content="noindex, nofollow"');
    expect(html).not.toMatch(/GRAM|\bwin\b|points|leaderboard|referral/i);
    expect(html).not.toContain("/api/contest/state");
  });

  it("robots.txt disallows /contest/ for every user-agent block", () => {
    const robots = readFileSync(join(process.cwd(), "public/robots.txt"), "utf8");
    const blocks = robots.split(/(?=^User-agent:)/m).filter((b) => b.startsWith("User-agent:"));
    expect(blocks.length).toBeGreaterThan(1);
    for (const block of blocks) {
      expect(block, block.split("\n")[0]).toContain("Disallow: /contest/");
    }
  });
});
