#!/usr/bin/env node
/**
 * Publish guard (24 Dec 2026 root-fix round).
 *
 * Hard gate in front of `vite build` (see package.json "build") and in CI
 * (.github/workflows/publish-guard.yml). Zero dependencies: Node built-ins
 * only, no network, no install step, so it can never be skipped because a
 * package failed to download.
 *
 * It fails (exit 1) when any of these regressions is present:
 *
 *  1. Token numbers in public copy. Token allowances are internal and must
 *     never be published (owner rule, Dec 2026). Scanned scopes: landing,
 *     guides, compare, countries, legal pages + legal markdown, and every
 *     text file under public/ (llms.txt / llms-full.txt included).
 *     Test files and AGENTS.md/README.md inside those scopes are developer
 *     material, not public copy, and are skipped; JS/TS comments are
 *     stripped before scanning so a comment explaining the rule ("never
 *     show 50,000 tokens") does not trip the guard, while strings do.
 *  2. Egypt FX-converted intro amounts next to a currency marker
 *     (47 / 94 / 282 / 108 / 1078 next to EGP / جنيه). Egypt prices are
 *     the fixed local prices (EGP 350 / 1,050 / 2,100); the dollar intro
 *     ladder must never be shown converted at an exchange rate.
 *  3. src/routes/refund.tsx missing (or no longer registering /refund).
 *  4. src/pages/legal/LegalRoute.tsx mounting SpaMount again. Legal pages
 *     must stay readable as static documents even when the app cannot
 *     boot; mounting the SPA over them replaced the refund policy with
 *     the app error screen in production.
 *  5. src/lib/seo/hostRouting.server.ts without a real 404 for unknown
 *     paths: a negated public/known-path check (!isPublicPath(...) or
 *     the tighter !isKnownPath(...)) that returns a response with
 *     status 404, directly or via a local notFound() helper defined with
 *     status 404. Without it invented URLs fall through to the 200 SPA
 *     shell (soft 404).
 *
 * Usage:
 *   node scripts/publish-guard.mjs [--root <repo-root>]
 *
 * --root defaults to the repository root (the parent of scripts/). It
 * exists so tests (and staging copies of this guard) can point at another
 * checkout without modifying it. Exit 0 = safe to publish, 1 = blocked,
 * 2 = usage error.
 */
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, extname, join, relative, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

/** Public-copy scopes, relative to the repo root. */
export const PUBLIC_COPY_SCOPES = [
  "src/components/landing",
  "src/lib/landing",
  "src/components/guides",
  "src/components/compare",
  "src/components/countries",
  "src/pages/legal",
  "src/content",
  "public",
];

const TEXT_EXTENSIONS = new Set([
  ".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs",
  ".json", ".md", ".mdx", ".txt", ".html", ".htm",
  ".css", ".xml", ".webmanifest",
]);
const CODE_EXTENSIONS = new Set([".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs"]);
const SKIP_DIRS = new Set(["node_modules", ".git", "dist", ".next", "__tests__"]);

/** Egypt FX amounts that must never appear next to EGP/جنيه in public copy. */
export const EGYPT_FX_AMOUNTS = [47, 94, 108, 282, 1078];
/** Wrong Egypt catalogue seen live Dec 29 (249/749/1,499 monthly,
 * 2,499/7,499/14,999 yearly) — never publish next to EGP/جنيه. */
export const EGYPT_WRONG_AMOUNTS = [249, 749, 1499, 2499, 7499, 14999];
/** Max characters allowed between an FX amount and its currency marker. */
const FX_MARKER_MAX_GAP = 32;

/* ------------------------------------------------------------------ */
/* Text preparation                                                    */
/* ------------------------------------------------------------------ */

/**
 * Map Arabic-Indic digits/separators to ASCII, one code unit for one code
 * unit, so match offsets still line up with the original text.
 */
export function normalizeDigits(text) {
  return text.replace(/[٠-٩۰-۹٬٫]/g, (ch) => {
    if (ch === "٬") return ",";
    if (ch === "٫") return ".";
    const code = ch.codePointAt(0);
    return String(code >= 0x06f0 ? code - 0x06f0 : code - 0x0660);
  });
}

