import { supabase } from "@/integrations/supabase/client";
import { documentInput } from "./content";
import { extractPdfTextAsync } from "./pdfText";
export { extractPdfText } from "./pdfText";

/** PDF/Office attachment fallback: server-side Reducto parse -> markdown document. */
export async function parseDocumentAttachment(file: File) {
  const { data: session } = await supabase.auth.getSession();
  const token = session.session?.access_token;
  if (!token) throw new Error("Sign in first");
  const form = new FormData();
  form.append("file", file);
  const r = await fetch("/api/parse-document", { method: "POST", headers: { Authorization: `Bearer ${token}` }, body: form });
  const j = await r.json().catch(() => null);
  if (!r.ok || !j?.content) {
    const local = /\.pdf$/i.test(file.name) || file.type === "application/pdf" ? await extractPdfTextAsync(new Uint8Array(await file.arrayBuffer())) : "";
    if (local) return { name: file.name, mime: "text/markdown", content: local.slice(0, 100000) };
    throw new Error(j?.error || `${file.name}: could not parse this document`);
  }
  return { name: String(j.name || file.name), mime: "text/markdown", content: String(j.content).slice(0, 100000) };
}

export async function saveDocument(input: { name: string; mime: string; content: string }) {
  const value = documentInput.parse(input);
  if (!value.name || !value.mime || !value.content) throw new Error("Empty document");
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) throw new Error("Sign in first");
  const { data, error } = await supabase.from("agent_documents").insert({ name: value.name, mime: value.mime, content: value.content, user_id: auth.user.id }).select("id").single();
  if (error) throw error;
  return data;
}
