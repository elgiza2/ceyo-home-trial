/** Immediate voice phone commands: bypass model/context/tools entirely.
 * Normalizes Arabic/English spoken commands to the English steps the
 * phone understands. Returns null for anything not clearly a phone command. */
const APPS: Record<string,string> = {
  "الواتس":"WhatsApp","واتساب":"WhatsApp","الواتساب":"WhatsApp","واتس":"WhatsApp","whatsapp":"WhatsApp",
  "الساعة":"Clock","الساعه":"Clock","clock":"Clock","الكاميرا":"Camera","camera":"Camera",
  "الصور":"Photos","المعرض":"Gallery","الاعدادات":"Settings","الإعدادات":"Settings","settings":"Settings",
  "تيليجرام":"Telegram","تليجرام":"Telegram","telegram":"Telegram","انستجرام":"Instagram","instagram":"Instagram",
  "فيسبوك":"Facebook","facebook":"Facebook","يوتيوب":"YouTube","youtube":"YouTube",
  "كروم":"Chrome","chrome":"Chrome","المتصفح":"Chrome","خرائط":"Maps","الخرائط":"Maps","maps":"Maps",
  "المكالمات":"Phone","الهاتف":"Phone","الرسايل":"Messages","الرسائل":"Messages","messages":"Messages",
  "الملاحظات":"Notes","notes":"Notes","المنبه":"Clock","المؤقت":"Clock",
  "انستا":"Instagram","الانستا":"Instagram","فيس":"Facebook","الفيس":"Facebook","واتس اب":"WhatsApp",
  "تيك توك":"TikTok","tiktok":"TikTok","سناب":"Snapchat","snapchat":"Snapchat","جيميل":"Gmail","gmail":"Gmail",
  "الايميل":"Gmail","البريد":"Gmail","سبوتيفاي":"Spotify","spotify":"Spotify","نتفليكس":"Netflix","netflix":"Netflix",
  "امازون":"Amazon","amazon":"Amazon","اوبر":"Uber","uber":"Uber","طلبات":"Talabat","talabat":"Talabat",
  "الملفات":"Files","files":"Files","الحاسبة":"Calculator","calculator":"Calculator","التقويم":"Calendar","calendar":"Calendar",
};
const clean=(s:string)=>s.trim().replace(/[.!؟?،,]+$/,"").replace(/\s+/g," ");
/** "Search/type" alone is a general request ("ابحث لي عن الطقس",
 *  "اكتب لي قصيدة", "search for the weather") — it only becomes a
 *  phone command with explicit phone/app/screen context, or as a
 *  later step of a phone chain ("افتح الواتس وبعدين ابحث عن أحمد").
 *  Without this gate those asks were hijacked to the phone runner
 *  and answered with a raw failure instead of the model + tools. */