/**
 * Blank out JS/TS comments (line and block), preserving length and
 * newlines so line numbers stay exact. String, template-literal and
 * regex-literal contents are preserved: copy lives in strings, and a
 * "https://…" URL must not start a fake comment that swallows the rest
 * of the line.
 */
export function stripCodeComments(source) {
  const out = source.split("");
  const blank = (i) => {
    if (out[i] !== "\n") out[i] = " ";
  };
  // Frame stack: code (optionally a template ${ } expression), sq, dq,
  // template, regex, lineComment, blockComment.
  const stack = [{ type: "code", braceDepth: 0, templateExpr: false }];
  let prevSignificant = ""; // last non-space char seen in code
  let i = 0;
  while (i < source.length) {
    const frame = stack[stack.length - 1];
    const ch = source[i];
    const next = source[i + 1] ?? "";
    if (frame.type === "lineComment") {
      if (ch === "\n") stack.pop();
      else blank(i);
      i += 1;
      continue;
    }
    if (frame.type === "blockComment") {
      if (ch === "*" && next === "/") {
        blank(i);
        blank(i + 1);
        stack.pop();
        i += 2;
      } else {
        blank(i);
        i += 1;
      }
      continue;
    }
    if (frame.type === "sq" || frame.type === "dq") {
      const quote = frame.type === "sq" ? "'" : '"';
      if (ch === "\\") i += 2;
      else if (ch === quote || ch === "\n") {
        stack.pop();
        prevSignificant = quote;
        i += 1;
      } else i += 1;
      continue;
    }
    if (frame.type === "template") {
      if (ch === "\\") i += 2;
      else if (ch === "`") {
        stack.pop();
        prevSignificant = "`";
        i += 1;
      } else if (ch === "$" && next === "{") {
        stack.push({ type: "code", braceDepth: 0, templateExpr: true });
        prevSignificant = "{";
        i += 2;
      } else i += 1;
      continue;
    }
    if (frame.type === "regex") {
      if (ch === "\\") i += 2;
      else if (ch === "[") {
        frame.inClass = true;
        i += 1;
      } else if (ch === "]") {
        frame.inClass = false;
        i += 1;
      } else if ((ch === "/" && !frame.inClass) || ch === "\n") {
        stack.pop();
        prevSignificant = "/";
        i += 1;
      } else i += 1;
      continue;
    }
    // code
    if (ch === "/" && next === "/") {
      blank(i);
      blank(i + 1);
      stack.push({ type: "lineComment" });
      i += 2;
      continue;
    }
    if (ch === "/" && next === "*") {
      blank(i);
      blank(i + 1);
      stack.push({ type: "blockComment" });
      i += 2;
      continue;
    }
    if (ch === "'") stack.push({ type: "sq" });
    else if (ch === '"') stack.push({ type: "dq" });
    else if (ch === "`") stack.push({ type: "template" });
    else if (ch === "/") {
      // Regex literal vs division: a slash after a value (identifier,
      // number, ), ], }) divides; anywhere else it opens a regex.
      if (!/[\p{L}\p{N}_$)\]}]/u.test(prevSignificant)) {
        stack.push({ type: "regex", inClass: false });
      }
    } else if (ch === "{") frame.braceDepth += 1;
    else if (ch === "}") {
      if (frame.templateExpr && frame.braceDepth === 0) stack.pop();
      else frame.braceDepth = Math.max(0, frame.braceDepth - 1);
    }
    if (!/\s/.test(ch)) prevSignificant = ch;
    i += 1;
  }
  return out.join("");
}

/** Text as the guard scans it: comments gone for code, digits normalized. */
function scannableText(filePath, raw) {
  const ext = extname(filePath).toLowerCase();
  let text = raw;
  if (CODE_EXTENSIONS.has(ext)) text = stripCodeComments(text);
  else if (ext === ".html" || ext === ".htm") {
    text = text.replace(/<!--[\s\S]*?-->/g, (m) => m.replace(/[^\n]/g, " "));
  }
  return normalizeDigits(text);
}

function lineOf(text, index) {
  let line = 1;
  for (let i = 0; i < index; i += 1) if (text[i] === "\n") line += 1;
  return line;
}

function snippet(text, start, end) {
  return text.slice(start, end).replace(/\s+/g, " ").trim().slice(0, 80);
}

/* ------------------------------------------------------------------ */
/* Check 1: token numbers in public copy                               */
/* ------------------------------------------------------------------ */

