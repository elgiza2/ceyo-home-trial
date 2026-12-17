/** Pure Telegram bot surface: commands, texts and inline keyboards (no I/O). */

export const BOT_COMMANDS = [
  { command: "start", description: "ابدأ / Start" },
  { command: "help", description: "المساعدة / Help" },
  { command: "bots", description: "بوتاتي / My bots" },
  { command: "new", description: "محادثة جديدة / New chat" },
  { command: "subscribe", description: "اشترك بـ Stars ⭐ / Subscribe" },
  { command: "app", description: "افتح التطبيق / Open app" },
  { command: "unlink", description: "فك الربط / Unlink" },
] as const;

export type BotCommand = (typeof BOT_COMMANDS)[number]["command"];

/** "/bots@CeyoBot extra" -> { command: "bots", arg: "extra" }; plain text -> null. */
export function parseCommand(text: string): { command: BotCommand; arg: string } | null {
  const m = text.trim().match(/^\/([a-z_]+)(?:@\w+)?(?:\s+([\s\S]*))?$/i);
  if (!m) return null;
  const command = m[1].toLowerCase();
  if (!BOT_COMMANDS.some((c) => c.command === command)) return null;
  return { command: command as BotCommand, arg: (m[2] ?? "").trim() };
}

export const APP_URL = "https://telegram.ceyo.si";

export type BotLang = "ar" | "en";
/** Device language from Telegram language_code: Arabic -> ar, everything else -> en. */
export const botLang = (code?: string | null): BotLang => (code?.toLowerCase().startsWith("ar") ? "ar" : "en");
const esc = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
/** Animated red bot (sendAnimation before /start text; custom-emoji pack can replace it later). */
export const START_ANIMATION_URL = "https://telegram.ceyo.si/brand/ceyo-bot-red.gif";

/** /start welcome: bold, clean, tidy, in the user's device language (HTML parse_mode). */
export function welcomeText(linked: boolean, botName?: string, lang: BotLang = "ar") {
  const name = esc(botName ?? (lang === "ar" ? "وكيلك" : "your agent"));
  if (lang === "en") return linked
    ? `<b>Welcome to Ceyo</b> 👋\n\n<b>I'm ${name}.</b>\nMessage me here — text or voice — and everything is saved to your account.\n\n<b>Tap below to open the app.</b>`
    : `<b>Welcome to Ceyo</b> 👋\n\n<b>Your AI crew, ready to work.</b>\nOpen the app below and your account is created automatically.`;
  return linked
    ? `<b>أهلًا بيك في Ceyo</b> 👋\n\n<b>أنا ${name}.</b>\nكلمني هنا عادي — نص أو فويس — وكل حاجة بتتحفظ في حسابك.\n\n<b>افتح التطبيق من الزرار تحت.</b>`
    : `<b>أهلًا بيك في Ceyo</b> 👋\n\n<b>فريقك الذكي جاهز يشتغل.</b>\nافتح التطبيق من الزرار تحت وحسابك هيتعمل تلقائيًا.`;
}

export function helpText(lang: BotLang = "ar") {
  return lang === "en"
    ? ["<b>How can I help?</b> Message me normally or send a voice note 🎙️", "", "<b>/bots</b> — choose your bot", "<b>/new</b> — new chat", "<b>/subscribe</b> — subscribe with Telegram Stars ⭐", "<b>/app</b> — open Ceyo", "<b>/unlink</b> — unlink your account"].join("\n")
    : ["<b>أقدر أساعدك في إيه؟</b> كلمني عادي أو ابعت فويس 🎙️", "", "<b>/bots</b> — اختار البوت اللي بتكلمه", "<b>/new</b> — محادثة جديدة", "<b>/subscribe</b> — اشترك بـ Telegram Stars ⭐", "<b>/app</b> — افتح تطبيق Ceyo", "<b>/unlink</b> — فك ربط حسابك"].join("\n");
}

type Button = { text: string; callback_data?: string; url?: string; web_app?: { url: string } };
export const keyboard = (rows: Button[][]) => ({ inline_keyboard: rows });

export function mainKeyboard(linked: boolean, lang: BotLang = "ar") {
  const t = lang === "en" ? ["🚀 Open app", "🤖 My bots", "✨ New chat", "⭐ Subscribe with Stars", "❓ Help"] : ["🚀 افتح التطبيق", "🤖 بوتاتي", "✨ محادثة جديدة", "⭐ اشترك بـ Stars", "❓ مساعدة"];
  const rows: Button[][] = [[{ text: t[0], web_app: { url: APP_URL } }]];
  if (linked) rows.push([{ text: t[1], callback_data: "bots" }, { text: t[2], callback_data: "new" }]);
  rows.push([{ text: t[3], callback_data: "subscribe" }]);
  rows.push([{ text: t[4], callback_data: "help" }]);
  return keyboard(rows);
}

export function botsKeyboard(bots: { id: string; name: string }[], currentId: string) {
  return keyboard([
    ...bots.slice(0, 20).map((b) => [{ text: `${b.id === currentId ? "✅ " : "🤖 "}${b.name}`, callback_data: `bot:${b.id}` }]),
    [{ text: "🚀 افتح التطبيق", web_app: { url: APP_URL } }],
  ]);
}

/** Split a reply into Telegram-sized chunks on line boundaries when possible. */
export function chunkText(text: string, max = 4000): string[] {
  const out: string[] = [];
  let rest = text;
  while (rest.length > max) {
    const cut = rest.lastIndexOf("\n", max);
    const at = cut > max / 2 ? cut : max;
    out.push(rest.slice(0, at));
    rest = rest.slice(at).replace(/^\n/, "");
  }
  if (rest) out.push(rest);
  return out;
}
