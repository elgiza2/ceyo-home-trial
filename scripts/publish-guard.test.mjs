#!/usr/bin/env node
// Publish-guard behaviour tests: node --test scripts/publish-guard.test.mjs
// Zero dependencies (node:test only). Each case builds a minimal clean
// repo fixture in a temp dir, optionally contaminates one thing, and runs
// the guard as a subprocess so the exit code itself is under test.
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const guard = join(dirname(fileURLToPath(import.meta.url)), "publish-guard.mjs");

const CLEAN_FILES = {
  // Public copy: fixed Egypt prices and no token numbers.
  "src/components/landing/landingContent.ts":
    'export const note = "Free to start, no card. In Egypt plans start at EGP 350/month.";\n' +
    'export const noteAr = "في مصر الباقات تبدأ من 350 جنيه في الشهر، وPro بـ1,050 جنيه.";\n',
  "src/lib/landing/i18n/en.ts": 'export const dailyTokens = "";\n',
  "src/components/guides/pages.json":
    '[{"slug":"a","body":"Plus $20/month; in Egypt from EGP 350/month."}]\n',
  "src/components/compare/buildCompare.ts":
    'export const faq = "Plans start at $20/month, in Egypt EGP 350/month.";\n',
  "src/components/countries/shared.ts":
    'export const eg = "Plus EGP 350, Pro EGP 1,050, Ultra EGP 2,100 a month.";\n' +
    "export function dailyTokensText(lang, tokens) { void lang; void tokens; return \"\"; }\n",
  "src/pages/legal/documents.ts":
    'export const refund = { title: "Refund Policy" };\n',
  "src/pages/legal/LegalRoute.tsx":
    'import { StaticLegalDoc } from "./StaticLegalDoc";\n' +
    "// SpaMount is deliberately NOT mounted over legal pages.\n" +
    "export function legalRouteComponent(slug) {\n" +
    "  return function LegalRoute() { return <StaticLegalDoc slug={slug} />; };\n" +
    "}\n",
  "src/content/refund-policy.md":
    "# Refund Policy\n\nContact us within 14 days. Never share session tokens.\n",
  "public/llms.txt": "# Ceyo\n\nFree to start, no card. Plus $20/month.\n",
  "public/llms-full.txt": "# Ceyo\n\nIn Egypt plans start at EGP 350/month.\n",
  // Structural requirements.
  "src/routes/refund.tsx":
    'import { createFileRoute } from "@tanstack/react-router";\n' +
    'export const Route = createFileRoute("/refund")({});\n',
  "src/lib/seo/hostRouting.server.ts":
    'import { isPublicPath } from "@/config/domains";\n' +
    "export function landingHostResponse(request, url) {\n" +
    "  if (!isPublicPath(url.pathname))\n" +
    '    return new Response("Page not found", { status: 404 });\n' +
    "  return null;\n" +
    "}\n",
};

function makeFixture(overrides = {}) {
  const root = mkdtempSync(join(tmpdir(), "publish-guard-"));
  for (const [rel, content] of Object.entries({ ...CLEAN_FILES, ...overrides })) {
    if (content === null) continue; // deleted file
    const file = join(root, rel);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, content);
  }
  return root;
}

function runGuard(root) {
  try {
    const out = execFileSync("node", [guard, "--root", root], { encoding: "utf8" });
    return { code: 0, out };
  } catch (e) {
    return { code: e.status, out: `${e.stdout ?? ""}${e.stderr ?? ""}` };
  }
}

