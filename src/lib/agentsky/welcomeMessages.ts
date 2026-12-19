/** One clean welcome per new bot / new group, in the user's language.
 * Deterministic message ids make retries idempotent: the same creation
 * can never post the welcome twice. */

export function welcomeLanguage(saved: string | null | undefined, system?: string): "ar" | "en" {
  const value = (saved && saved !== "system" ? saved : system || "").toLowerCase();
  return value.startsWith("ar") ? "ar" : "en";
}

export function botWelcomeText(name: string, lang: "ar" | "en", description?: string): string {
  const clean = (description || "").trim().replace(/\s+/g, " ").slice(0, 120);
  if (lang === "ar") return clean ? `أهلاً بيك! أنا ${name}. ${clean} ابعتلي أول مهمة ونبدأ.` : `أهلاً بيك! أنا ${name}، جاهز أشتغل معاك. ابعتلي أول مهمة ونبدأ.`;
  return clean ? `Hi! I'm ${name}. ${clean} Send me your first task and we'll start.` : `Hi! I'm ${name}, ready to work with you. Send me your first task and we'll start.`;
}

export function groupWelcomeText(groupName: string, leadName: string, lang: "ar" | "en"): string {
  if (lang === "ar") return `أهلاً بيك في ${groupName}! أنا ${leadName}، المسؤول عن تنسيق الفريق هنا. ابعت هدفك وهنقسمه ونخلصه مع بعض.`;
  return `Welcome to ${groupName}! I'm ${leadName}, coordinating the team here. Send your goal and we'll split it up and get it done together.`;
}

/** Stable UUID-shaped id from a seed (FNV-1a based, version/variant set). */
export function deterministicWelcomeId(seed: string): string {
  const bytes = new Uint8Array(16);
  let h1 = 0x811c9dc5, h2 = 0x01000193;
  for (let i = 0; i < seed.length; i++) {
    const c = seed.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ (c + i), 0x85ebca6b) >>> 0;
    bytes[i % 16] ^= (h1 >> ((i % 4) * 8)) & 0xff;
    bytes[(i * 7 + 3) % 16] ^= (h2 >> ((i % 4) * 8)) & 0xff;
  }
  bytes[6] = (bytes[6] & 0x0f) | 0x50;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}
