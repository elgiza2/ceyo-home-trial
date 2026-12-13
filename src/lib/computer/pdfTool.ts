import { z } from "zod";
import type { Computer } from "./e2b.server";

/**
 * Normalise model-shaped arguments instead of rejecting them. Providers
 * routinely emit null for optional fields, a bare title as the file name
 * ("تقرير", "Report: Q1"), an over-long title, or content as an array of
 * lines. The old strict schema threw a ZodError before anything ran — no
 * PDF, no HTML fallback, and userErrorText masked the Zod JSON into a
 * generic "Something went wrong", so the model retried the same call and
 * the user got no file at all. Only genuinely empty content is an error.
 */
export function normalizePdfInput(raw: unknown): { title: string; content: string; name: string } {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const title = (typeof r.title === "string" ? r.title : "").trim().slice(0, 200);
  const content = (Array.isArray(r.content)
    ? r.content.map((c) => (typeof c === "string" ? c : "")).join("\n")
    : typeof r.content === "string" ? r.content : "").slice(0, 200_000);
  let name = (typeof r.name === "string" ? r.name : "").trim().split(/[\\/]/).pop() ?? "";
  name = name.replace(/[^\w\- .()\u0600-\u06FF]+/g, " ").replace(/\s+/g, " ").trim();
  if (!/\.pdf$/i.test(name)) name = `${name.replace(/\.+$/, "") || "document"}.pdf`;
  if (name.length > 84) name = `${name.slice(0, 80).trim()}.pdf`;
  if (name === ".pdf") name = "document.pdf";
  return { title, content, name };
}

export const pdfInput = z.preprocess(
  normalizePdfInput,
  z.object({
    title: z.string().max(200),
    content: z.string().min(1, "generate_pdf needs the document text in `content`"),
    name: z.string().regex(/^[\w\- .()\u0600-\u06FF]{1,80}\.pdf$/i),
  }),
);

/**
 * Python (fpdf2 + HarfBuzz shaping) that renders light markdown to a real PDF
 * with Arabic/RTL support. Data travels as base64 JSON, never as code.
 * Resilient by design — the old version pip-installed and downloaded three
 * fonts from GitHub on EVERY run with no timeout, so one dropped connection
 * killed the whole PDF: now packages/fonts are reused when already in the
 * sandbox, downloads retry with a timeout (in parallel, and the Arabic font
 * only when the document needs it), and Latin-only documents fall back to a
 * built-in font instead of failing.
 *
 * Success is reported with an ASCII marker line. The old code printed
 * json.dumps({"path": out}) and the caller checked output.includes(out) —
 * but json.dumps escapes non-ASCII by default, so for an Arabic file name
 * ("تقرير.pdf") stdout contained \u062a\u0642... and never the literal
 * path: a perfectly rendered PDF was treated as a failure, the HTML
 * fallback then died on the same Arabic name in storage, and no file
 * reached the chat.
 */