const NUM = String.raw`[0-9](?:[0-9.,_]*[0-9])?`;
const TOKEN_WORD = String.raw`(?:tokens?|توكنات|توكن)`;
const NOT_WORD_CHAR_BEFORE = String.raw`(?<![\p{L}\p{N}_])`;
const NOT_WORD_CHAR_AFTER = String.raw`(?![\p{L}\p{N}_])`;

const TOKEN_PATTERNS = [
  // "50,000 tokens", "250k tokens/day", "1.5M tokens", "٥٠٠٠٠ توكن",
  // "50 ألف توكن", "50,000-token limit"
  new RegExp(
    `${NOT_WORD_CHAR_BEFORE}${NUM}\\s*[-–]?\\s*(?:k|m|thousand|million|billion|ألف|الف|آلاف|مليون)?\\s*(?:[-–]\\s*)?${TOKEN_WORD}${NOT_WORD_CHAR_AFTER}`,
    "giu",
  ),
  // "50,000 daily tokens", "250k free usage tokens" (allowance words only,
  // so "in 2026 session tokens are rotated" does not match)
  new RegExp(
    `${NOT_WORD_CHAR_BEFORE}${NUM}\\s*(?:k|m|thousand|million|billion)?(?:\\s+(?:daily|day|usage|monthly|month|per|free|included|total|يومي|يومية|شهري|شهرية|استخدام)){1,2}\\s+${TOKEN_WORD}${NOT_WORD_CHAR_AFTER}`,
    "giu",
  ),
  // "tokens: 50,000", "token limit of 50,000", "tokens per day 50000",
  // "توكن: 50000"
  new RegExp(
    `${NOT_WORD_CHAR_BEFORE}${TOKEN_WORD}(?:\\s+(?:per|each|daily|day|month|monthly|limit|allowance|quota|budget|usage|included|free|are|is|of)){0,3}\\s*[:=]?\\s*${NUM}`,
    "giu",
  ),
  // Copy data keyed by a token name: dailyTokens: "50,000",
  // "dailyTokens": "50,000", maxTokens = 50000
  new RegExp(
    String.raw`[\p{L}_$][\p{L}\p{N}_$]*[Tt]okens?[\p{L}\p{N}_$]*["']?\s*[:=]\s*["'\x60]?\s*${NUM}`,
    "gu",
  ),
];

function findTokenNumbers(text) {
  const spans = [];
  for (const pattern of TOKEN_PATTERNS) {
    pattern.lastIndex = 0;
    for (const match of text.matchAll(pattern)) {
      spans.push({ start: match.index, end: match.index + match[0].length });
    }
  }
  spans.sort((a, b) => a.start - b.start || b.end - a.end);
  const kept = [];
  for (const span of spans) {
    if (kept.some((k) => span.start < k.end && span.end > k.start)) continue;
    kept.push(span);
  }
  return kept;
}

/* ------------------------------------------------------------------ */
/* Check 2: Egypt FX amounts next to EGP/جنيه                          */
/* ------------------------------------------------------------------ */

const FX_AMOUNT_PATTERN =
  /(?<![0-9.,])(?:14[,.]?999|7[,.]?499|2[,.]?499|1[,.]?499|1[,.]?078|749|282|249|108|94|47)(?:\.[0-9]+)?(?![0-9])(?!,[0-9])/g;
const CURRENCY_MARKER_PATTERN = /(?<![A-Za-z])EGP(?![A-Za-z])|جنيه|ج\.م\.?|E£/gi;

function findEgyptFxAmounts(text) {
  const markers = [...text.matchAll(CURRENCY_MARKER_PATTERN)].map((m) => ({
    start: m.index,
    end: m.index + m[0].length,
  }));
  if (markers.length === 0) return [];
  const hits = [];
  for (const match of text.matchAll(FX_AMOUNT_PATTERN)) {
    const start = match.index;
    const end = start + match[0].length;
    const near = markers.some((marker) => {
      const gapStart = marker.start >= end ? end : marker.end;
      const gapEnd = marker.start >= end ? marker.start : start;
      const gap = text.slice(gapStart, gapEnd);
      if (gap.length > FX_MARKER_MAX_GAP) return false;
      // A different number between amount and marker means the marker
      // belongs to that number ("47 dollar plan and 147 EGP"), unless
      // the gap is just an amount list sharing one marker
      // ("EGP 47/94/282", "47, 94, 282 جنيه").
      if (/[0-9]/.test(gap) && !/^[\s0-9/,]+$/.test(gap)) return false;
      // A sentence break or a dollar marker in between disconnects them.
      if (/[.!?؟]/.test(gap)) return false;
      if (/dollar|دولار|\$/i.test(gap)) return false;
      return true;
    });
    if (near) hits.push({ start, end });
  }
  return hits;
}

