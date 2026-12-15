/** Server-only: picks the language a call should listen and speak in.
 *  Arabic signals win decisively: an Arabic device/profile hint, or any
 *  substantial Arabic in the user's own typed messages. Voice-call
 *  transcripts are excluded from detection — a garbled transcript from a
 *  wrong-language STT must never poison the next call into repeating it
 *  (that loop made the assistant keep listening in English to Arabic). */
import type { SupabaseClient } from "@supabase/supabase-js";

const ARABIC = /[\u0600-\u06FF]/g;
const LATIN = /[A-Za-z]/g;

/** "ar" when most letters in the text are Arabic, "en" when Latin, else null. */
export function scriptLanguage(text: string): "ar" | "en" | null {
  const ar = text.match(ARABIC)?.length || 0;
  const en = text.match(LATIN)?.length || 0;
  if (ar + en < 6) return null;
  return ar >= en ? "ar" : "en";
}

// "auto"/"system" are settings, not languages: slicing them to "au"/"sy"
// produced a language with no native voice, so the call fell back wrongly.
// Profile/hint values also arrive as full names ("arabic") and ISO 639-2/3
// codes ("ara", "eng"): those must normalize to the 2-letter code the voice
// catalogue keys on, or an Arabic hint in that form was missed entirely and
// the call fell back to English.
const LANGUAGE_ALIASES: Record<string, string> = {
  arabic: "ar", ara: "ar", bengali: "bn", ben: "bn", german: "de", deu: "de", ger: "de",
  english: "en", eng: "en", spanish: "es", spa: "es", persian: "fa", farsi: "fa", fas: "fa", per: "fa",
  french: "fr", fra: "fr", fre: "fr", hindi: "hi", hin: "hi", indonesian: "id", ind: "id",
  italian: "it", ita: "it", japanese: "ja", jpn: "ja", korean: "ko", kor: "ko",
  malay: "ms", msa: "ms", may: "ms", dutch: "nl", nld: "nl", dut: "nl", polish: "pl", pol: "pl",
  portuguese: "pt", por: "pt", russian: "ru", rus: "ru", swedish: "sv", swe: "sv",
  swahili: "sw", swa: "sw", thai: "th", tha: "th", turkish: "tr", tur: "tr",
  ukrainian: "uk", ukr: "uk", urdu: "ur", urd: "ur", vietnamese: "vi", vie: "vi",
  chinese: "zh", zho: "zh", chi: "zh",
};
const usable = (raw: string) => {
  const v = (raw || "").trim().toLowerCase();
  if (!v || v === "auto" || v === "system" || v === "default") return "";
  const code = v.split(/[-_ ]/)[0];
  if (LANGUAGE_ALIASES[code]) return LANGUAGE_ALIASES[code];
  // Unknown 3-letter codes keep the 2-letter contract downstream expects.
  return /^[a-z]{2,3}$/.test(code) ? code.slice(0, 2) : "";
};

export async function callLanguage(db: SupabaseClient, userId: string, hint = ""): Promise<string> {
  // An Arabic hint (device locale ar-EG from the Android assistant, or an
  // Arabic UI) is a strong signal — nobody sets those by accident. An
  // English hint is weak (many Arabic speakers keep an English UI), so it
  // only decides after the checks below.
  if (usable(hint) === "ar") return "ar";
  let profileLang = "";
  try {
    const { data } = await db.from("profiles").select("language").eq("id", userId).maybeSingle();
    profileLang = usable(String((data as { language?: string } | null)?.language || ""));
    if (profileLang === "ar") return "ar";
  } catch { /* fall through to chat */ }
  try {
    const { data } = await db.from("messages").select("content,metadata").eq("user_id", userId).eq("role", "user").order("created_at", { ascending: false }).limit(100);
    const typed = ((data ?? []) as Array<{ content: string | null; metadata: { voiceOrigin?: string } | null }>)
      .filter((m) => m.metadata?.voiceOrigin !== "call")
      .slice(0, 60)
      .map((m) => m.content || "")
      .join(" ");
    const ar = typed.match(ARABIC)?.length || 0;
    // Any real Arabic the user typed = Arabic speaker, full stop. English
    // UI/device locale and pasted English prompts must never outweigh it:
    // the 2026-12-15 assistant call logged language=en for an Arabic user
    // whose recent typed messages were mostly English work prompts, and
    // English STT then garbled his Arabic speech. Arabic wins always.
    if (ar >= 10) return "ar";
    const fromChat = scriptLanguage(typed);
    if (fromChat) return fromChat;
  } catch { /* fall back to settings */ }
  return profileLang || usable(hint) || "en";
}