export function pdfScript(raw: unknown) {
  const input = pdfInput.parse(raw);
  const out = `/home/user/${input.name}`;
  const data = Buffer.from(JSON.stringify({ ...input, out }), "utf8").toString("base64");
  const script = `
import base64, json, os, re, subprocess, sys, time, urllib.request
from concurrent.futures import ThreadPoolExecutor
try:
    from fpdf import FPDF
    import uharfbuzz  # noqa: F401  (text shaping)
except Exception:
    subprocess.run([sys.executable, "-m", "pip", "-q", "--disable-pip-version-check", "install", "--retries", "3", "--timeout", "20", "fpdf2", "uharfbuzz"], timeout=100, check=False)
    from fpdf import FPDF
d = json.loads(base64.b64decode("${data}").decode("utf-8"))
# Never let a stale file from an earlier message in this thread's sandbox
# pass for this run's output.
try: os.remove(d["out"])
except OSError: pass
fonts = "/home/user/fonts"; os.makedirs(fonts, exist_ok=True)
def fetch_font(job):
    fn, url = job
    p = os.path.join(fonts, fn)
    if os.path.exists(p) and os.path.getsize(p) > 10000: return p
    for attempt in range(3):
        try:
            with urllib.request.urlopen(url, timeout=15) as r, open(p + ".part", "wb") as f:
                f.write(r.read())
            if os.path.getsize(p + ".part") > 10000:
                os.replace(p + ".part", p); return p
        except Exception:
            time.sleep(1 + attempt)
    return None
base = "https://github.com/notofonts/notofonts.github.io/raw/main/fonts"
AR = re.compile(r"[\\u0600-\\u06FF]")
needs_arabic = bool(AR.search(d["title"] + d["content"]))
jobs = [("NotoSans-Regular.ttf", base + "/NotoSans/hinted/ttf/NotoSans-Regular.ttf"),
        ("NotoSans-Bold.ttf", base + "/NotoSans/hinted/ttf/NotoSans-Bold.ttf")]
if needs_arabic:
    jobs.append(("NotoNaskhArabic-Regular.ttf", base + "/NotoNaskhArabic/hinted/ttf/NotoNaskhArabic-Regular.ttf"))
with ThreadPoolExecutor(max_workers=3) as pool:
    fetched = list(pool.map(fetch_font, jobs))
sans, sans_bold = fetched[0], fetched[1]
arabic_font = fetched[2] if needs_arabic else None
if needs_arabic and not arabic_font:
    raise SystemExit("Arabic font could not be downloaded (connection problem). Retry generate_pdf.")
pdf = FPDF(); pdf.set_margins(18, 18, 18); pdf.set_auto_page_break(True, 18); pdf.add_page()
unicode_ok = bool(sans and sans_bold)
if unicode_ok:
    pdf.add_font("Sans", "", sans); pdf.add_font("Sans", "B", sans_bold)
    if arabic_font:
        pdf.add_font("Arabic", "", arabic_font); pdf.set_fallback_fonts(["Arabic"])
    try: pdf.set_text_shaping(True)
    except Exception: pass
def line(text, size=11, bold=False, gap=2):
    if unicode_ok:
        pdf.set_font("Sans", "B" if bold else "", size)
    else:
        pdf.set_font("helvetica", "B" if bold else "", size)
        text = text.encode("latin-1", "replace").decode("latin-1")
    align = "R" if AR.search(text) else "L"
    pdf.multi_cell(0, size * 0.55, text, align=align, new_x="LMARGIN", new_y="NEXT"); pdf.ln(gap)
if d["title"]: line(d["title"], 20, True, 6)
for raw in d["content"].splitlines():
    t = raw.rstrip(); clean = re.sub(r"\\*\\*(.+?)\\*\\*", r"\\1", t)
    if not t.strip(): pdf.ln(3); continue
    m = re.match(r"^(#{1,3})\\s+(.*)", clean)
    if m: line(m.group(2), {1: 17, 2: 14, 3: 12}[len(m.group(1))], True, 3); continue
    if re.match(r"^\\s*\\|?\\s*:?-{3,}", clean): continue
    if clean.lstrip().startswith("|"): line("   ".join(c.strip() for c in clean.strip().strip("|").split("|")), 10); continue
    b = re.match(r"^\\s*[-*•]\\s+(.*)", clean)
    line(("• " + b.group(1)) if b else clean)
pdf.output(d["out"])
print("CEYO_PDF_OK " + json.dumps({"path": d["out"], "pages": pdf.page_no(), "unicode_fonts": unicode_ok}, ensure_ascii=False))
`;
  return { script, out, name: input.name };
}

/** Connection-shaped failures are worth one retry; content errors are not. */
export function isTransientPdfError(output: string): boolean {
  return /connection|fetch failed|network|timed out|timeout|took too long|cloud computer (failed|refused|could not)|ECONN|socket|502|503|504|font could not be downloaded/i.test(output || "");
}

