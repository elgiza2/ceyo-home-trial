import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { compactMessages } from "./selfHealing";
import { normalizeChatHistory } from "./chatHistory";
import { extractPdfText } from "./resources";
describe("P8",()=>{
 it("docs forced dark inline + css",()=>{expect(readFileSync("src/pages/docs/StaticDocsDoc.tsx","utf8")).toContain('background:"#1c1c1e"');expect(readFileSync("src/styles/ceyo.css","utf8")).toContain("P8 docs readable")});
 it("latest image never omitted even if newer text follows",()=>{const img="data:image/png;base64,"+"A".repeat(900000);const msgs:any[]=[{role:"user",content:[{type:"text",text:"old"},{type:"image_url",image_url:{url:img}}]},{role:"assistant",content:"x".repeat(30000)},{role:"user",content:"what was in it?"}];compactMessages(msgs,12000,1);expect(JSON.stringify(msgs)).toContain("data:image/png;base64,AAAA");expect(JSON.stringify(msgs)).not.toContain("[photo omitted")});
 it("history keeps latest image row",()=>{const out=normalizeChatHistory([{role:"user",content:"newer",created_at:"2026-12-28T02:00:00Z"},{role:"user",content:"pic",created_at:"2026-12-28T01:00:00Z",metadata:{images:["data:image/png;base64,AAA"]}}]);expect(JSON.stringify(out)).toContain("image_url")});
 it("pdf phrase extracted end to end",()=>{const pdf=new TextEncoder().encode("%PDF-1.4 BT (P8 secret phrase works) Tj ET");expect(extractPdfText(pdf)).toContain("P8 secret phrase works");expect(readFileSync("src/pages/agent/hub/HubChat.tsx","utf8")).toContain("parseDocumentAttachment(f)")});
});
