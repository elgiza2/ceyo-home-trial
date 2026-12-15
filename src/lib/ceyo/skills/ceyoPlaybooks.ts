/**
 * Original Ceyo playbooks, hand-written for Ceyo bots (not imported).
 * The generated catalogue in index.ts comes from Muse's skill folders via
 * ~/workspace/ceyo-skills-package/generate.py, which rewrites index.ts and
 * content/ wholesale — so Ceyo's own playbooks live here + content-ceyo/,
 * outside the generated paths, and survive regeneration untouched.
 * library.ts merges this list with the generated catalogue for find_skills.
 */
import type { CatalogEntry } from "../toolCatalog";

export type CeyoPlaybookEntry = CatalogEntry & { id: string; source: "ceyo"; file: string };

export const CEYO_PLAYBOOKS: CeyoPlaybookEntry[] = [
  { id: "ceyo-sourced-research-report", name: "Sourced research report", description: "Research a question and deliver a report where every important claim is traceable to a source actually opened, with disagreements and unknowns stated.", keywords: ["research", "report", "sources", "comparison", "market", "investigate", "بحث", "تقرير", "مصادر", "مقارنة"], category: "research", source: "ceyo", file: "ceyo-sourced-research-report.md" },
  { id: "ceyo-spreadsheets-budgets", name: "Spreadsheets and budgets", description: "Build editable tables, budgets, price lists and expense trackers with real formulas, verified totals and a downloadable spreadsheet file.", keywords: ["spreadsheet", "budget", "table", "excel", "csv", "expenses", "invoice", "جدول", "ميزانية", "مصاريف", "أسعار"], category: "data", source: "ceyo", file: "ceyo-spreadsheets-budgets.md" },
  { id: "ceyo-marketing-plan", name: "Marketing plan", description: "Plan marketing, a launch or a 30-day content calendar for a product, app or shop, zero-budget first, with honest funnel assumptions.", keywords: ["marketing", "launch", "content", "calendar", "campaign", "growth", "تسويق", "خطة", "محتوى", "إطلاق"], category: "business", source: "ceyo", file: "ceyo-marketing-plan.md" },
  { id: "ceyo-arabic-copywriting", name: "Arabic and marketing copywriting", description: "Write Arabic copy that sells — ads, product descriptions, posts and messages — in Modern Standard Arabic or a named dialect, without invented claims.", keywords: ["arabic", "copywriting", "ads", "product", "description", "dialect", "كتابة", "عربي", "إعلان", "وصف", "تسويقي"], category: "language", source: "ceyo", file: "ceyo-arabic-copywriting.md" },
  { id: "ceyo-file-analysis", name: "File and document analysis", description: "Read a shared PDF, spreadsheet, CSV or document properly, compute from its real contents, and separate what it says from inference.", keywords: ["file", "document", "pdf", "analyze", "summarize", "csv", "ملف", "مستند", "تحليل", "تلخيص"], category: "data", source: "ceyo", file: "ceyo-file-analysis.md" },
  { id: "ceyo-meetings-followup", name: "Meetings and follow-up", description: "Prepare a meeting agenda, turn notes into decisions and owned action items, draft the follow-up message and track due dates.", keywords: ["meeting", "agenda", "notes", "action", "items", "follow-up", "اجتماع", "محضر", "متابعة", "مهام"], category: "business", source: "ceyo", file: "ceyo-meetings-followup.md" },
  { id: "ceyo-customer-support", name: "Customer support replies", description: "Draft customer replies for complaints, refunds and delivery questions in the customer's language, inside the owner's real policies.", keywords: ["customer", "support", "complaint", "refund", "reply", "templates", "خدمة", "عملاء", "شكوى", "رد", "استرجاع"], category: "business", source: "ceyo", file: "ceyo-customer-support.md" },
  { id: "ceyo-study-coach", name: "Study coach", description: "Plan revision backwards from an exam date, teach one idea at a time with practice questions, and track weak topics honestly.", keywords: ["study", "exam", "learn", "revision", "quiz", "flashcards", "دراسة", "مذاكرة", "امتحان", "تعلم"], category: "language", source: "ceyo", file: "ceyo-study-coach.md" },
  { id: "ceyo-travel-planning", name: "Travel planning", description: "Plan a trip with current sourced prices, a day-by-day itinerary, a realistic budget table and booking only after explicit approval.", keywords: ["travel", "trip", "itinerary", "hotel", "flight", "vacation", "سفر", "رحلة", "حجز", "فندق"], category: "travel", source: "ceyo", file: "ceyo-travel-planning.md" },
  { id: "ceyo-health-fitness-basics", name: "Health and fitness basics", description: "General healthy-living help — beginner workouts, meal ideas, sleep and habits — with clear limits: no diagnosis, no medical advice.", keywords: ["health", "fitness", "workout", "diet", "sleep", "habits", "صحة", "لياقة", "تمرين", "أكل", "نوم"], category: "health", source: "ceyo", file: "ceyo-health-fitness-basics.md" },
];