const escapeHtml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Printable HTML version of the same document — the fallback deliverable. */
export function pdfHtmlFallback(raw: unknown): { html: string; name: string } {
  const input = pdfInput.parse(raw);
  const blocks: string[] = [];
  let list: string[] = [];
  const flush = () => { if (list.length) { blocks.push(`<ul>${list.map((i) => `<li>${escapeHtml(i)}</li>`).join("")}</ul>`); list = []; } };
  for (const rawLine of input.content.split("\n")) {
    const t = rawLine.trim().replace(/\*\*(.+?)\*\*/g, "$1");
    if (!t) { flush(); continue; }
    const h = t.match(/^(#{1,3})\s+(.*)/);
    if (h) { flush(); blocks.push(`<h${h[1].length + 1}>${escapeHtml(h[2])}</h${h[1].length + 1}>`); continue; }
    if (/^\|?\s*:?-{3,}/.test(t)) continue;
    if (t.startsWith("|")) { flush(); blocks.push(`<p>${escapeHtml(t.replace(/^\||\|$/g, "").split("|").map((c) => c.trim()).join(" — "))}</p>`); continue; }
    const b = t.match(/^[-*•]\s+(.*)/);
    if (b) { list.push(b[1]); continue; }
    flush(); blocks.push(`<p>${escapeHtml(t)}</p>`);
  }
  flush();
  const title = input.title || input.name.replace(/\.pdf$/i, "");
  const html = `<!doctype html><html><head><meta charset="utf-8"><title>${escapeHtml(title)}</title><style>body{font-family:system-ui,'Noto Naskh Arabic',sans-serif;max-width:760px;margin:40px auto;padding:0 20px;line-height:1.7;color:#111}h1{font-size:28px}@media print{body{margin:0}}</style></head><body dir="auto"><h1>${escapeHtml(title)}</h1>${blocks.join("\n")}</body></html>`;
  return { html, name: input.name.replace(/\.pdf$/i, ".html") };
}

/**
 * Generate + export a PDF with one retry on transient (connection) failure.
 * If the PDF still cannot be produced, deliver the same document as a
 * printable HTML file instead of nothing, and say so plainly. Only when
 * even the fallback cannot be saved does it throw — with BOTH errors in
 * the message, so the chat diagnostic shows the real cause instead of
 * "unknown".
 *
 * Time budget: the loop caps generate_pdf at 300s. A cold sandbox pip
 * install alone can take ~100s, so attempt 1 gets 150s and the (warm)
 * retry 110s, leaving room for the export / HTML fallback inside the cap.
 * The old 140s + 140s + fallback overran it: the tool timed out while
 * generatePdf kept running orphaned, the loop moved on and closed the
 * sandbox under it, and no file was ever attached.
 */
export async function generatePdf(
  computer: Computer,
  raw: unknown,
  save: (input: { path: string; name: string; mime: string }) => Promise<string>,
): Promise<string> {
  const job = pdfScript(raw);
  const saveWithRetry = async (input: { path: string; name: string; mime: string }) => {
    try {
      return await save(input);
    } catch (e) {
      // A rendered file is worth one save retry on a connection drop;
      // re-rendering the whole PDF for a storage blip is not.
      if (!isTransientPdfError(String((e as Error)?.message || e))) throw e;
      return save(input);
    }
  };
  let lastError = "";
  for (let attempt = 0; attempt < 2; attempt++) {
    const out = await computer.run(job.script, "python", attempt === 0 ? 150_000 : 110_000)
      .catch((e) => ({ ok: false, output: String((e as Error)?.message || e) }));
    const escapedOut = job.out.replace(/[^\x00-\x7F]/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, "0")}`);
    if (out.ok && (out.output.includes("CEYO_PDF_OK") || out.output.includes(job.out) || out.output.includes(escapedOut))) {
      try {
        return await saveWithRetry({ path: job.out, name: job.name, mime: "application/pdf" });
      } catch (e) {
        // The PDF exists in the sandbox; if saving it failed, the HTML
        // fallback (different name/mime) may still land. Keep the real
        // save error for the final message either way.
        lastError = `PDF rendered but could not be saved: ${String((e as Error)?.message || e)}`;
        break;
      }
    }
    lastError = out.ok ? "Renderer did not confirm a PDF file." : out.output.slice(-1200);
    if (!isTransientPdfError(lastError) || attempt === 1) break;
  }
  try {
    const { html, name } = pdfHtmlFallback(raw);
    const path = `/home/user/${name}`;
    await computer.writeFile(path, new TextEncoder().encode(html), "text/html");
    const artifact = JSON.parse(await saveWithRetry({ path, name, mime: "text/html" }));
    return JSON.stringify({
      ...artifact, fallback: "html", pdf_error: lastError.slice(0, 400),
      instruction: `PDF generation failed (${lastError.slice(0, 200)}), so the same document was delivered as a printable HTML file instead. Tell the user plainly that it is HTML, not PDF, and offer to retry the PDF.`,
    });
  } catch (fallbackError) {
    throw new Error(`PDF generation failed (${lastError.slice(0, 300)}) and the HTML fallback could not be saved either (${String((fallbackError as Error)?.message || fallbackError).slice(0, 300)}). The document content is not lost — call generate_pdf again to retry.`);
  }
}