/* ------------------------------------------------------------------ */
/* Checks 3–5: structural regressions                                  */
/* ------------------------------------------------------------------ */

function checkRefundRoute(root, failures) {
  const rel = "src/routes/refund.tsx";
  const file = join(root, rel);
  if (!existsSync(file)) {
    failures.push({
      check: "refund-route",
      message: `${rel} is missing — the /refund page must exist.`,
    });
    return;
  }
  const text = readFileSync(file, "utf8");
  if (!/["'`]\/refund["'`]/.test(text)) {
    failures.push({
      check: "refund-route",
      message: `${rel} exists but does not register the "/refund" route.`,
    });
  }
}

function checkLegalRoute(root, failures) {
  const rel = "src/pages/legal/LegalRoute.tsx";
  const file = join(root, rel);
  if (!existsSync(file)) {
    failures.push({
      check: "legal-route",
      message: `${rel} is missing — cannot verify legal pages stay static.`,
    });
    return;
  }
  // Comments may explain why SpaMount must not be mounted; only real
  // code (import / JSX / call) counts.
  const code = stripCodeComments(readFileSync(file, "utf8"));
  if (/\bSpaMount\b/.test(code) || /from\s+["'][^"']*spaMount["']/.test(code)) {
    failures.push({
      check: "legal-route",
      message:
        `${rel} mounts SpaMount — legal pages must render the static ` +
        `document only, so they stay readable when the app cannot boot.`,
    });
  }
}

function checkHostRouting404(root, failures) {
  const rel = "src/lib/seo/hostRouting.server.ts";
  const file = join(root, rel);
  if (!existsSync(file)) {
    failures.push({
      check: "host-routing-404",
      message: `${rel} is missing — cannot verify unknown paths return a real 404.`,
    });
    return;
  }
  const code = stripCodeComments(readFileSync(file, "utf8"));
  // A local helper counts only if it is itself defined with status 404.
  const helperIs404 =
    /\bnotFound\s*=\s*(?:async\s*)?\([^)]*\)\s*(?::[^=]+)?=>[\s\S]{0,1500}?status\s*:\s*404\b/.test(code) ||
    /\bfunction\s+notFound\b[\s\S]{0,1500}?status\s*:\s*404\b/.test(code);
  const negatedCheck =
    /!\s*(?:isPublicPath|isKnownPath)\s*\(|(?:isPublicPath|isKnownPath)\s*\([^)]*\)\s*===\s*false/g;
  let ok = false;
  for (const match of code.matchAll(negatedCheck)) {
    const window = code.slice(match.index, match.index + 1500);
    if (/status\s*:\s*404\b/.test(window)) ok = true;
    if (helperIs404 && /\bnotFound\s*\(\s*\)/.test(window)) ok = true;
  }
  if (!ok) {
    failures.push({
      check: "host-routing-404",
      message:
        `${rel} has no real 404 for unknown paths — expected a negated ` +
        `public/known-path check (!isPublicPath(...) or !isKnownPath(...)) ` +
        `returning a response with status 404, not the 200 SPA shell.`,
    });
  }
}

/* ------------------------------------------------------------------ */
/* Walking public copy                                                 */
/* ------------------------------------------------------------------ */

function isScannableCopyFile(name) {
  if (/\.(test|spec)\.[^.]+$/i.test(name)) return false;
  if (/^(AGENTS|README)\.md$/i.test(name)) return false;
  return TEXT_EXTENSIONS.has(extname(name).toLowerCase());
}

function walk(dir, files) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (!SKIP_DIRS.has(entry.name)) walk(join(dir, entry.name), files);
    } else if (entry.isFile() && isScannableCopyFile(entry.name)) {
      files.push(join(dir, entry.name));
    }
  }
  return files;
}

