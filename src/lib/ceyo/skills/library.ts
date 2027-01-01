/**
 * The full skill library the agent searches: the generated catalogue
 * (index.ts, 353 imported playbooks — never hand-edit it) merged with
 * Ceyo's own original playbooks (ceyoPlaybooks.ts + content-ceyo/).
 * find_skills / load_skill go through here so both sets are searchable
 * and loadable, and regenerating index.ts cannot drop the Ceyo set.
 */
import { normalizeCatalogText, searchCatalog } from "../toolCatalog";
import { CEYO_PLAYBOOKS, type CeyoPlaybookEntry } from "./ceyoPlaybooks";
import { SKILL_CATALOG, SKILL_COUNT, type SkillEntry } from "./index";

export type LibrarySkillEntry = SkillEntry | CeyoPlaybookEntry;

export const CEYO_PLAYBOOK_COUNT = CEYO_PLAYBOOKS.length;
export const LIBRARY_SKILL_COUNT = SKILL_COUNT + CEYO_PLAYBOOK_COUNT;
export const LIBRARY_CATALOG: LibrarySkillEntry[] = [...CEYO_PLAYBOOKS, ...SKILL_CATALOG];

/**
 * Arabic task words -> the English words the 353 imported playbooks are
 * indexed by. Without this an Arabic find_skills query ("احجز طيران")
 * matched only the 10 Ceyo playbooks with Arabic keywords and missed the
 * imported flight/hotel/video skills entirely. Keys are stored folded
 * (normalizeCatalogText form: ة->ه, إ->ا …) and matched as substrings, so
 * inflected forms ("للطيران", "فيديوهات") still expand.
 */
const ARABIC_SKILL_SYNONYMS: Record<string, string> = {
  "طيران": "flight booking travel",
  "رحله": "trip travel itinerary",
  "سفر": "travel trip flight hotel",
  "فندق": "hotel booking travel",
  "حجز": "booking reservation",
  "فيديو": "video edit short",
  "مونتاج": "video editing montage",
  "صوره": "image photo design",
  "صور": "image photo",
  "تصميم": "design ui ux",
  "موقع": "website web design",
  "تطبيق": "app android mobile",
  "اندرويد": "android app",
  "برمجه": "code programming software",
  "كود": "code programming",
  "تسويق": "marketing advertising campaign",
  "اعلان": "advertising marketing copywriting",
  "كتابه": "writing copywriting content",
  "مقال": "writing article content",
  "ترجمه": "translate translation language",
  "لغه": "language learning",
  "دراسه": "study exam learning",
  "مذاكره": "study exam revision",
  "امتحان": "exam study quiz",
  "صحه": "health fitness sleep",
  "تمرين": "fitness workout exercise",
  "رياضه": "fitness workout sport",
  "اكل": "food recipe cooking",
  "وصفه": "recipe cooking food",
  "طبخ": "cooking recipe",
  "فلوس": "money budget finance",
  "ميزانيه": "budget finance spreadsheet",
  "مصاريف": "expenses budget spreadsheet",
  "اجتماع": "meeting agenda followup",
  "بحث": "research search report",
  "تقرير": "report research document",
  "ملف": "file document pdf",
  "مستند": "document file pdf",
  "اخبار": "news research",
  "وظيفه": "job career resume",
  "شغل": "job career work",
  "سيره": "resume cv career",
  "شراء": "shopping buy product",
  "تسوق": "shopping buy",
  "بيع": "selling marketing ecommerce",
  "متجر": "ecommerce shop store",
  "لعبه": "game gaming",
  "موسيقي": "music audio song",
  "صوت": "audio voice speech",
  "بيانات": "data analysis spreadsheet",
  "جدول": "spreadsheet table data",
  "عرض": "presentation slides",
  "ايميل": "email message",
  "رساله": "message email writing",
  "خدمه عملاء": "customer support",
  "شكوي": "complaint customer support",
  "قانون": "legal law contract",
  "عقد": "contract legal",
  "ريلز": "reels short vertical video",
  "تيك توك": "tiktok short video reel",
  "يوتيوب": "youtube video",
  "لوجو": "logo image design brand",
  "شعار": "logo brand image design",
  "ابلكيشن": "app mobile application build",
  "سكربت": "script code programming",
  "انشاء ملف": "create file deliver download",
  "تسليم ملف": "file delivery download create",
  "كمبيوتر": "computer code run command",
  "شغل طويل": "long task background computer hours",
  "مهام طويله": "long task background hours",
  "ريديت": "reddit subreddit community thread forum",
  "تويتر": "twitter x post tweet thread social",
  "بوست": "post tweet thread social reddit",
};

/** Query plus English expansions for any Arabic task words it contains. */
export function expandSkillQuery(query: string): string {
  const folded = normalizeCatalogText(query);
  if (!/[؀-ۿ]/.test(folded)) return query;
  const extra = new Set<string>();
  for (const [arabic, english] of Object.entries(ARABIC_SKILL_SYNONYMS)) {
    if (folded.includes(arabic)) for (const word of english.split(" ")) extra.add(word);
  }
  return extra.size ? `${query} ${[...extra].join(" ")}` : query;
}

/** Find playbooks (Ceyo originals + imported) matching a task, best first.
 * Arabic queries are expanded to the imported catalogue's English index. */
export function searchLibrarySkills(query: string, limit = 5): LibrarySkillEntry[] {
  return searchCatalog(LIBRARY_CATALOG, expandSkillQuery(query), limit) as LibrarySkillEntry[];
}

/** Id as the model might type it, folded to catalogue form: quotes/backticks
 * and a trailing .md stripped, spaces/underscores to hyphens, lowercased. */
export function normalizeSkillId(id: string): string {
  return String(id ?? "")
    .trim()
    .replace(/^[`"']+|[`"']+$/g, "")
    .trim()
    .toLowerCase()
    .replace(/\.md$/, "")
    .replace(/[\s_]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

/**
 * Catalogue entry for one skill id across both sets, or undefined. Tolerant
 * of how the model retypes an id ("Flight Booking", "flight_booking",
 * "flight-booking.md") and of a unique display name, so load_skill does not
 * waste a step bouncing back to find_skills over punctuation. Exact ids win
 * first (some ids really contain underscores, e.g. anatomy_reveal); an
 * ambiguous name matches nothing rather than loading the wrong playbook.
 */
export function getLibrarySkill(id: string): LibrarySkillEntry | undefined {
  const raw = String(id ?? "").trim().toLowerCase();
  const exact = LIBRARY_CATALOG.find((s) => s.id === raw);
  if (exact) return exact;
  const key = normalizeSkillId(id);
  if (!key) return undefined;
  const byId = LIBRARY_CATALOG.filter((s) => normalizeSkillId(s.id) === key);
  if (byId.length === 1) return byId[0];
  if (byId.length > 1) return undefined;
  const byName = LIBRARY_CATALOG.filter((s) => normalizeSkillId(s.name) === key);
  return byName.length === 1 ? byName[0] : undefined;
}
