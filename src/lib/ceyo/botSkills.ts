/** Per-bot skills: each groups agent tools. A bot stores switched-off skill ids in bots.look.skillsOff;
 *  everything is on by default so existing bots keep every capability.
 *  Every agent tool belongs to exactly one group (botSkills.test.ts checks this against the
 *  tool definitions in agentLoop/catalogTools/extraTools/workspaceTools/chatTurn/apifyTools),
 *  so switching a group off removes exactly those tools from the loop. */
export type BotSkill = { id: string; name: string; nameAr: string; description: string; tools: string[] };
export type BotSkillId = BotSkill["id"];

export const BOT_SKILLS: BotSkill[] = [
  { id: "web", name: "Web search & reading", nameAr: "البحث في الويب", description: "Searches the web and news, reads pages, feeds and archives", tools: ["web_search", "news_search", "read_url", "news_feed", "wikipedia", "web_archive", "hacker_news"] },
  { id: "browser", name: "Browser", nameAr: "المتصفح", description: "Uses its own signed-in browser on sites", tools: ["browser"] },
  { id: "computer", name: "Cloud computer & code", nameAr: "الكمبيوتر والأكواد", description: "Runs code, edits files, git, controls your connected computer", tools: ["run_code", "file_editor", "grep_code", "code_outline", "git", "export_project_zip", "desktop_command", "prepare_dev_env"] },
  { id: "documents", name: "Documents & PDFs", nameAr: "المستندات والمكتبة", description: "Creates PDFs and files, searches and reads your saved documents", tools: ["generate_pdf", "export_file", "save_file", "read_file", "search_documents"] },
  { id: "video", name: "Video & media", nameAr: "الفيديو والميديا", description: "Edits and renders videos, voiceovers, stock media", tools: ["prepare_media", "analyze_media", "inspect_media", "transcribe_words", "search_stock_media", "make_promo_video", "create_video_montage", "create_voiceover", "create_full_video", "create_motion_video", "render_html_video"] },
  { id: "routines", name: "Routines", nameAr: "الروتينات", description: "Schedules recurring tasks and trigger links", tools: ["create_routine", "update_routine", "delete_routine", "set_routine_active", "list_routines", "routine_trigger_link"] },
  { id: "memory", name: "Memory", nameAr: "الذاكرة", description: "Remembers what you ask it to", tools: ["remember", "forget", "list_memories"] },
  { id: "apps", name: "Connected apps", nameAr: "التطبيقات المربوطة", description: "Gmail, Calendar and other connected apps (email, calendar, Drive…)", tools: ["list_connected_accounts", "find_integration_tools", "connect_app", "request_integration_action"] },
  { id: "calls", name: "Calls", nameAr: "المكالمات", description: "Calls you, places phone calls and controls your linked phone", tools: ["call_user", "phone_call", "phone_control"] },
  { id: "images", name: "Images & diagrams", nameAr: "الصور والرسومات", description: "Draws images and logos, QR codes and diagrams", tools: ["generate_image", "qr_code", "mermaid_diagram"] },
  { id: "cards", name: "Interactive cards & questions", nameAr: "الكروت التفاعلية والأسئلة", description: "Shows rich tappable cards and asks you to choose", tools: ["show_card", "ask_user"] },
  { id: "research", name: "Research & studies", nameAr: "البحث والدراسات", description: "Deep sourced research, papers, books and universities", tools: ["deep_research", "arxiv_search", "crossref_search", "pubmed_search", "book_search", "wikidata_search", "universities"] },
  { id: "dev-lookup", name: "Developer lookup", nameAr: "بحث المطورين", description: "GitHub, packages, Stack Overflow, DNS and IP lookups", tools: ["github_repo", "github_search", "github_user", "package_info", "npm_search", "crate_info", "stackoverflow_search", "dns_lookup", "ip_lookup"] },
  { id: "everyday", name: "Everyday info", nameAr: "معلومات يومية", description: "Weather, prayer times, Quran, holidays, time, dictionary and countries", tools: ["weather", "air_quality", "earthquakes", "sunrise_sunset", "prayer_times", "quran_ayah", "public_holidays", "current_time", "country_info", "dictionary"] },
  { id: "money", name: "Money & wallet", nameAr: "المال والمحفظة", description: "Calculator, exchange and crypto prices, your wallet (sends need your confirmation)", tools: ["calculate", "exchange_rate", "crypto_price", "wallet_overview", "wallet_propose_send", "wallet_propose_trade"] },
  { id: "food-entertainment", name: "Food & entertainment", nameAr: "الأكل والترفيه", description: "Recipes, food barcodes, TV shows and app store search", tools: ["recipe_search", "food_barcode", "tv_show", "app_store_search"] },
  { id: "team", name: "Bots & delegation", nameAr: "البوتات والتفويض", description: "Creates bots and teams and delegates work to specialists", tools: ["list_my_bots", "create_bot", "create_team", "create_bot_group", "assign_bot_role", "delegate_to_bot"] },
  { id: "people", name: "Messaging people", nameAr: "مراسلة الناس", description: "Finds other Ceyo users and messages them for you", tools: ["find_person", "message_person"] },
  { id: "telegram", name: "Telegram", nameAr: "تيليجرام", description: "Runs and hosts Telegram bots and reads their messages", tools: ["telegram_bot", "host_telegram_bot", "stop_telegram_bot", "read_telegram_messages", "my_telegram_link", "my_channel_code"] },
  { id: "websites", name: "Publishing websites", nameAr: "نشر المواقع", description: "Publishes web pages with a live link and shortens URLs", tools: ["publish_website", "shorten_url"] },
  { id: "automation", name: "Automation & APIs", nameAr: "الأتمتة والـ APIs", description: "Calls public APIs and webhooks, runs Apify data actors", tools: ["http_request", "dispatch_webhook", "apify_search", "apify_actor_details", "apify_run", "apify_status", "apify_results", "apify_cancel"] },
  { id: "planning", name: "Planning & background work", nameAr: "التخطيط والشغل في الخلفية", description: "Plans big tasks, finds extra tools, runs long background work", tools: ["update_plan", "find_tools", "start_long_task", "start_background_task", "cancel_background_task"] },
  { id: "skill-library", name: "Skill library", nameAr: "مكتبة المهارات", description: "Searches and loads built-in skill playbooks for specialised work", tools: ["find_skills", "load_skill"] },
  { id: "vault", name: "Vault", nameAr: "الخزنة", description: "Reads your Vault labels and opens the secure login box (never passwords in chat)", tools: ["read_vault", "request_secure_login"] },
];

export function skillsOff(look: unknown): string[] {
  const off = (look as { skillsOff?: unknown } | null)?.skillsOff;
  return Array.isArray(off) ? off.filter((x): x is string => typeof x === "string" && BOT_SKILLS.some((s) => s.id === x)) : [];
}

export function disabledTools(look: unknown): Set<string> {
  const off = new Set(skillsOff(look));
  return new Set(BOT_SKILLS.filter((s) => off.has(s.id)).flatMap((s) => s.tools));
}
