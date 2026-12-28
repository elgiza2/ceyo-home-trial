/**
 * User-bubble display for attached documents. The stored message carries
 * an internal instruction for the bot ("Attached document: x; read_file
 * id=… Read its actual contents before answering.") — that must never
 * render in the bubble. The bot still receives the stored text unchanged;
 * only the display is cleaned, keeping the file name visible.
 */
const REF_LINE = /^Attached document:\s*(.+?);\s*read_file id=\S+\.\s*Read its actual contents before answering\.$/;

export function displayUserText(text: string, ar = false): string {
  if (!text.includes("read_file id=")) return text;
  return text
    .split("\n")
    .map((line) => {
      const m = REF_LINE.exec(line.trim());
      return m ? `${ar ? "ملف مرفق" : "Attached file"}: ${m[1]}` : line;
    })
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