function withFixture(overrides, fn) {
  const root = makeFixture(overrides);
  try {
    fn(runGuard(root));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

test("clean fixture passes (exit 0)", () => {
  withFixture({}, (r) => {
    assert.equal(r.code, 0, r.out);
    assert.match(r.out, /publish-guard OK/);
  });
});

test("fixed Egypt prices and non-FX numbers do not trip the guard", () => {
  withFixture(
    {
      "public/llms.txt":
        "Plus EGP 350, Pro 1,050 جنيه, Ultra EGP 2,100. Intro is $1, then $2, then $6. " +
        "A 47 dollar plan and 147 EGP and 470 EGP and 47,000 EGP are not FX amounts. " +
        "Session tokens are rotated; in 2026, session tokens stay private.\n",
    },
    (r) => assert.equal(r.code, 0, r.out),
  );
});

const TOKEN_CONTAMINATIONS = [
  ["landing string", "src/components/landing/landingContent.ts", 'export const x = "50,000 tokens a day";\n'],
  ["k suffix", "src/components/landing/landingContent.ts", 'export const x = "250k tokens/day on Plus";\n'],
  ["M suffix", "src/components/compare/buildCompare.ts", 'export const x = "1M tokens included";\n'],
  ["daily intervening word", "src/components/countries/shared.ts", 'export const x = "50,000 daily tokens";\n'],
  ["tokens colon number", "public/llms.txt", "Allowance: tokens: 50000 per day.\n"],
  ["token limit of", "public/llms-full.txt", "The token limit of 50,000 resets daily.\n"],
  ["guides json", "src/components/guides/pages.json", '[{"body":"Get 100,000 tokens free"}]\n'],
  ["legal markdown", "src/content/refund-policy.md", "# Refund\n\nUnused 50,000 tokens are not refunded.\n"],
  ["copy data key", "src/lib/landing/i18n/en.ts", 'export const copy = { "dailyTokens": "50,000" };\n'],
  ["arabic digits and word", "src/components/landing/landingContent.ts", 'export const x = "٥٠٠٠٠ توكن يوميًا";\n'],
  ["arabic thousand", "src/components/landing/landingContent.ts", 'export const x = "50 ألف توكن";\n'],
];

for (const [name, file, content] of TOKEN_CONTAMINATIONS) {
  test(`token numbers block publish: ${name}`, () => {
    withFixture({ [file]: content }, (r) => {
      assert.equal(r.code, 1, r.out);
      assert.match(r.out, /\[token-numbers\]/);
      assert.ok(r.out.includes(file), r.out);
    });
  });
}

const FX_CONTAMINATIONS = [
  ["EGP 47", "Month one is EGP 47."],
  ["94 جنيه", "الشهر التاني 94 جنيه."],
  ["EGP 282", "Month three is EGP 282."],
  ["108 EGP", "Only 108 EGP to start."],
  ["1,078 جنيه", "السنة بـ1,078 جنيه."],
  ["1078 EGP", "Yearly 1078 EGP."],
  ["slash list after marker", "Intro: EGP 47/94/282 for months 1-3."],
  ["slash list before marker", "Intro: 47/94/282 جنيه لأول 3 شهور."],
  ["arabic digits", "الشهر الأول ٤٧ جنيه."],
  ["decimal amount", "Month one is EGP 47.00."],
  ["json amount field", '"currency": "EGP", "amount": 47'],
  ["wrong Egypt catalogue monthly", "Plus is EGP 249, Pro EGP 749, Ultra EGP 1,499 a month."],
  ["wrong Egypt catalogue yearly", "Yearly EGP 2,499/7,499/14,999."],
];

for (const [name, copy] of FX_CONTAMINATIONS) {
  test(`Egypt FX amounts block publish: ${name}`, () => {
    withFixture({ "public/llms.txt": `# Ceyo\n\n${copy}\n` }, (r) => {
      assert.equal(r.code, 1, r.out);
      assert.match(r.out, /\[egypt-fx-amounts\]/);
    });
  });
}

test("FX amount in landing code string blocks publish", () => {
  withFixture(
    {
      "src/components/landing/landingContent.ts":
        'export const note = "First month EGP 47, then EGP 350.";\n',
    },
    (r) => {
      assert.equal(r.code, 1, r.out);
      assert.match(r.out, /\[egypt-fx-amounts\]/);
    },
  );
});

test("comments explaining the rules do not trip the guard", () => {
  withFixture(
    {
      "src/components/landing/landingContent.ts":
        "// Never publish 50,000 tokens or EGP 47 / 94 جنيه here.\n" +
        "/* Token numbers (250k tokens) and FX amounts (EGP 282) are banned. */\n" +
        'export const note = "Free to start, no card.";\n',
    },
    (r) => assert.equal(r.code, 0, r.out),
  );
});

test("a URL in a string does not hide contamination later on the line", () => {
  withFixture(
    {
      "src/components/landing/landingContent.ts":
        'export const x = "https://ceyo.si — get 50,000 tokens";\n',
    },
    (r) => {
      assert.equal(r.code, 1, r.out);
      assert.match(r.out, /\[token-numbers\]/);
    },
  );
});

test("test files and AGENTS.md inside public scopes are not public copy", () => {
  withFixture(
    {
      "src/components/landing/landingContent.test.ts":
        'expect(html).not.toMatch(/50,000 tokens|EGP 47/);\n',
      "src/components/countries/AGENTS.md":
        "Never show 50,000 tokens or EGP 47 in country copy.\n",
    },
    (r) => assert.equal(r.code, 0, r.out),
  );
});

test("missing src/routes/refund.tsx blocks publish", () => {
  withFixture({ "src/routes/refund.tsx": null }, (r) => {
    assert.equal(r.code, 1, r.out);
    assert.match(r.out, /\[refund-route\]/);
  });
});

test("refund.tsx that no longer registers /refund blocks publish", () => {
  withFixture(
    { "src/routes/refund.tsx": 'export const Route = createFileRoute("/refund-policy")({});\n' },
    (r) => {
      assert.equal(r.code, 1, r.out);
      assert.match(r.out, /\[refund-route\]/);
    },
  );
});

test("LegalRoute mounting SpaMount blocks publish", () => {
  withFixture(
    {
      "src/pages/legal/LegalRoute.tsx":
        'import { ClientOnly } from "@tanstack/react-router";\n' +
        'import { SpaMount } from "@/lib/spaMount";\n' +
        'import { StaticLegalDoc } from "./StaticLegalDoc";\n' +
        "export function legalRouteComponent(slug) {\n" +
        "  return function LegalRoute() {\n" +
        "    const page = <StaticLegalDoc slug={slug} />;\n" +
        "    return <ClientOnly fallback={page}><SpaMount fallback={page} /></ClientOnly>;\n" +
        "  };\n" +
        "}\n",
    },
    (r) => {
      assert.equal(r.code, 1, r.out);
      assert.match(r.out, /\[legal-route\]/);
    },
  );
});

test("hostRouting returning 200 for unknown paths blocks publish", () => {
  withFixture(
    {
      "src/lib/seo/hostRouting.server.ts":
        'import { isPublicPath } from "@/config/domains";\n' +
        "export function landingHostResponse(request, url) {\n" +
        "  if (!isPublicPath(url.pathname))\n" +
        '    return new Response("Page not found", { status: 200 });\n' +
        "  return null;\n" +
        "}\n",
    },
    (r) => {
      assert.equal(r.code, 1, r.out);
      assert.match(r.out, /\[host-routing-404\]/);
    },
  );
});

test("hostRouting with the 404 branch removed blocks publish", () => {
  withFixture(
    {
      "src/lib/seo/hostRouting.server.ts":
        'import { isPublicPath } from "@/config/domains";\n' +
        "export function landingHostResponse(request, url) {\n" +
        '  if (url.pathname === "/sitemap.xml")\n' +
        '    return new Response("Not found", { status: 404 });\n' +
        "  return null;\n" +
        "}\n",
    },
    (r) => {
      assert.equal(r.code, 1, r.out);
      assert.match(r.out, /\[host-routing-404\]/);
    },
  );
});

test("hostRouting with a positive public-path check blocks publish", () => {
  withFixture(
    {
      "src/lib/seo/hostRouting.server.ts":
        'import { isPublicPath } from "@/config/domains";\n' +
        "export function landingHostResponse(request, url) {\n" +
        "  if (isPublicPath(url.pathname))\n" +
        '    return new Response("Page not found", { status: 404 });\n' +
        "  return null;\n" +
        "}\n",
    },
    (r) => {
      assert.equal(r.code, 1, r.out);
      assert.match(r.out, /\[host-routing-404\]/);
    },
  );
});

test("hostRouting !isKnownPath + notFound() helper with status 404 passes", () => {
  withFixture(
    {
      "src/lib/seo/hostRouting.server.ts":
        'import { isPublicPath } from "@/config/domains";\n' +
        "export function isKnownPath(path) { return path === \"/\" || isPublicPath(path); }\n" +
        'const notFound = () => new Response("Page not found", { status: 404 });\n' +
        "export function landingHostResponse(request, url, production) {\n" +
        "  if (production && !isKnownPath(url.pathname)) return notFound();\n" +
        "  return null;\n" +
        "}\n",
    },
    (r) => assert.equal(r.code, 0, r.out),
  );
});

test("a notFound() helper without status 404 does not pass", () => {
  withFixture(
    {
      "src/lib/seo/hostRouting.server.ts":
        "export function isKnownPath(path) { return path === \"/\"; }\n" +
        'const notFound = () => new Response("Page not found", { status: 200 });\n' +
        "export function landingHostResponse(request, url) {\n" +
        "  if (!isKnownPath(url.pathname)) return notFound();\n" +
        "  return null;\n" +
        "}\n",
    },
    (r) => {
      assert.equal(r.code, 1, r.out);
      assert.match(r.out, /\[host-routing-404\]/);
    },
  );
});

test("multiple failures are all reported in one run", () => {
  withFixture(
    {
      "public/llms.txt": "Get 50,000 tokens. Month one EGP 47.\n",
      "src/routes/refund.tsx": null,
      "src/pages/legal/LegalRoute.tsx":
        'import { SpaMount } from "@/lib/spaMount";\n' +
        "export function legalRouteComponent() { return () => <SpaMount />; }\n",
    },
    (r) => {
      assert.equal(r.code, 1, r.out);
      assert.match(r.out, /\[token-numbers\]/);
      assert.match(r.out, /\[egypt-fx-amounts\]/);
      assert.match(r.out, /\[refund-route\]/);
      assert.match(r.out, /\[legal-route\]/);
    },
  );
});
