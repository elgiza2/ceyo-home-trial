import type { ReactNode } from "react";
import { ChatLink } from "@/components/chat/ChatLink";
import "@/styles/chat-previews.css";

/**
 * Readable document rendering for text/markdown reports.
 * Raw <pre> garbled Arabic reports: markdown links showed as reversed
 * brackets, percent-encoded URLs wrapped for screens, and bidi reordered
 * punctuation. Here each block gets dir="auto", links render as named
 * chips (never the raw URL), and prose uses the normal font.
 */
const INLINE = /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)|(https?:\/\/[^\s<>"')\]]+)/g;

export function renderInline(text: string, keyPrefix: string): ReactNode[] {
  const out: ReactNode[] = [];
  let last = 0;
  let i = 0;
  for (const m of text.matchAll(INLINE)) {
    const at = m.index ?? 0;
    if (at > last) out.push(text.slice(last, at));
    const label = m[1];
    const href = m[2] || m[3];
    out.push(
      <ChatLink key={`${keyPrefix}-${i++}`} href={href}>
        {label || href}
      </ChatLink>,
    );
    last = at + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  // **bold** spans left as plain markers look broken in reports; strip them.
  return out.map((node) =>
    typeof node === "string" ? node.replace(/\*\*([^*]+)\*\*/g, "$1") : node,
  );
}

type Block =
  | { kind: "heading"; level: number; text: string }
  | { kind: "item"; text: string }
  | { kind: "para"; text: string };

export function parseDocument(content: string): Block[] {
  const blocks: Block[] = [];
  for (const rawLine of content.replace(/\r\n?/g, "\n").split("\n")) {
    const line = rawLine.trim();
    if (!line) continue;
    const heading = /^(#{1,4})\s+(.*)$/.exec(line);
    if (heading) {
      blocks.push({ kind: "heading", level: heading[1].length, text: heading[2] });
      continue;
    }
    const item = /^(?:[-*•]|\d+[.)])\s+(.*)$/.exec(line);
    if (item) {
      blocks.push({ kind: "item", text: item[1] });
      continue;
    }
    const prev = blocks[blocks.length - 1];
    // Wrapped prose lines belong to the same paragraph.
    if (prev?.kind === "para") prev.text += ` ${line}`;
    else blocks.push({ kind: "para", text: line });
  }
  return blocks;
}

export function DocumentText({ content }: { content: string }) {
  const blocks = parseDocument(content);
  if (!blocks.length) return null;
  return (
    <article className="mx-auto w-full max-w-2xl px-1 py-2 text-[15px] leading-8 text-white/90">
      {blocks.map((block, i) => {
        if (block.kind === "heading") {
          const cls =
            block.level <= 1
              ? "mb-4 mt-2 text-2xl font-bold leading-snug text-white"
              : block.level === 2
                ? "mb-3 mt-7 text-lg font-bold leading-snug text-white"
                : "mb-2 mt-5 text-base font-semibold leading-snug text-white";
          return (
            <h2 key={i} dir="auto" className={cls} style={{ unicodeBidi: "plaintext" }}>
              {renderInline(block.text, `h${i}`)}
            </h2>
          );
        }
        if (block.kind === "item") {
          return (
            <div key={i} dir="auto" className="mb-2 flex gap-2 ps-1" style={{ unicodeBidi: "plaintext" }}>
              <span aria-hidden="true" className="mt-[13px] h-1.5 w-1.5 shrink-0 rounded-full bg-white/50" />
              <p dir="auto" className="min-w-0 flex-1 [overflow-wrap:anywhere]">{renderInline(block.text, `i${i}`)}</p>
            </div>
          );
        }
        return (
          <p key={i} dir="auto" className="mb-4 [overflow-wrap:anywhere]" style={{ unicodeBidi: "plaintext" }}>
            {renderInline(block.text, `p${i}`)}
          </p>
        );
      })}
    </article>
  );
}
