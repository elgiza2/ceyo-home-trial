import { z } from "zod";
import type { Computer } from "./e2b.server";

export const pdfInput = z.object({
  title: z.string().trim().max(200).default(""),
  content: z.string().min(1).max(200000),
  name: z.string().trim().regex(/^[\w\- .()\u0600-\u06FF]{1,80}\.pdf$/i).default("document.pdf"),
});

/**
 * Python (fpdf2 + HarfBuzz shaping) that renders light markdown to a real PDF
 * with Arabic/RTL support. Data travels as base64 JSON, never as code.
 * Resilient by design — the old version pip-installed and downloaded three
 * fonts from GitHub on EVERY run with no timeout, so one dropped connection
 * killed the whole PDF: now packages/fonts are reused when already in the
 * sandbox, downloads retry with a timeout, and Latin-only documents fall
 * back to a built-in font instead of failing.
 */
export function pdfScript(raw: unknown) {
  const input = pdfInput.parse(raw);
  const out = `/home/user/${input.name}`;
  const data = Buffer.from(JSON.stringify({ ...input, out }), "utf8").toString("base64");
  const script = `
import base64, json, os, re, subprocess, sys, time, urllib.request
try:
    from fpdf import FPDF
    import uharfbuzz  # noqa: F401  (text shaping)
except Exception:
    subprocess.run([sys.executable, "-m", "pip", "-q", "install", "--retries", "3", "--timeout", "20", "fpdf2", "uharfbuzz"], timeout=150, check=False)
    from fpdf import FPDF
d = json.loads(base64.b64decode("${data}").decode("utf-8"))
fonts = "/home/user/fonts"; os.makedirs(fonts, exist_ok=True)
def fetch_font(fn, url):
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
arabic_font = fetch_font("NotoNaskhArabic-Regular.ttf", base + "/NotoNaskhArabic/hinted/ttf/NotoNaskhArabic-Regular.ttf")
sans = fetch_font("NotoSans-Regular.ttf", base + "/NotoSans/hinted/ttf/NotoSans-Regular.ttf")
sans_bold = fetch_font("NotoSans-Bold.ttf", base + "/NotoSans/hinted/ttf/NotoSans-Bold.ttf")
AR = re.compile(r"[\\u0600-\\u06FF]")
needs_arabic = bool(AR.search(d["title"] + d["content"]))
if needs_arabic and not arabic_font:
    raise SystemExit("Arabic font could not be downloaded (connection problem). Retry generate_pdf.")
pdf = FPDF(); pdf.set_margins(18, 18, 18); pdf.set_auto_page_break(True, 18); pdf.add_page()
unicode_ok = bool(sans and sans_bold)
if unicode_ok:
    pdf.add_font("Sans", "", sans); pdf.add_font("Sans", "B", sans_bold)
    if arabic_font:
        pdf.add_font("Arabic", "", arabic_font); pdf.set_fallback_fonts(["Arabic"])
    pdf.set_text_shaping(True)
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
print(json.dumps({"path": d["out"], "pages": pdf.page_no(), "unicode_fonts": unicode_ok}))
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
 * even the fallback cannot be saved does it throw a clear error.
 */
export async function generatePdf(
  computer: Computer,
  raw: unknown,
  save: (input: { path: string; name: string; mime: string }) => Promise<string>,
): Promise<string> {
  const job = pdfScript(raw);
  let lastError = "";
  for (let attempt = 0; attempt < 2; attempt++) {
    const out = await computer.run(job.script, "python", 140000).catch((e) => ({ ok: false, output: String((e as Error)?.message || e) }));
    if (out.ok && out.output.includes(job.out)) {
      try {
        return await save({ path: job.out, name: job.name, mime: "application/pdf" });
      } catch (e) {
        lastError = String((e as Error)?.message || e);
        if (!isTransientPdfError(lastError) || attempt === 1) break;
        continue;
      }
    }
    lastError = out.ok ? "Renderer did not confirm a PDF file." : out.output.slice(-1200);
    if (!isTransientPdfError(lastError) || attempt === 1) break;
  }
  try {
    const { html, name } = pdfHtmlFallback(raw);
    const path = `/home/user/${name}`;
    await computer.writeFile(path, new TextEncoder().encode(html), "text/html");
    const artifact = JSON.parse(await save({ path, name, mime: "text/html" }));
    return JSON.stringify({
      ...artifact, fallback: "html", pdf_error: lastError.slice(0, 400),
      instruction: `PDF generation failed (${lastError.slice(0, 200)}), so the same document was delivered as a printable HTML file instead. Tell the user plainly that it is HTML, not PDF, and offer to retry the PDF.`,
    });
  } catch {
    throw new Error(`PDF generation failed and the HTML fallback could not be saved either. Reason: ${lastError.slice(0, 300)}. The document content is not lost — call generate_pdf again to retry.`);
  }
}