function checkPublicCopy(root, failures) {
  let scanned = 0;
  for (const scope of PUBLIC_COPY_SCOPES) {
    const dir = join(root, scope);
    if (!existsSync(dir) || !statSync(dir).isDirectory()) {
      failures.push({
        check: "public-copy-scope",
        message:
          `public copy scope ${scope}/ is missing — update ` +
          `PUBLIC_COPY_SCOPES in scripts/publish-guard.mjs if it moved, ` +
          `so the guard never silently scans nothing.`,
      });
      continue;
    }
    for (const file of walk(dir, [])) {
      scanned += 1;
      const rel = relative(root, file);
      const text = scannableText(file, readFileSync(file, "utf8"));
      for (const hit of findTokenNumbers(text)) {
        failures.push({
          check: "token-numbers",
          message:
            `${rel}:${lineOf(text, hit.start)} token number in public ` +
            `copy: "${snippet(text, hit.start, hit.end)}" — token ` +
            `allowances are internal and must never be published.`,
        });
      }
      for (const hit of findEgyptFxAmounts(text)) {
        failures.push({
          check: "egypt-fx-amounts",
          message:
            `${rel}:${lineOf(text, hit.start)} Egypt FX amount in public ` +
            `copy: "${snippet(text, hit.start, hit.end)}" next to EGP/جنيه ` +
            `— Egypt prices are the fixed EGP 350/1,050/2,100, never an ` +
            `exchange-rate conversion of the dollar intro ladder.`,
        });
      }
    }
  }
  return scanned;
}

/* ------------------------------------------------------------------ */
/* Entry point                                                         */
/* ------------------------------------------------------------------ */

/** Run every check against a repo root. Returns { failures, scannedFiles }. */
const FORBIDDEN_REPO_PATHS = [
  "ceyo-go-capi-dec24", "ceyo-ready-capi-dec24", "ceyo-ready-sql-rls-dec24",
  "docs/trust-surfaces-dec24", "docs/sql-runbook", "evidence",
  "MERGE-REPORT.md", "SHA256SUMS.txt", "scripts/__pycache__",
];
function checkRepoHygiene(root, failures) {
  for (const rel of FORBIDDEN_REPO_PATHS) {
    if (existsSync(join(root, rel))) failures.push({check:"repo-hygiene",message:`${rel} is temporary overlay/report clutter and must not return.`});
  }
  for (const name of readdirSync(root)) {
    if (/\.(patch|zip|bak|orig)$/i.test(name)) failures.push({check:"repo-hygiene",message:`${name} is a temporary archive/patch and must not be committed at repo root.`});
  }
}
export function runPublishGuard(root) {
  const failures = [];
  checkRepoHygiene(root, failures);
  const scannedFiles = checkPublicCopy(root, failures);
  checkRefundRoute(root, failures);
  checkLegalRoute(root, failures);
  checkHostRouting404(root, failures);
  return { failures, scannedFiles };
}

function main(argv) {
  let root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === "--root" && argv[i + 1]) {
      root = resolve(argv[i + 1]);
      i += 1;
    } else if (!argv[i].startsWith("-")) {
      root = resolve(argv[i]);
    } else {
      console.error(`publish-guard: unknown argument "${argv[i]}"`);
      console.error("usage: node scripts/publish-guard.mjs [--root <repo-root>]");
      return 2;
    }
  }
  if (!existsSync(root) || !statSync(root).isDirectory()) {
    console.error(`publish-guard: root is not a directory: ${root}`);
    return 2;
  }
  const { failures, scannedFiles } = runPublishGuard(root);
  if (failures.length > 0) {
    console.error(
      `PUBLISH BLOCKED: ${failures.length} publish-guard failure(s) ` +
        `(${scannedFiles} public-copy files scanned):`,
    );
    for (const failure of failures) {
      console.error(`  [${failure.check}] ${failure.message}`);
    }
    console.error("Fix the above before publishing. Do not publish around this guard.");
    return 1;
  }
  console.log(
    `publish-guard OK: ${scannedFiles} public-copy files scanned, ` +
      `no token numbers, no Egypt FX amounts, /refund route present, ` +
      `legal pages static, unknown paths return a real 404.`,
  );
  return 0;
}

const invokedAsScript =
  process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (invokedAsScript) process.exit(main(process.argv.slice(2)));
