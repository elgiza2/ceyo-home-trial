#!/usr/bin/env node
/**
 * Sitemap drop guard (22 Dec 2026 red-team audit).
 *
 * Live ceyo.si serves 300+ programmatic guides; this repo's pages.json has
 * 100. Publishing the local build as-is would silently delete hundreds of
 * live URLs from the sitemap. This guard makes that impossible to do by
 * accident: it diffs a known-live sitemap against the candidate sitemap and
 * fails if any live URL would disappear without an explicit, reviewed entry
 * in docs/seo/sitemap-drop-allowlist.txt (one path per line, with the
 * redirect target or noindex decision noted in a trailing comment).
 *
 * Usage (no network unless you pass a URL yourself):
 *   node scripts/seo-sitemap-guard.mjs <live-sitemap.xml|https://ceyo.si/sitemap.xml> <candidate-sitemap.xml>
 *
 * Get the candidate from a local build/preview (GET /sitemap.xml), never by
 * guessing. Exit 1 = URLs would be dropped; exit 0 = safe to publish.
 */
import { readFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const [liveArg, candidateArg] = process.argv.slice(2);
if (!liveArg || !candidateArg) {
  console.error(
    "usage: node scripts/seo-sitemap-guard.mjs <live-sitemap.xml|url> <candidate-sitemap.xml>",
  );
  process.exit(2);
}

async function load(arg) {
  if (/^https?:\/\//.test(arg)) {
    const res = await fetch(arg);
    if (!res.ok) throw new Error(`fetch ${arg} -> HTTP ${res.status}`);
    return res.text();
  }
  return readFileSync(arg, "utf8");
}

const pathsOf = (xml) =>
  new Set(
    [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => {
      try {
        return new URL(m[1].trim()).pathname;
      } catch {
        return m[1].trim();
      }
    }),
  );

const allowlistPath = join(root, "docs/seo/sitemap-drop-allowlist.txt");
const allowlisted = new Set(
  existsSync(allowlistPath)
    ? readFileSync(allowlistPath, "utf8")
        .split("\n")
        .map((l) => l.split("#")[0].trim())
        .filter(Boolean)
    : [],
);

const live = pathsOf(await load(liveArg));
const candidate = pathsOf(await load(candidateArg));
const dropped = [...live]
  .filter((p) => !candidate.has(p) && !allowlisted.has(p))
  .sort();
const added = [...candidate].filter((p) => !live.has(p)).sort();
const allowedDrops = [...live]
  .filter((p) => !candidate.has(p) && allowlisted.has(p))
  .sort();

console.log(
  `live URLs: ${live.size}  candidate URLs: ${candidate.size}  added: ${added.length}`,
);
if (allowedDrops.length)
  console.log(`allowlisted drops (reviewed): ${allowedDrops.length}`);
if (dropped.length) {
  console.error(
    `\nBLOCKED: ${dropped.length} live URL(s) would disappear from the sitemap:`,
  );
  for (const p of dropped.slice(0, 50)) console.error(`  ${p}`);
  if (dropped.length > 50) console.error(`  … and ${dropped.length - 50} more`);
  console.error(
    "\nSync the live guide source into the repo first, or add each path to",
  );
  console.error(
    "docs/seo/sitemap-drop-allowlist.txt with its redirect/noindex decision.",
  );
  console.error(
    "See docs/seo/guides-sync-and-search-console.md. Do not publish around this.",
  );
  process.exit(1);
}
console.log("OK: no live URL would be dropped.");