const PHONE_CONTEXT=/(?:^|\s)(?:في|على|ف)\s+(?:الموبايل|تليفوني|تلفوني|الهاتف|فوني|الشاشة|الواتس|واتساب|الواتساب|تيليجرام|تليجرام|انستجرام|الانستا|فيسبوك|الفيس|يوتيوب|كروم|المتصفح|الصور|المعرض|الملفات|الرسايل|الرسائل|جهات الاتصال)(?:\s|$)|(?:^|\s)(?:on|in)\s+(?:my\s+|the\s+)?(?:phone|screen|whatsapp|telegram|instagram|facebook|youtube|chrome|browser|gallery|files|messages)(?:\s|$)/i;
function parseSingle(raw:string,inChain=false):{task:string;label:string}|null{
  let t=clean(raw||""); if(!t||t.length>160) return null;
  // Check context on the original words: the cleanup below strips a
  // trailing "في الموبايل", which is exactly the context we need.
  const phoneContext=inChain||PHONE_CONTEXT.test(t);
  const low=t.toLowerCase();
  // strip phone context + politeness
  t=t.replace(/^(يلا|طيب|تمام|ممكن|عايزك|عاوزك|لو سمحت|من فضلك|please|hey|ok|okay)[،,\s]+/i,"")
     .replace(/^(افتحلي|افتحيلي|شغلي|شغللي)\s+/i,"افتح ")
     .replace(/^(دوسلي|اضغطلي)\s+/i,"دوس ")
     .replace(/\s+(في|على|ف)\s+(تليفوني|تلفوني|الموبايل|الهاتف|فونى|فوني|my phone|the phone)$/i,"")
     .replace(/\s+on my phone$/i,"");
  const l=t.toLowerCase();
  let m:RegExpMatchArray|null;
  if(/^(ارجع|ارجعي|رجوع|اقفل|اقفلي|close|back|go back)$/i.test(t)) return{task:"back",label:"back"};
  if(/^(الرئيسية|الرئيسيه|الهوم|home|go home)$/i.test(t)) return{task:"home",label:"home"};
  if(/^(انزل|انزلي|نزل لتحت|سكرول|مرر|مرر لتحت|اسحب لتحت|scroll( down)?|swipe down)$/i.test(t)) return{task:"scroll down",label:"scroll"};
  if(/^(اطلع|اطلعي|طلع لفوق|مرر لفوق|اسحب لفوق|scroll up|swipe up)$/i.test(t)) return{task:"scroll up",label:"scroll"};
  if(/^(اقرا الشاشة|اقرأ الشاشة|ايه اللي على الشاشة|read( the)? screen|what('s| is) on( the)? screen)$/i.test(t)) return{task:"read screen",label:"screen"};
  // Semantic rows + screenshot: "افتح أول شات" / "دوس على أول محادثة"
  if(/^(خد|اخد|اعمل)?\s*(سكرين ?شوت|screenshot|take (a )?screenshot)$/i.test(t))
    return{task:"screenshot",label:"screenshot"};
  if(m=t.match(/^(?:افتح|افتحي|ادخل|روح|دوس|اضغط|انقر|open|tap|click|press)(?:\s+على)?\s+(?:ال)?(أول|اول|الأول|تاني|الثاني|تالت|الثالث|آخر|اخر|first|second|third|last)\s+(شات|محادثة|محادثه|رسالة|رساله|جهة|نتيجة|نتيجه|عنصر|chat|conversation|message|contact|result|item)$/i)){
    const ord:Record<string,string>={"أول":"first","اول":"first","الأول":"first","تاني":"second","الثاني":"second","تالت":"third","الثالث":"third","آخر":"last","اخر":"last"};
    const o=ord[m[1].toLowerCase()]||m[1].toLowerCase();
    return{task:`tap ${o} chat`,label:`${o} chat`};
  }
  if(m=t.match(/^(?:افتح|افتحي|شغل|شغّل|شغلي|روح|روحي|ادخل|ادخلي|open|launch|start|go to)\s+(?:على\s+|ل\s*|إلى\s+)?(.+)$/i)){
    let name=clean(m[1]).replace(/^(تطبيق|برنامج|app)\s+/i,"");
    const app=APPS[name.toLowerCase()]||APPS[name]||name;
    // Explicit open verb on a voice call = phone intent; unknown names go
    // to the phone too (it matches installed app labels / screen text),
    // instead of falling into the slow model loop that hangs.
    if(/موقع|website|\.com|\.si|http/i.test(name)) return null;
    if(APPS[name.toLowerCase()]||APPS[name]||name.split(" ").length<=3) return{task:`open ${app}`,label:app};
    return null;
  }
  if(m=t.match(/^(?:دوس|دوسي|اضغط|اضغطي|انقر|اختار|اختاري|tap|click|press|select)\s+(?:على\s+)?(.+)$/i)){
    const target=clean(m[1]).replace(/^(زرار|زر|button)\s+/i,"");
    if(target&&target.length<=40) return{task:`tap ${target}`,label:target};
  }
  if(m=t.match(/^(?:اكتب|اكتبي|اكتبلي|type|write)\s+(.+)$/i)){
    if(!phoneContext) return null; // writing request, not typing on the phone
    const text=clean(m[1]).replace(/\s+(?:في|على|ف)\s+(?:الموبايل|تليفوني|تلفوني|الهاتف|فوني|الشاشة)$/i,"").replace(/\s+(?:on|in)\s+(?:my\s+|the\s+)?(?:phone|screen)$/i,"");
    if(text) return{task:`type ${text}`,label:"type"};
    return null;
  }
  if(m=t.match(/^(?:ابحث|دور|دوري|search)(?:\s+(?:لي|ليا))?(?:\s+(?:عن|على|for))?\s+(.+)$/i)){
    if(!phoneContext) return null; // information search, not phone search
    const q=clean(m[1]).replace(/\s+(?:في|على|ف)\s+(?:الموبايل|تليفوني|تلفوني|الهاتف|فوني|الشاشة)$/i,"").replace(/\s+(?:on|in)\s+(?:my\s+|the\s+)?(?:phone|screen)$/i,"");
    if(q) return{task:`search ${q}`,label:"search"};
    return null;
  }
  // "كلم/اتصل بـX" sensitive -> still fast-path so voice approval asks at once
  if(m=t.match(/^(?:اتصل|كلم|call)\s+(?:ب\s*|على\s+)?(.+)$/i)){
    return{task:`call ${clean(m[1])}`,label:"call"};
  }
  return null;
}
/** Broad detection for the reply-always watchdog ONLY (never for
 *  execution): a bare "اكتب سلام" / "ابحث عن أحمد" might be a phone
 *  command, so the worker must not let it end in silence — but the
 *  strict parsePhoneCommand above decides whether it actually runs
 *  on the phone or goes to the model. */
export function looksLikePhoneCommand(raw:string):boolean{
  if(parsePhoneCommand(raw)) return true;
  return /^(?:اكتب|اكتبي|ابحث|دور|دوري|type|write|search)\s+\S/i.test(clean(raw||""));
}
export function shortPhoneReply(task:string,ok:boolean,language="ar"):string{
  const ar=!language.startsWith("en");
  if(!ok) return ar?"ما قدرتش أنفذها. جرّب تاني.":"Couldn't do that. Try again.";
  const m=task.match(/^open (.+)$/i);
  if(m) return ar?`فتحت ${m[1]==="WhatsApp"?"واتساب":m[1]}. إيه اللي بعده؟`:`Opened ${m[1]}. What next?`;
  if(task==="back") return ar?"رجعت. إيه اللي بعده؟":"Back. What next?";
  if(task==="home") return ar?"تمام. إيه اللي بعده؟":"Home. What next?";
  if(task==="screenshot") return ar?"خدت سكرين شوت. إيه اللي بعده؟":"Screenshot taken. What next?";
  if(task.startsWith("tap ")) return ar?"دوست. إيه اللي بعده؟":"Tapped. What next?";
  if(task.startsWith("type ")) return ar?"كتبت. إيه اللي بعده؟":"Typed. What next?";
  if(task.startsWith("scroll")) return ar?"تمام. إيه اللي بعده؟":"Done. What next?";
  return ar?"تمام. إيه اللي بعده؟":"Done. What next?";
}

/** Multi-step spoken commands stay on the instant path too: (NOTE: JS \b is ASCII-only and never matches after Arabic letters — that bug made «افتح الواتس ودوس على أول شات» fall into the slow model loop and end in silence.)
 * "افتح الواتس وبعدين دوس على المؤقت" -> "open WhatsApp then tap المؤقت"
 * (the phone runner already executes "then" chains step by step). */
export function parsePhoneCommand(raw: string): { task: string; label: string } | null {
  const parts = (raw || "").replace(/\s+و(?=(?:افتح|دوس|اضغط|اكتب|ارجع|انزل|اطلع|ابحث|دور|شغل|ادخل|روح|خد|اقرا|اتصل|كلم)(?:\s|$))/g, " وبعدين ").split(/\s*(?:وبعدين|وبعدها|وبعد كده|بعدين|ثم|then|،|,)\s*/i).map((x) => x.trim()).filter(Boolean);
  if (parts.length > 1 && parts.length <= 4) {
    // Later steps inherit phone context from the chain itself
    // ("افتح الواتس وبعدين ابحث عن أحمد" is a phone search).
    const parsed = parts.map((part, i) => parseSingle(part, i > 0));
    if (parsed.every(Boolean)) {
      return { task: parsed.map((x) => x!.task).join(" then "), label: parsed[0]!.label };
    }
    return null; // never half-execute a chain on the fast path
  }
  return parseSingle(raw);
}
