#!/usr/bin/env node
// Guard behaviour tests: node --test scripts/seo-sitemap-guard.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const guard = join(dirname(fileURLToPath(import.meta.url)), "seo-sitemap-guard.mjs");
const dir = mkdtempSync(join(tmpdir(), "sitemap-guard-"));
const xml = (paths) =>
  `<?xml version="1.0"?><urlset>${paths.map((p) => `<url><loc>https://ceyo.si${p}</loc></url>`).join("")}</urlset>`;
const write = (name, paths) => {
  const f = join(dir, name);
  writeFileSync(f, xml(paths));
  return f;
};
const run = (live, candidate) => {
  try {
    return { code: 0, out: execFileSync("node", [guard, live, candidate], { encoding: "utf8" }) };
  } catch (e) {
    return { code: e.status, out: `${e.stdout ?? ""}${e.stderr ?? ""}` };
  }
};

test("passes when candidate keeps every live URL (additions allowed)", () => {
  const live = write("live.xml", ["/", "/guides/a", "/guides/b"]);
  const candidate = write("candidate.xml", ["/", "/guides/a", "/guides/b", "/guides/c"]);
  const r = run(live, candidate);
  assert.equal(r.code, 0, r.out);
  assert.match(r.out, /live URLs: 3 {2}candidate URLs: 4 {2}added: 1/);
});

test("blocks (exit 1) when a live URL would silently disappear", () => {
  const live = write("live2.xml", ["/", "/guides/a", "/guides/b"]);
  const candidate = write("candidate2.xml", ["/", "/guides/a"]);
  const r = run(live, candidate);
  assert.equal(r.code, 1, r.out);
  assert.match(r.out, /BLOCKED: 1 live URL\(s\)/);
  assert.match(r.out, /\/guides\/b/);
});
