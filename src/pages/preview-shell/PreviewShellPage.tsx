import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
// Hamza (Dec 25, 2026): the full-preview file itself IS the app UI —
// not a reference to redraw. ceyo-full-preview.html is his file copied
// byte-for-byte (md5 ab195a83ec11785886c963c90d8c6bc2); it renders
// untouched in the iframe below. The only additions are (1) the bridge
// script appended after it, which opens its inner app directly (skipping
// its mock welcome/signup — real signup stays on AuthPage, untouched)
// and wires its screens to the real backend, and (2) this parent, which
// loads real bots/groups/threads/routines and performs real actions
// (send, create/edit/delete bot, group, primary, sign out) through the
// same agentApi/Supabase paths the previous UI used.
import { usePreviewHtml } from "@/pages/welcome/previewHtml";
import { agentApi } from "@/lib/agentsky/client";
import { registerBackInterceptor } from "@/hooks/useSmartBack";
import { supabase } from "@/integrations/supabase/client";
import { cachedOwner, readCache, writeCache } from "@/lib/offlineCache";
import { CEYO_BUILD_ID } from "@/lib/buildInfo";
export { CEYO_BUILD_ID };

/** Last full shell payload this session: route remounts (home -> settings
 *  -> subpage) reveal from it instantly instead of a fresh loading screen
 *  + full reload every navigation. Refreshed in the background. */
let shellDataCache: { ownerId: string; data: Record<string, unknown> } | null = null;
/** Live Composio catalogue for the Connect apps screen, cached for the
 *  session (2,259 rows must not refetch on every open). Accounts are
 *  always refetched fresh; only the catalogue list is cached. */
let intCatalogCache: Array<Record<string, any>> | null = null;

type ShellBot = {
  id: string; name: string; shape: string; color: string; primary?: boolean;
  time: string; preview: string; unread: number; state: string; group?: boolean;
  members?: string[]; description?: string; prompt?: string; agentColor?: string;
  persona?: string; instructions?: string; voice?: string; speed?: string; language?: string;
  voiceSettings?: { voice: string; language: string; speed: number; autoVoiceId?: string };
};

/** openReal may only navigate to these internal real pages. Anything
 *  else (external URL, protocol-relative, other route) is refused. */
export const ALLOWED_REAL_PATHS = ["/settings/plans", "/settings/gift-cards", "/settings/delete-account", "/auth"] as const;
export function isAllowedRealPath(path: unknown): path is string {
  if (typeof path !== "string" || !path.startsWith("/") || path.startsWith("//") || path.includes("\\") || path.split("/").includes("..")) return false;
  try {
    const u = new URL(path, "https://ceyo.invalid");
    return u.origin === "https://ceyo.invalid" && (ALLOWED_REAL_PATHS as readonly string[]).includes(u.pathname);
  } catch { return false; }
}
/** Insert the bridge before </body>. A function replacer is required:
 *  the bridge contains "$'" (auto-top-up amount), which String.replace
 *  would expand to the text after the match ("</html>"), corrupting the
 *  bridge script so it never runs — the raw mock preview then shows and
 *  no real handler (including back) is wired. */
export function injectPreviewBridge(html: string, bridge: string): string {
  return html.includes("</body>") ? html.replace("</body>", () => `${bridge}</body>`) : html + bridge;
}
/** Next run + interval for the preview's routine schedule labels. */
export function routineSchedule(when: string, now = new Date()): { intervalHours: number; nextRunAt: string } {
  const at = (h: number) => { const d = new Date(now); d.setHours(h, 0, 0, 0); if (d <= now) d.setDate(d.getDate() + 1); return d; };
  if (/every hour/i.test(when)) return { intervalHours: 1, nextRunAt: new Date(now.getTime() + 3600_000).toISOString() };
  if (/monday/i.test(when)) { const d = at(9); while (d.getDay() !== 1) d.setDate(d.getDate() + 1); return { intervalHours: 168, nextRunAt: d.toISOString() }; }
  if (/weekday/i.test(when)) { const d = at(9); while (d.getDay() === 0 || d.getDay() === 6) d.setDate(d.getDate() + 1); return { intervalHours: 24, nextRunAt: d.toISOString() }; }
  return { intervalHours: 24, nextRunAt: at(/6:00\s*PM/i.test(when) ? 18 : 9).toISOString() };
}

/** Preview hex -> real AgentColor family (nearest hue; exact signup hexes
 *  alone missed the preview palette: #9159fe, #00bca6, #ff9800, #1484ff). */
export function agentColorForPreviewHex(hex: string): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return "aurora";
  const n = parseInt(m[1], 16), r = n >> 16 & 255, g = n >> 8 & 255, b = n & 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  if (max - min < 24) return "mono";
  let h = max === r ? ((g - b) / (max - min)) % 6 : max === g ? (b - r) / (max - min) + 2 : (r - g) / (max - min) + 4;
  h = (h * 60 + 360) % 360;
  if (h < 15 || h >= 345) return "ember";
  if (h < 45) return "ember";
  if (h < 70) return "sun";
  if (h < 185) return "mint";
  if (h < 255) return "ocean";
  if (h < 320) return "aurora";
  return "rose";
}
/** Real thread messages for the preview chat. `ts` is the persisted
 *  message time (events carry `at`): dropping it made the preview invent
 *  dates (its thread() wrapper back-dates ts-less messages by days). */
export function shellMessagesFromEvents(events: Array<Record<string, unknown>>): Array<{ id: string; from: string; text: string; ts?: number }> {
  return events.flatMap((e) => {
    const ts = typeof e.at === "string" && Number.isFinite(Date.parse(e.at)) ? Date.parse(e.at) : undefined;
    if (e.type === "user.message") {
      const text = ((e.content as Array<{ text?: string }>) || []).map((c) => c.text || "").join("");
      return text ? [{ id: String(e.id), from: "user", text, ...(ts ? { ts } : {}) }] : [];
    }
    if (e.type === "agent.message") {
      const text = ((e.parts as Array<{ type?: string; text?: string }>) || [])
        .filter((x) => x.type === "text").map((x) => x.text || "").join("");
      return text ? [{ id: String(e.id), from: "bot", text, ...(ts ? { ts } : {}) }] : [];
    }
    return [];
  });
}
export const SHAPES = ["circle", "square", "spark", "flower", "heart", "puff", "drop", "pill", "triangle", "pebble", "star", "hex"];
export const BOT_COLORS = ["#000000", "#936439", "#ff263c", "#ff6700", "#ff9800", "#00c972", "#00bca6", "#1084fe", "#9159fe", "#ff309b", "#777777"];
export function colorLuminance(hex: unknown): number { const m = String(hex ?? "").trim().match(/^#([0-9a-f]{6})$/i); if (!m) return 1; const n = parseInt(m[1], 16); const f = (v: number) => { const x = v / 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); }; return 0.2126 * f(n >> 16) + 0.7152 * f((n >> 8) & 255) + 0.0722 * f(n & 255); }
export function normalizeBotShape(shape: unknown): string { return SHAPES.includes(String(shape)) ? String(shape) : "circle"; }
export function normalizeBotColor(color: unknown): string { const c = String(color ?? "").trim().toLowerCase(); return BOT_COLORS.includes(c) && colorLuminance(c) < 0.85 ? c : "#000000"; }
/** Hamza: a Bot/group name is at most 3 words, everywhere. Legacy longer
 *  names display as first 3 words + ellipsis (applied to the data sent
 *  into the shell, so home/chat/drawer/profile/menus all agree); creating
 *  or editing to more than 3 words is rejected in the bridge AND here in
 *  the parent, so a forged postMessage cannot save one either. The
 *  ellipsis itself is rejected on save: an edit seeded from a truncated
 *  legacy name must be shortened for real, never silently renamed to the
 *  truncated text. */
export const BOT_NAME_MAX_WORDS = 3;
export function botNameWords(name: unknown): string[] {
  return String(name ?? "").trim().split(/\s+/u).filter(Boolean);
}
export function isValidBotName(name: unknown): boolean {
  const words = botNameWords(name);
  return words.length >= 1 && words.length <= BOT_NAME_MAX_WORDS && !String(name ?? "").includes("…");
}
export function displayBotName(name: unknown): string {
  const words = botNameWords(name);
  const out = words.length > BOT_NAME_MAX_WORDS ? `${words.slice(0, BOT_NAME_MAX_WORDS).join(" ")}…` : words.join(" "); return out;
}
export const BOT_NAME_TOO_LONG = "Bot name must be 3 words or fewer";
export const GROUP_NAME_TOO_LONG = "Group name must be 3 words or fewer";
const relTime = (iso?: string) => {
  if (!iso) return "";
  const m = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 60000));
  if (m < 1) return "now";
  if (m < 60) return `${m}m`;
  if (m < 1440) return `${Math.floor(m / 60)}h`;
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });
};

export function stripMarkdown(t: string): string {
  return String(t || "").replace(/```[\s\S]*?```/g, " ").replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1").replace(/^[#>*\-+\s]+/gm, "")
    .replace(/[*_`~]{1,3}([^*_`~]+)[*_`~]{1,3}/g, "$1").replace(/\s+/g, " ").trim();
}
/** Bridge appended after Hamza's file (the file itself is not edited).
 *  It reaches into the file's own nested app frame, opens it directly,
 *  replaces its mock state with real data sent by the parent, and turns
 *  its mock mutations into postMessage actions the parent executes for
 *  real. Passkeys (real WebAuthn), phone link, auto-review rules,
 *  auto-top-up preference, computer reset/erase, devices and usage are
 *  wired to real backends; SMS/RCS, bot email and credit charging have
 *  no provider yet and say so instead of simulating. */
export function previewBridge(initialScreen: string, topInset = 0, bottomInset = 0, initialParams: Record<string, string> = {}, leftInset = 0, rightInset = 0): string {
  return `<script>(function(){
var CEYO_BUILD=${JSON.stringify(CEYO_BUILD_ID)};try{window.__CEYO_BUILD__=CEYO_BUILD;document.documentElement.setAttribute('data-ceyo-build',CEYO_BUILD)}catch(e){}
var INITIAL=${JSON.stringify(initialScreen)};var TOP_INSET=${Math.max(0,Math.round(topInset))};var BOTTOM_INSET=${Math.max(0,Math.round(bottomInset))};var LEFT_INSET=${Math.max(0,Math.round(leftInset))};var RIGHT_INSET=${Math.max(0,Math.round(rightInset))};var INITIAL_PARAMS=${JSON.stringify(initialParams)};
var app=null,ready=false,pending=null;
// ONE Settings page (Hamza Dec 27, still two): the old approved list
// (sheetAccount rows as SCREENS.settings). accountSettings is only its
// Account subpage — never a Settings entry. Deep links to any sub get
// home -> settings -> sub so Back lands on the one Settings, then home.
var SETTINGS_SUBS_TOP={appearance:1,language:1,usage:1,accountSettings:1,subscription:1,texting:1,permissions:1,timezone:1,devices:1,deviceDetail:1,importMemory:1,vault:1,passkeys:1,botComputer:1,feedback:1,legal:1,whatsNew:1,helpCenter:1,dataSharing:1,manageUsage:1,autoTopup:1,gift:1,earn:1,freeSub:1,plans:1,invite:1,connect:1,payout:1,notif:1};
function initialStackCode(screen,paramsCode){
  var mid=SETTINGS_SUBS_TOP[screen]?",{screen:'settings',params:{}}":"";
  return 'stack=[{screen:"home",params:{}}'+mid+',{screen:'+JSON.stringify(screen)+',params:'+paramsCode+'}];render()';
}
// The file seeds mock bots/chats and paints them before the bridge wires
// real data in: keep it invisible until wire() has replaced that state.
try{['signup','onboarding'].forEach(function(id){var el=document.getElementById(id);if(el)el.style.visibility='hidden'})}catch(e){}
function post(m){try{parent.postMessage(Object.assign({ceyoShell:true},m),/^https?:$/.test(location.protocol)?location.origin:'*')}catch(e){}}
function ev(code){try{return app.eval(code)}catch(e){return undefined}}
// --- navigation ownership (back/history) ---
// The file's nav() pushed a history entry on every nav (even replace)
// while its back() only popped the in-memory stack, so browser/Android
// back replayed stale entries and appeared dead, a deep-linked first
// screen had no entry at all (hardware back left the app), duplicate
// navs made back return to the same screen, and settings return was
// consumed by nested pages. The bridge now owns stack+history: file
// pushState({i}) is swallowed, each real nav pushes {ceyoDepth}, UI
// back traverses history, and popstate reconciles stack/overlays.
var navPush=null,navReplace=null,lastStack=[],forwardStack=[],lastOverlay='',lastSheet=null;
var ceyoGen=1,histIdx=0,guardIdx=0,backBusyUntil=0,collapsingHome=false;
function stackNow(){try{return ev('stack')||[]}catch(e){return[]}}
function snapshotStack(){return stackNow().map(function(x){return{screen:x.screen,params:Object.assign({},x.params||{})}})}
function sheetNow(){try{var sh=ev('sheetState');return sh?{name:sh.name||'',params:Object.assign({},sh.params||{})}:null}catch(e){return null}}
// Every overlay the file can show, topmost first (z-order): selection
// toolbar, dialog, emoji sheet, long-press sheet, menu, drawer, sheet.
// cx/emoji/sel were invisible here, so system back popped the screen
// under them (or left the app at the root).
function overlayNow(){try{
  if(app.document.querySelector('#selToolbar'))return'sel';
  if(app.document.querySelector('#dialogWrap'))return'dialog';
  if(app.document.querySelector('#emojiWrap'))return'emoji';
  if(app.document.querySelector('#msgMenuWrap'))return'cx';
  if(ev('menuState'))return'menu';
  if(app.document.querySelector('#drawerWrap'))return'drawer';
  var sh=ev('sheetState');
  if(sh){var el=app.document.querySelector('#sheetEl');if(el&&el.classList.contains('closing'))return'';return'sheet:'+(sh.name||'')}
}catch(e){}return''}
function closeOverlay(ov){
  if(ov==='dialog')ev('closeDialog()');
  else if(ov==='menu')ev('closeMenu()');
  else if(ov==='drawer')ev('closeDrawer()');
  else if(ov==='cx')ev('try{closeCxSheet19()}catch(e){try{closeMsgMenu()}catch(e2){}}');
  else if(ov==='emoji')ev('try{emojiBack18()}catch(e){try{closeEmoji18()}catch(e2){}}');
  else if(ov==='sel')ev('try{closeSelToolbar18()}catch(e){}try{getSelection().removeAllRanges()}catch(e){}');
  else if(ov&&ov.indexOf('sheet:')===0)ev('closeSheet()');
}
var lastSentNav='';
function postNav(){if(!app)return;lastStack=snapshotStack();lastOverlay=overlayNow();lastSheet=sheetNow();
  var screen=lastStack.length?lastStack[lastStack.length-1].screen:'home';
  var key=lastStack.length+'|'+lastOverlay+'|'+screen;
  if(key===lastSentNav)return;lastSentNav=key;
  post({action:'navState',depth:lastStack.length,overlay:lastOverlay,screen:screen})}
function entryState(idx){return{ceyoDepth:stackNow().length,ceyoGen:ceyoGen,ceyoIdx:idx}}
function pushDepth(){histIdx++;try{if(navPush)navPush(entryState(histIdx),'')}catch(e){}}
function replaceDepth(){try{if(navReplace)navReplace(entryState(histIdx),'')}catch(e){}}
// One guard entry below the app root: system/browser back from a sheet
// or menu at the root lands on the guard (popstate closes the overlay
// and re-pushes the root) instead of leaving the app. Back at the root
// with nothing open traverses past the guard and really leaves.
function installGuard(){try{if(navReplace)navReplace({ceyoGuard:true,ceyoGen:ceyoGen,ceyoIdx:histIdx},'')}catch(e){}guardIdx=histIdx;pushDepth();postNav()}
// Delete bot/group: collapse history back to the guard, then push a
// fresh home entry. The old replace-only reset left stale depth-2/3
// entries behind home, so back appeared dead until they ran out.
function resetHome(){forwardStack=[];ceyoGen++;ev('stack=[{screen:"home",params:{}}];sheetState=null;render()');
  var steps=histIdx-guardIdx;
  if(steps>0&&app){collapsingHome=true;try{app.history.go(-steps)}catch(e){collapsingHome=false;replaceDepth()}}
  else replaceDepth();
  postNav()}

function applyData(d){
  if(!app||!d)return;
  if(d.bots){var seenB={};d.bots=d.bots.filter(function(b){if(!b||seenB[b.id])return false;seenB[b.id]=1;return true});d.bots.forEach(function(b){if(b.shape==='cloud'||b.shape==='snow'||!b.shape)b.shape='circle';if(!b.color||/^#(?:fff|ffffff|f5f5f7|fcfcfc|fafafa|eeeeee|e9e9e7)$/i.test(b.color))b.color='#000000'})}
  // Local work (drafts/threads/pins/prefs in ceyoPreviewV20) is owner-bound:
  // a different account on this device must never inherit it. Legacy state
  // has no owner stamp (the old bridge wiped storage every mount, so none
  // of it is real persisted work) and is reset once, then stamped.
  if(d.ownerId){try{var owner=ev('S.__ceyoOwner||""');if(owner!==d.ownerId)ev('S.drafts={};S.threads={};S.quotes={};S.attachments={};S.pinned={};S.hidden={};S.muted={};S.reactions={};S.msgPins={};S.sections=[];S.libStar={};S.approvals=[];S.approvalsError=false');ev('S.__ceyoOwner='+JSON.stringify(d.ownerId))}catch(e){}}
  app.__ceyoLoadError=!!d.loadError;if(d.partial){ev('S.bots='+JSON.stringify(d.bots||[]));if(d.prefs){var pp=d.prefs;['pinned','hidden','profileNotif'].forEach(function(k){if(pp[k]!==undefined)ev('S.'+k+'='+JSON.stringify(pp[k]))});if(pp.unread)ev('S.bots.forEach(function(b){if('+JSON.stringify(pp.unread)+'[b.id])b.unread=Math.max(b.unread||0,1)})')}app.__realEmail=d.email||'';app.__realName=d.displayName||d.email||'';
    try{app.document.querySelectorAll('.hw').forEach(function(el){if(el.textContent.trim()==='HW'&&d.initials)el.textContent=d.initials})}catch(e){}
    if(!app.__ceyoInitialApplied){app.__ceyoInitialApplied=true;var is2=(INITIAL==='pages'||INITIAL==='welcome'||INITIAL==='checkout'||INITIAL.indexOf('auth')===0)?'home':INITIAL;if(is2&&is2!=='home'){var pid2=INITIAL_PARAMS.id||(S0primary());ev(initialStackCode(is2,'Object.assign({},'+JSON.stringify(INITIAL_PARAMS)+',{id:'+JSON.stringify(pid2)+'})'));pushDepth();if(SETTINGS_SUBS_TOP[is2])pushDepth()}}
    ev('save();render()');fixReal();postNav();try{var __su2=document.getElementById('signup');if(__su2)__su2.style.visibility='visible'}catch(e){}post({action:'dataApplied'});return}
  ev('S.bots='+JSON.stringify(d.bots||[]));ev('S.sections=[];S.bots.forEach(function(b){delete b.sectionId})');
  ev('S.routines='+JSON.stringify(d.routines||[]));
  ev('S.connected='+JSON.stringify(d.connected||{}));
  ev('S.library='+JSON.stringify(d.library||{}));
  ev('S.approval=null;S.approvals='+JSON.stringify(d.approvals||[])+';S.approvalsError='+JSON.stringify(!!d.approvalsError)+';S.giftCards='+JSON.stringify(d.giftCards||[])+';S.earn='+JSON.stringify(d.earn||{earned:0,signups:0,paid:0})+';S.usage='+JSON.stringify(d.usage||{plan:'free',pct:0,voiceMinutes:0})+';S.plan='+JSON.stringify((d.usage&&d.usage.plan)||'free')+';S.subPlan='+JSON.stringify(d.usage&&d.usage.plan?d.usage.plan.charAt(0).toUpperCase()+d.usage.plan.slice(1):'Free')+';S.phoneLinked='+JSON.stringify(!!(d.texting&&d.texting.linked))+';S.botEmail=""');
  // Unconditional: when a parent read fails the field is absent, and the
  // preview's seeded value (mock passkeys, phone, rules, reset date)
  // must not survive as if it were the user's.
  ev('S.passkeys='+JSON.stringify(d.passkeys||[]));
  ev('S.texting='+JSON.stringify(d.texting||{linked:false,phone:'',email:''}));
  ev('S.autoReview='+JSON.stringify(d.autoReview||'on'));
  ev('S.permRules='+JSON.stringify(d.permRules||{alwaysAsk:[],allow:[]}));
  ev('S.autoTopup='+JSON.stringify(!!d.autoTopup)+';S.autoTopupAmt='+JSON.stringify(d.autoTopupAmt||'$10'));
  ev('S.computerResetAt='+JSON.stringify(d.computerResetAt||''));
  ev('S.dataSharing='+JSON.stringify(d.dataSharing===undefined?null:d.dataSharing)+';S.usageAlerts='+JSON.stringify(d.usageAlerts===undefined?null:d.usageAlerts)+';S.settingsError='+JSON.stringify(!!d.settingsError)+';S.notif='+JSON.stringify(!!d.notif)+';S.payoutDest='+JSON.stringify(d.payoutDest||'')+';S.payoutMethod='+JSON.stringify(d.payoutMethod||'')+';S.autoTopupAmount='+JSON.stringify(parseInt(String(d.autoTopupAmt||'$10').replace(/[^0-9]/g,''),10)||10)+';S.autoTopupBelow='+JSON.stringify(d.autoTopupBelow==null?5:d.autoTopupBelow)+';S.authEmail='+JSON.stringify(d.email||'')+';S.invitesLeft=0;S.permissionRules='+JSON.stringify([].concat(((d.permRules&&d.permRules.never)||[]).map(function(t){return{text:t,kind:'never'}}),((d.permRules&&d.permRules.alwaysAsk)||[]).map(function(t){return{text:t,kind:'alwaysAsk'}}),((d.permRules&&d.permRules.allow)||[]).map(function(t){return{text:t,kind:'allow'}})))+';S.appSetup={};S.cardsOn={};S.choice=null;S.approval=null');
  if(d.coreSkills)ev('S.skillsByBot='+JSON.stringify(d.coreSkills));
  if(d.toolPerm)ev('S.toolPerm='+JSON.stringify(d.toolPerm));
  if(d.appAccounts)ev('S.appAccounts='+JSON.stringify(d.appAccounts));
  if(d.lang)ev('S.lang='+JSON.stringify(d.lang)+';try{applyLang()}catch(e){}');
  if(d.tz)ev('S.tz='+JSON.stringify(d.tz));
  app.__memoryIds=d.memoryIds||[];
  // Server-persisted device prefs (pins/hidden/muted/reactions/sections/
  // theme/notif-per-bot/...): restore over local state, re-apply bot
  // section/unread marks the server bot list does not carry.
  if(d.prefs){try{var pf=d.prefs;['pinned','hidden','muted','reactions','msgPins','libStar','profileNotif','cardsOn','usageDismissed','theme','chatBg','accent','haptics'].forEach(function(k){if(pf[k]!==undefined)ev('S.'+k+'='+JSON.stringify(pf[k]))});
    // Theme flip after Pricing (Hamza Dec 27): the shell read
    // S.theme (account prefs) while the real plans page read
    // localStorage megsy_theme; when they disagreed, entering
    // Pricing painted one theme and leaving restored the other.
    // One source: account prefs win and localStorage is synced to
    // them; with no saved pref, a valid local choice is adopted.
    try{var __th=pf.theme;if(__th==='dark'||__th==='light'||__th==='system'){localStorage.setItem('megsy_theme',__th)}else{var __lt=localStorage.getItem('megsy_theme');if(__lt==='dark'||__lt==='light'||__lt==='system')ev('S.theme='+JSON.stringify(__lt))}ev('applyTheme&&applyTheme()')}catch(e){}
    if(pf.unread)ev('S.bots.forEach(function(b){if('+JSON.stringify(pf.unread)+'[b.id])b.unread=Math.max(b.unread||0,1)})');
  }catch(e){}}
  // Usage card reads S.usagePct (seeded 75), not S.usage: feed it the real
  // pct. Referral code is the real one or empty — never the generated
  // CEYO-XXXXXX the file invents. connectCount mirrors real connections.
  ev('S.usagePct='+JSON.stringify(Math.min(100,Math.max(0,Math.round((d.usage&&d.usage.pct)||0)))));
  app.__realRefCode=(d.earn&&d.earn.code)||'';ev('S.refCode='+JSON.stringify(app.__realRefCode||null));
  ev('S.connectCount='+Object.keys(d.connected||{}).filter(function(k){return d.connected[k]}).length);
  app.__realUsage=d.usage||{plan:'free',pct:0};app.__usageUnavailable=!!d.usageUnavailable;app.__toolPermUnavailable=!!d.toolPermUnavailable;ev('S.vaultItems='+JSON.stringify(d.vaultItems||[]));ev('S.devices='+JSON.stringify(d.devices||[]));ev('S.memories='+JSON.stringify(d.memories||[]));ev('S.customSkills='+JSON.stringify(d.customSkills||{}));if(d.threads)ev('S.threads='+JSON.stringify(d.threads));
  app.__realEmail=d.email||'';app.__realName=d.displayName||d.email||'';
  try{
    var doc=app.document;
    var fixId=function(){
      doc.querySelectorAll('.hw').forEach(function(el){if(el.textContent.trim()==='HW'&&d.initials)el.textContent=d.initials});
      // The file hard-codes a demo identity (Hamza Work / hamza@example.com),
      // a fake invite cap, a fake referral route and fake tool counts:
      // rewrite those exact strings to the real account / honest copy.
      var walker=doc.createTreeWalker(doc.body,4);var node;
      while(node=walker.nextNode()){var t=node.nodeValue;if(!t)continue;var n=t
        .replace(/Hamza Work/g,app.__realName||'Your account')
        .replace(/hamza@example\\.com/g,app.__realEmail||'your email')
        .replace(/\\d+ invites left this month/g,'Earn 50% + a free Plus month')
        .replace(/ceyo\\.si\\/r\\/[A-Z0-9-]+/g,app.__realRefCode?(location.origin+'/auth?mode=signup&ref='+app.__realRefCode):'your referral link')
        .replace(/Usage — Free plan/g,app.__usageUnavailable?'Usage — plan unavailable':'Usage — '+(ev('S.subPlan')||'Free')+' plan')
        .replace(/Preview only[^.]*\\.?/g,'').replace(/Preview simulation[^.]*\\.?/g,'').replace(/Preview: /g,'').replace(/Preview choice[^.]*\\.?/g,'')
        .replace(/Hide preview cards/g,'Hide cards').replace(/Show preview cards/g,'Show cards').replace(/Writes \\d+/g,'Writes').replace(/Show \\d+ tools/g,'Show tools').replace(/Hide \\d+ tools/g,'Hide tools')
        .replace("Tool names aren't listed in this preview.",'Tool access follows your approval rules below.');
        if(n!==t)node.nodeValue=n}
      doc.querySelectorAll('.row .grow,.row span').forEach(function(el){if(el.children.length===0&&el.textContent.trim()==='default')el.textContent='Connected account'});
    };
    fixId();if(!app.__ceyoIdObserver){app.__ceyoIdObserver=new MutationObserver(fixId);app.__ceyoIdObserver.observe(doc.body,{childList:true,subtree:true,characterData:true})}
  }catch(e){}
  if(!app.__ceyoInitialApplied){app.__ceyoInitialApplied=true;var initScreen=(INITIAL==='pages'||INITIAL==='welcome'||INITIAL==='checkout'||INITIAL.indexOf('auth')===0)?'home':INITIAL;if(initScreen&&initScreen!=='home'){var pid=INITIAL_PARAMS.id||(S0primary());ev(initialStackCode(initScreen,'Object.assign({},'+JSON.stringify(INITIAL_PARAMS)+',{id:'+JSON.stringify(pid)+'})'));pushDepth();if(SETTINGS_SUBS_TOP[initScreen])pushDepth()}}
ev('save();render()');fixReal();postNav();try{var __su=document.getElementById('signup');if(__su)__su.style.visibility='visible'}catch(e){}post({action:'dataApplied'});
}
function S0primary(){try{var bs=ev('S.bots')||[];var pr=bs.filter(function(b){return b.primary})[0]||bs[0];return pr?pr.id:undefined}catch(e){return undefined}}
// DOM repairs the file's own late patches need: its v25 pass tags every
// button whose onclick contains back() as a 38px circle labelled Back —
// including Allow once / Always allow / Deny (setApproval(...);back()),
// collapsing them to clipped 38x38 circles. Untag text buttons, give
// them their real label, and un-disable validation buttons so a tap on
// an empty form gets an honest toast instead of silence.
function fixDom(){try{if(!app||!app.document)return;var doc=app.document;
  // Hamza Dec 27: New section removed from the bot menu entirely (existing section data untouched).
  try{doc.querySelectorAll('.homeSecDivider,.homeSecName,.drawerSecName').forEach(function(el){el.remove()})}catch(e){}
  try{doc.querySelectorAll('.menuPop .mItem').forEach(function(el){if((el.textContent||'').trim()==='New section')el.remove()})}catch(e){}
  doc.querySelectorAll('button.v25back').forEach(function(b){
    var label=(b.textContent||'').trim();
    if(label.length>2&&!b.closest('.pageHead,.pageHeadLeft,.sheetHead,.chatHead,.topbar,.compHead')){
      b.classList.remove('v25back');b.setAttribute('aria-label',label)}});
  doc.querySelectorAll('.approveBtns button,#fbSend,.fbSend').forEach(function(b){
    b.classList.remove('v25back');var label=(b.textContent||'').trim();
    if(label)b.setAttribute('aria-label',label)});
  // Every validation-gated button (create bot/skill/group, feedback,
  // import, auth continue, group-picker Done): a disabled button fires
  // no click, so the tap was silent. Un-disable; each handler already
  // toasts what is missing. In-flight buttons (Connecting…) and done
  // Connected buttons are NOT in this list and stay disabled.
  ['createGroupBtn','fbSend','importBtn','csSave','authContinue26'].forEach(function(id){
    var b=doc.getElementById(id);if(!b)return;
    if(b.disabled){b.disabled=false;b.setAttribute('aria-disabled','true')}
    else b.removeAttribute('aria-disabled')});
  doc.querySelectorAll('button.createBtn[disabled],button.ngDone[disabled]').forEach(function(b){
    b.disabled=false;b.setAttribute('aria-disabled','true')});
  // Programmatic/autofill name entry sets .value without firing the
  // design file's oninput, so Create stayed disabled-looking until a
  // retype. Sync button + createState from the field's real value.
  try{var __ni=doc.querySelector('#botName');var __cb2=doc.querySelector('.createBtn');
    if(__ni&&__cb2&&!__cb2.dataset.ceyoBusy){var __ready=String(__ni.value||'').trim().length>=1;
      if(__ready){__cb2.disabled=false;__cb2.removeAttribute('aria-disabled');__cb2.classList.add('ready');
        if(ev('createState.name')!==__ni.value)ev('createState.name='+JSON.stringify(__ni.value))}}}catch(e){}
  doc.querySelectorAll('button.blackBtn[disabled]').forEach(function(b){
    if(/Request payout/.test(b.textContent||'')){b.disabled=false;b.setAttribute('aria-disabled','true')}});
  try{var __pct=ev('S.usagePct')||0;if(__pct<80||app.__usageUnavailable)doc.querySelectorAll('.usagePinned').forEach(function(el){el.style.display='none'})}catch(e){}
  try{if(!doc.getElementById('ceyo-touch44')){var __st=doc.createElement('style');__st.id='ceyo-touch44';__st.textContent='button:not(.toggle),[role=button]:not(.toggle){min-height:44px}.sendBtn,.micSend,.intBtn,.connectBtn,.seg button,.editPill,.quoteChip button,.mentionChip,.colorBtn,.paywall-tabs button,.textBtn{min-height:44px;min-width:44px}.msg :is(h1,h2,h3,pre,code,table){font-size:14px;max-width:100%;overflow-x:auto}.msg{overflow-wrap:anywhere}';doc.head.appendChild(__st)}}catch(e){}
  // Our live animated Bots only: a static <img> avatar in a Bot context
  // is replaced by the Bot's own animated blob (matched by the row's
  // displayed name), or hidden when no Bot/blob renderer is available.
  // User/app imagery outside Bot contexts is untouched.
  try{doc.querySelectorAll('.botRow img,.drawerRow img,.searchRow img,.chatHead img,.profileTop img,.groupStack img,.botPill img').forEach(function(img){
    var bots=ev('S.bots')||[];
    var row=img.closest('.botRow,.drawerRow,.searchRow,.chatHead,.profileTop,.botPill');
    var nameEl=row?row.querySelector('.name,.botName,.profileName'):null;
    var nm=nameEl?nameEl.textContent.trim():'';
    var b=bots.filter(function(x){return x.name===nm})[0]||bots.filter(function(x){return x.primary})[0]||bots[0];
    if(b&&typeof app.blob==='function'){var wrap=doc.createElement('span');wrap.className='ceyoLiveBot';wrap.innerHTML=app.blob(b.shape||'circle',b.color||'#15100e',34);img.replaceWith(wrap)}
    else img.style.display='none';
  })}catch(e){}
  // Touch targets the declutter sheet misses: switch hit area (visual
  // track stays small, ::before expands it to >=44px tall), icon-only
  // and small pill buttons get 44px in both dimensions.
  try{if(!doc.getElementById('ceyo-touch44-switches')){var __sw=doc.createElement('style');__sw.id='ceyo-touch44-switches';
    __sw.textContent='.toggle{position:relative!important;overflow:visible!important;width:49.5px!important;height:30px!important;min-width:49.5px!important;min-height:30px!important;max-height:30px!important;flex:none!important;padding:0!important}'
    +'.toggle::before{content:"";position:absolute;inset:-7px -2px}'
  +'.toggle::after{content:""!important;position:absolute!important;width:25px!important;height:25px!important;top:2.5px!important;left:3px!important;border-radius:50%!important;transition:left .2s,background .2s!important}'
  +'.toggle.on::after{left:21px!important;width:25px!important;height:25px!important;top:2.5px!important}'
    +'.toggle::after{content:""!important;position:absolute!important;width:25px!important;height:25px!important;top:2.5px!important;left:3px!important;border-radius:50%!important;transition:left .2s,background .2s!important}'
    +'.toggle.on::after{left:21px!important;width:25px!important;height:25px!important;top:2.5px!important}'
    +'.allowBtn,.compRetry,.ngDone,.paywall-yearly,.tool,.shapeBtn,.darkCircle{min-height:44px;min-width:44px}'
    +'button[aria-label]:empty:not(.toggle){min-width:44px;min-height:44px}';
    doc.head.appendChild(__sw)}}catch(e){}

  try{ // audit: markdown previews, aria labels, duplicate/misleading rows
    doc.querySelectorAll('.botRow .sub,.searchRow .sub,.searchRow .preview').forEach(function(el){
      var t=el.textContent||'';var n=t.replace(/<[^>]{1,80}>/g,' ').replace(/&(?:amp|lt|gt|quot|#39);/g,' ').replace(/[#>*~]/g,'').replace(/\*\*/g,'').replace(/\s+/g,' ').trim();
      if(n!==t.trim())el.textContent=n; el.setAttribute('dir','auto')});
    doc.querySelectorAll('.msg,.bubble').forEach(function(el){el.setAttribute('dir','auto')});doc.querySelectorAll('.toggle').forEach(function(t){t.setAttribute('role','switch');t.setAttribute('aria-checked',String(t.classList.contains('on')))});
    var labels={'+':'New','…':'More','...':'More','★':'Subscriptions'};
    doc.querySelectorAll('button').forEach(function(b){var t=(b.textContent||'').trim();
      if(!b.getAttribute('aria-label')&&labels[t])b.setAttribute('aria-label',labels[t]);
      if(t==='Balance')b.querySelector('.grow')&&(b.querySelector('.grow').childNodes[0].textContent='Usage');
    });
    doc.querySelectorAll('.row').forEach(function(row){var g=row.querySelector('.grow');var lab=g?((g.childNodes[0]&&g.childNodes[0].textContent)||'').trim():'';
      if(lab==='Today'&&row.closest('.library,.libList'))g.childNodes[0].textContent='Recent';
    });
    doc.querySelectorAll('.secLabel').forEach(function(el){if(el.textContent.trim()==='Today')el.textContent='Recent'});
    // yearly toggle must match S.period
    try{var yr=ev('S.period')==='yearly';doc.querySelectorAll('.paywall-yearly .toggle,.yearlyToggle,.toggle.yearly').forEach(function(t){t.classList.toggle('on',yr);t.setAttribute('aria-checked',String(yr))})}catch(e){}
    // add-rule: honest placeholder, disabled until typed (dialog-local)
    doc.querySelectorAll('input[placeholder="Send email"]').forEach(function(inp){inp.placeholder='e.g. Send email';var btn=inp.closest('.dialog,.sheet')&&inp.closest('.dialog,.sheet').querySelector('.cont,.blackBtn');if(btn&&!inp.value){btn.disabled=true;inp.addEventListener('input',function(){btn.disabled=!inp.value.trim()})}});
  }catch(e){}
  if(app.__toolPermUnavailable)doc.querySelectorAll('.val').forEach(function(el){
    if(el.textContent.trim()==='Always allow')el.textContent='—'});
}catch(e){}}
function fixReal(){try{
  if(!app.document.getElementById('ceyo-s4-css')){var __s4=app.document.createElement('style');__s4.id='ceyo-s4-css';__s4.textContent=''
  +'.chatHead,.botPill{position:relative;z-index:5}'
  +'.chatScroll,.msgs{padding-top:76px!important;scroll-padding-top:76px}'
  +'.createAv,.nameField input,.createPersona textarea,.shapeGrid,.colorGrid{color:var(--text)!important;visibility:visible!important;opacity:1!important}'
  +'.nameField input::placeholder,.createPersona textarea::placeholder{color:var(--gray)!important;opacity:1}'
  +'.menuPop{max-height:min(70dvh,520px)!important;overflow-y:auto!important;overscroll-behavior:contain!important}'
  +'.menuPop .mItem{min-height:44px!important;display:flex!important;align-items:center!important}'
  +'.cxIntChip{flex:none!important;white-space:nowrap!important;overflow:visible!important}'
  +'.cxIntChips{display:flex!important;gap:8px!important;overflow-x:auto!important;padding:4px 14px 10px!important;scrollbar-width:none}'
  +'.cxIntCard{background:var(--card,var(--sheet))!important;border-radius:18px!important;margin:0 14px 14px!important;overflow:hidden!important}'
  +'.cxIntRow{border-bottom:1px solid var(--line)!important;color:var(--text)!important;background:transparent!important}'
  +'.cxIntName{display:block!important;font-weight:600!important;color:var(--text)!important}'
  +'.cxIntDesc{display:block!important;color:var(--gray)!important;font-size:13px!important}'
  +'.cxIntSec{padding:14px 16px 6px!important;font-weight:700!important;color:var(--text)!important}'
  +'.cxIntSearch{display:flex!important;align-items:center!important;gap:8px!important;margin:8px 14px!important;padding:0 14px!important;height:44px!important;border-radius:999px!important;background:var(--chip)!important;color:var(--text)!important}'
  +'.cxIntSearch svg{width:16px!important;height:16px!important;flex:none!important}'
  +'.cxIntSearch input{flex:1!important;min-width:0!important;background:transparent!important;border:0!important;color:var(--text)!important;font-size:16px!important}'
  +'.sheet,.groupSheet{left:0!important;right:0!important;margin-left:auto!important;margin-right:auto!important;max-width:430px!important;transform:none!important}'
  +'html[dir=rtl] .pageHead button.circle svg,html[dir=rtl] .cxIntCircle svg{transform:scaleX(-1)}'
  +'html[dir=rtl] .row .chev,html[dir=rtl] .rowNav svg:last-child{transform:scaleX(-1)}'
  +'html[dir=rtl] .toggle::after{left:auto!important;right:3px!important}'
  +'html[dir=rtl] .toggle.on::after{right:21px!important}'
  ;app.document.head.appendChild(__s4)}
  try{var __cur=ev('cur()');if(__cur&&__cur.screen==='search'){var __q=(app.document.querySelector('.searchPill input,.searchInput,input[type=search]')||{}).value||'';var __host=app.document.querySelector('.screen');var __old=app.document.getElementById('ceyoSearchFiles');if(__old)__old.remove();if(__q.trim()&&__host){var __lib=ev('S.library')||{};var __bots=ev('S.bots')||[];var __rows=[];Object.keys(__lib).forEach(function(bid){(__lib[bid]||[]).forEach(function(f){if(String(f[0]).toLowerCase().indexOf(__q.trim().toLowerCase())>=0)__rows.push({bid:bid,name:f[0],when:f[1]})})});if(__rows.length){var __d=app.document.createElement('div');__d.id='ceyoSearchFiles';__d.innerHTML='<div class="secLabel">Files</div><div class="card">'+__rows.slice(0,20).map(function(r){var b=__bots.filter(function(x){return x.id===r.bid})[0];return '<button class="row" data-bid="'+r.bid+'"><span class="grow">'+String(r.name).replace(/[<>&]/g,'')+'<span class="sub">'+String((b&&b.name)||'Bot')+' · '+String(r.when||'')+'</span></span></button>'}).join('')+'</div>';__host.appendChild(__d);__d.querySelectorAll('[data-bid]').forEach(function(el){el.onclick=function(){app.openBot(el.getAttribute('data-bid'))}})}}}}catch(e){}
  var __le=app.document.getElementById('ceyoLoadErr');
  if(app.__ceyoLoadError){if(!__le){__le=app.document.createElement('div');__le.id='ceyoLoadErr';__le.setAttribute('role','alert');__le.style.cssText='position:fixed;left:12px;right:12px;bottom:calc(84px + env(safe-area-inset-bottom,0px));z-index:9999;background:#1c1c1e;color:#fff;border-radius:14px;padding:12px 14px;display:flex;gap:10px;align-items:center;font-size:14px;box-shadow:0 8px 30px rgba(0,0,0,.35)';__le.innerHTML='<span style="flex:1">Some data could not load.</span><button type="button" style="background:#fff;color:#000;border:0;border-radius:999px;padding:8px 14px;font-weight:600">Retry</button>';__le.querySelector('button').onclick=function(){__le.remove();post({action:'refresh'})};app.document.body.appendChild(__le)}}else if(__le)__le.remove();
}catch(e){}try{if(!app)return;fixDom();app.document.querySelectorAll('.cTitle,.cSub,.subText,.usagePinned span,.card span,.caption,.v26Note').forEach(function(el){if(el.children.length)return;var t=el.textContent;var n=t.replace(/of this week/g,'of today').replace(/Weekly usage/g,"Today's usage").replace(/الأسبوع ده/g,'النهاردة')
  .replace('Preview: feedback is simulated here and never leaves this page.','Feedback is saved to your account.')
  .replace('Passkeys stay on your device — Ceyo never sees your biometric data.','Passkeys confirm sensitive actions on this device; they do not sign you in yet.')
  .replace('Preview only — no payment method is charged here.','Preference only — no payment method is charged.')
  .replace(/Preview only — nothing is sent here\\./g,'')
  .replace('Chat with your main Bot in Messages. It replies in the same thread and asks before anything sensitive.','Save your number so your Bots can call you. Texting by SMS/RCS is not available yet.')
  .replace(/Each Bot works on its own cloud computer/g,'Status is checked live from the Computer screen')
  .replace(/will be added when your balance falls below/g,'is your saved preference for when credits launch — nothing is charged yet; it would apply below')
  .replace(/^Verified$/,'Email on file');
  if(n!==t)el.textContent=n});
  app.document.querySelectorAll('.val').forEach(function(el){if(el.textContent.trim()==='Ready'&&/Status/.test(el.parentElement?el.parentElement.textContent:''))el.textContent='—'});
}catch(e){}}
function applyThread(t){
  if(!app||!t)return;
  // Keep optimistic user bubbles the server list does not contain yet
  // (send in flight / just saved): replacing the thread wholesale made
  // sent messages vanish until a later refresh. Deduped by text once the
  // persisted copy arrives under its real id.
  var incoming=t.messages||[];var local=[];
  try{local=(ev('S.threads['+JSON.stringify(t.botId)+']')||[]).filter(function(m){return m&&m.from==='user'&&/^m\d+$/.test(String(m.id))&&!incoming.some(function(x){return x.from==='user'&&x.text===m.text})})}catch(e){}
  ev('S.threads['+JSON.stringify(t.botId)+']='+JSON.stringify(incoming.concat(local)));
  ev('save();if(cur().screen==="chat"&&cur().params.id==='+JSON.stringify(t.botId)+'){render();scrollChat()}');fixReal();
}
function wire(){
  if(!app||app.__ceyoWired)return;
  // Wait until the inner app document has finished parsing: S exists from
  // its first script block, but later blocks re-assign sendMsg (canned
  // botReply/reply26 answers), createGroup, nav, scrComputer (fake live
  // desktop) etc. Wiring early let those overwrites win.
  try{ if(!app.document||app.document.readyState==='loading')return; }catch(e){return}
  try{ if(typeof app.eval('S')!=='object')return; }catch(e){return}
  app.__ceyoWired=true;
  // NEVER clear() localStorage here: the nested srcDoc frame shares the
  // app origin's storage, so clearing wiped the Supabase session token
  // (signed out on every reload), megsy_seen_welcome_v3 (welcome/onboarding
  // loop) and ceyoPreviewV20 itself (drafts/work lost). Reset only the
  // server-owned/mock fields below; local work and device prefs in S
  // (drafts, threads, pins, theme, lang) persist, owner-checked in applyData.
  ev('S.threads={};S.bots=[];S.routines=[];S.earn={earned:0,signups:0,paid:0};S.plan="free";S.subPlan="Free";S.usage={plan:"free",pct:0};S.devices=[];S.vaultItems=[];S.passkeys=[];S.phoneLinked=false;S.botEmail="";S.connected={};S.library={};S.memories=[];S.customSkills={};S.giftCards=[];S.connectCount=0;S.secretSaved=false;S.choice=null;S.appAccounts={};S.authEmail="";S.invitesLeft=0;S.usagePct=0;S.refCode=null;S.toolPerm={};S.androidPerms={};S.appSetup={};S.extraAccounts=[];S.importedMemory=0;S.importDraft="";S.payoutDest="";S.payoutMethod="";S.period="monthly";S.dataSharing=null;S.permissionRules=null;S.skillsByBot={};S.signupApps=[];S.signupConnected=[];S.signupAnnounced=false;S.voiceActive=null;S.texting={linked:false,phone:"",email:""};S.autoReview="on";S.permRules={alwaysAsk:[],allow:[]};S.autoTopup=false;S.computerResetAt="";render()');
  // Reveal is owned by the parent and waits for real data (dataApplied).
  // thread(): the file's version seeds a fake greeting/conversation for
  // any bot without a loaded thread and its wrapper invents timestamps
  // for ts-less messages (last=today, then yesterday, then days ago).
  // Real threads only: empty until the parent posts the persisted one.
  ev('thread=function(id){if(!S.threads[id])S.threads[id]=[];return S.threads[id]}');
  // Our Bots only in the picker: cloud/snow removed from SHAPES itself
  // (create + avatar sheet), near-white colors removed by luminance.
  ev('try{for(var i=SHAPES.length-1;i>=0;i--){if(SHAPES[i].id==="cloud"||SHAPES[i].id==="snow")SHAPES.splice(i,1)}for(var j=COLORS.length-1;j>=0;j--){var h=String(COLORS[j]);var m=h.match(/^#([0-9a-f]{6})$/i);if(!m){COLORS.splice(j,1);continue}var n=parseInt(m[1],16);var lum=(0.2126*(n>>16)+0.7152*((n>>8)&255)+0.0722*(n&255))/255;if(lum>0.85)COLORS.splice(j,1)}if(createState&&(createState.shape==="cloud"||createState.shape==="snow"))createState.shape="circle"}catch(e){}');
  // Canned-answer generators and other mock mutations: unreachable even
  // if some control still calls them directly.
  ev('try{botReply=function(){return{text:"",rtl:false}}}catch(e){}try{reply26=function(){return{text:"",rtl:false}}}catch(e){}');
  app.buildTemplateInChat=function(){ev('toast("Sharing a Bot template is not available yet")')};
  app.refCode=function(){return app.__realRefCode||''};
  app.refLink=function(){return app.__realRefCode?location.origin+'/auth?mode=signup&ref='+app.__realRefCode:''};
  ev('try{nextSunday=function(){return (typeof isAr==="function"&&isAr())?"بكرة":"tomorrow"}}catch(e){}');
  // dialog is not defined: the file scopes dialog() inside an IIFE and
  // only exposes window.v15Dialog, so every later-script caller
  // (notifications options, link phone/email, add vault item, add rule,
  // computer "?", rename group) died silently. Expose it under the name
  // those callers use; fall back to an equivalent DOM dialog.
  if(typeof app.dialog!=='function'){
    if(typeof app.v15Dialog==='function')app.dialog=app.v15Dialog;
    else app.dialog=function(html){ev('closeDialog&&closeDialog()');var w=app.document.createElement('div');
      w.className='dialogWrap';w.id='dialogWrap';
      w.innerHTML='<div class="dialog" role="dialog" aria-modal="true">'+html+'</div>';
      w.addEventListener('pointerdown',function(e){if(e.target===w)ev('closeDialog()')});
      var phone=app.document.querySelector('#phone');if(phone)phone.appendChild(w);
      var f=w.querySelector('input,textarea');if(f)setTimeout(function(){f.focus()},60)};
  }
  // Invented preview cards / developer index / fake approval request
  // must never render as real: chatCards is stubbed empty until the real
  // approval cards replace it below, honest approval screen meanwhile,
  // routine/vault dialogs show only the real record.
  ev('try{chatCards=function(){return ""}}catch(e){}');
  app.toggleCards=function(){ev('toast("Preview cards are not available")')};
  app.vaultItems26=function(){return ev('S.vaultItems')||[]};
  app.routineDetail=function(i){var r=(ev('S.routines')||[])[i];if(!r){ev('toast("That routine is not available")');return}
    app.dialog('<h3></h3><p></p><div class="btns"><button class="cancel" onclick="closeDialog()">Close</button><button class="cont" onclick="closeDialog();runRoutineNow('+i+')">Run now</button></div>');
    var h=app.document.querySelector('#dialogWrap h3'),pp=app.document.querySelector('#dialogWrap p');
    if(h)h.textContent=r.name||'Routine';
    if(pp)pp.textContent=(r.when||'')+' · '+(r.on?'Active':'Paused')+(r.instructions?'\\n'+r.instructions:'')+(r.lastRun?'\\nLast run: '+r.lastRun:'\\nNo runs recorded yet')};
  app.vaultItemDialog=function(i){var x=(ev('S.vaultItems')||[])[i];if(!x){ev('toast("That vault item is not available")');return}
    app.dialog('<h3></h3><p></p><div class="btns"><button class="cancel" style="color:#ff3b30" onclick="closeDialog();deleteVaultItem('+i+')">Delete</button><button class="cont" onclick="closeDialog()">Done</button></div>');
    var h=app.document.querySelector('#dialogWrap h3'),pp=app.document.querySelector('#dialogWrap p');
    if(h)h.textContent=x.title||x.name||'Vault item';
    if(pp)pp.textContent=(x.type||'')+' · '+(x.sub||x.detail||'')};
  try{var scr0=ev('SCREENS');if(scr0){
    scr0.approvalDetail=function(){return '<div><div class="pageHead"><button class="circle" aria-label="Back" onclick="back()"><svg width="11" height="18" viewBox="0 0 12 20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M10 2L2 10l8 8"/></svg></button><div class="pageTitle">Permission request</div></div><div class="note">No approval is waiting. When your Bot needs permission, the request appears in its chat with Allow once, Always allow and Deny.</div></div>'};
    scr0.notif=function(){return '<div><div class="pageHead"><button class="circle" aria-label="Back" onclick="back()"><svg width="11" height="18" viewBox="0 0 12 20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M10 2L2 10l8 8"/></svg></button><div class="pageTitle">Notifications</div></div><div class="note">Your Bots notify you when work is ready or an approval is waiting.</div></div>'};
    scr0.pages=function(){return '<div><div class="pageHead"><button class="circle" aria-label="Back" onclick="back()"><svg width="11" height="18" viewBox="0 0 12 20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M10 2L2 10l8 8"/></svg></button><div class="pageTitle">Not available</div></div><div class="note">This page is not available.</div></div>'};
    scr0.welcome=scr0.pages;
  }}catch(e){}
  // --- phone CSS (bridge-only; Hamza's file is untouched) ---
  // Safe-area counted once: --ceyo-top is only the part of the measured
  // inset the inner document does NOT already get from env() (its
  // .screen padding / header tops), probed live inside the app frame.
  // --ceyo-bottom is absolute because bridge rules replace (not add to)
  // the file's bottom padding. Keyboard height arrives via
  // visualViewport (here + parent postMessage) as --ceyo-kb.
  function envInside(){try{var probe=app.document.createElement('div');
    probe.style.cssText='position:fixed;top:0;left:0;visibility:hidden;padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px);padding-left:env(safe-area-inset-left,0px);padding-right:env(safe-area-inset-right,0px)';
    app.document.body.appendChild(probe);var cs=app.getComputedStyle(probe);
    var r={top:parseFloat(cs.paddingTop)||0,bottom:parseFloat(cs.paddingBottom)||0,left:parseFloat(cs.paddingLeft)||0,right:parseFloat(cs.paddingRight)||0};
    probe.remove();return r}catch(e){return{top:0,bottom:0,left:0,right:0}}}
  var measuredInsets={top:TOP_INSET,bottom:BOTTOM_INSET,left:LEFT_INSET,right:RIGHT_INSET};
  function applyInsets(){try{var env=envInside();var root=app.document.documentElement;
    root.style.setProperty('--ceyo-top',Math.max(0,measuredInsets.top-env.top)+'px');
    root.style.setProperty('--ceyo-bottom',Math.max(measuredInsets.bottom,env.bottom)+'px');
    root.style.setProperty('--ceyo-left',Math.max(0,measuredInsets.left-env.left)+'px');
    root.style.setProperty('--ceyo-right',Math.max(0,measuredInsets.right-env.right)+'px');
  }catch(e){}}
  app.__ceyoApplyInsets=function(m){if(m)measuredInsets={top:+m.top||0,bottom:+m.bottom||0,left:+m.left||0,right:+m.right||0};applyInsets()};
  var st=app.document.createElement('style');st.id='ceyoPhoneCss';
  st.textContent=':root{--ceyo-top:'+TOP_INSET+'px;--ceyo-bottom:'+BOTTOM_INSET+'px;--ceyo-left:'+LEFT_INSET+'px;--ceyo-right:'+RIGHT_INSET+'px;--ceyo-kb:0px;color-scheme:light dark}'
  +'html,body{overscroll-behavior:none!important}'
  +'body{touch-action:manipulation;-webkit-tap-highlight-color:transparent}'
  // 100vh fallback for WebView/Chrome <108 (100dvh invalid -> ~150px strip)
  +'#phone{height:100vh!important;height:100dvh!important}'
  +'.screen,.chatScroll,.sheet,.cxSheet19,.drawer,.emojiSheet,.dialog,.menuPop{overscroll-behavior:contain!important}'
  // headers: file .screen already pads env(top); bridge adds 14 + extra only
  +'.topbar,.pageHead,.pageHeadLeft{padding-top:calc(14px + var(--ceyo-top))!important}'
  +'.chatHead{top:calc(14px + env(safe-area-inset-top,0px) + var(--ceyo-top))!important;padding-top:0!important}'
  +'.chatScroll{padding-top:calc(62px + env(safe-area-inset-top,0px) + var(--ceyo-top))!important}'
  +'.homePage{padding-top:calc(14px + env(safe-area-inset-top,0px) + var(--ceyo-top))!important}'
  +'.homePage .topbar{padding-top:12px!important}'
  +'.drawer{padding-top:calc(14px + env(safe-area-inset-top,0px) + var(--ceyo-top))!important;padding-bottom:calc(22px + var(--ceyo-bottom))!important;padding-left:calc(14px + var(--ceyo-left))!important}'
  +'.sheet{top:calc(49px + env(safe-area-inset-top,0px) + var(--ceyo-top))!important;max-height:calc(100dvh - var(--ceyo-kb,0px))!important}'
  +'.compHead{padding-top:calc(14px + env(safe-area-inset-top,0px) + var(--ceyo-top))!important}'
  +'.voiceWrap{padding-top:var(--ceyo-top)!important;padding-bottom:var(--ceyo-bottom)!important}'
  +'.voiceWrap>button.circle{top:calc(14px + env(safe-area-inset-top,0px) + var(--ceyo-top))!important}'
  +'.bottomBar{padding-bottom:calc(14px + var(--ceyo-bottom))!important;bottom:var(--ceyo-kb,0px)!important}'
  +'.composerWrap{padding-bottom:calc(12px + var(--ceyo-bottom))!important;bottom:var(--ceyo-kb,0px)!important}'
  // keyboard open: gesture-bar inset is under the keyboard, drop it
  +'html.ceyo-kb .composerWrap{padding-bottom:12px!important}'
  +'html.ceyo-kb .bottomBar{padding-bottom:14px!important}'
  +'html.ceyo-kb .chatScroll{padding-bottom:calc(252px + var(--ceyo-kb,0px))!important}'
  +'.sheet,.cxSheet19,.emojiSheet{bottom:var(--ceyo-kb,0px)!important}'
  +'.dialogWrap{padding-bottom:var(--ceyo-kb,0px)!important}'
  +'.chatScroll{padding-bottom:calc(92px + var(--ceyo-kb,0px))}'
  +'#toast{bottom:calc(96px + var(--ceyo-kb,0px))!important}'
  // approval / feedback buttons: undo the 38px v25back collapse
  +'.approveBtns{align-items:stretch!important}'
  +'.approveBtns button{width:100%!important;height:auto!important;min-height:48px!important;flex:none!important;order:0!important;white-space:normal!important;padding:12px 16px!important}'
  +'#fbSend,.fbSend{width:100%!important;height:auto!important;min-height:50px!important;flex:none!important;order:0!important}'
  +'.voiceBtns{flex-wrap:nowrap!important;gap:14px!important}'
  +'.voiceBtns button{width:clamp(48px,16vw,62px)!important;height:clamp(48px,16vw,62px)!important;min-width:48px!important;min-height:48px!important;flex:none!important}'
  // touch targets >=44px
  +'.circle,.darkCircle{min-width:44px!important;min-height:44px!important}'
  +'.pillHead,.chip,.mItem,.cardBtns button,.selToolbar button{min-height:44px!important}'
  +'.composer .mini,.mini{min-width:44px!important;min-height:44px!important}'
  +'.toggle{position:relative!important;width:49.5px!important;height:30px!important;min-width:49.5px!important;min-height:30px!important;max-height:30px!important;flex:none!important;padding:0!important}'
  +'.toggle::before{content:"";position:absolute;inset:-7px -2px}'
  +'.toggle::after{content:""!important;position:absolute!important;width:25px!important;height:25px!important;top:2.5px!important;left:3px!important;border-radius:50%!important;transition:left .2s,background .2s!important}'
  +'.toggle.on::after{left:21px!important;width:25px!important;height:25px!important;top:2.5px!important}'
    +'.toggle::after{content:""!important;position:absolute!important;width:25px!important;height:25px!important;top:2.5px!important;left:3px!important;border-radius:50%!important;transition:left .2s,background .2s!important}'
    +'.toggle.on::after{left:21px!important;width:25px!important;height:25px!important;top:2.5px!important}'
  +'button[aria-label*="star" i],button[aria-label*="Star"]{min-width:44px!important;min-height:44px!important}'
  +'a{min-height:44px;display:inline-flex;align-items:center}'
  +'input,textarea,select{min-height:44px}'
  +'.menuPop{max-width:calc(100vw - 24px)!important}'
  // iOS focus zoom: inputs at least 16px
  +'input,textarea,select{font-size:16px!important}'
  // no text copy/select anywhere in the shell except real inputs
  // (app.ceyo.si and web.ceyo.si alike, any width/rotation)
  +'*{user-select:none!important;-webkit-user-select:none!important;-webkit-touch-callout:none!important}'
  +'input,textarea,select,[contenteditable],[contenteditable] *{user-select:text!important;-webkit-user-select:text!important;-webkit-touch-callout:default!important}'
  +'img{-webkit-user-drag:none!important}'
  // Chat messages stay small (Hamza): 14px, at most 76% wide, tight
  // padding — approval/chat cards are not messages and keep their size.
  +'.msg,.bubble,.botMsg,.msgBubble{font-size:14px!important;line-height:1.35!important;max-width:76%!important;width:fit-content!important;box-sizing:border-box!important;padding:7px 10px!important;margin-bottom:7px!important;overflow-wrap:anywhere!important;word-break:break-word!important}'
  +'.msg.user,.bubble.user,.msg.me{margin-inline-start:auto!important;text-align:start!important}'
  +'.msg.bot,.bubble.bot,.botMsg{margin-inline-end:auto!important;text-align:start!important}'
  +'.msgTime,.time,.ts{font-size:11px!important;color:var(--gray)!important;white-space:nowrap}'
  +'.chatScroll{overflow-x:hidden!important;scroll-padding-bottom:110px}'
  +'.msg :is(p,span,li,div),.bubble :is(p,span,li,div),.msgBubble :is(p,span,li,div){font-size:14px!important;line-height:1.35!important}'
  +'.msg p,.bubble p,.msgBubble p{margin:0!important}'
  +'.bubbleTag{font-size:12.5px!important;padding:4px 9px!important}'
  +'.bubble.typing,.msg.typing{padding:9px 11px!important}.msg img,.msg video,.bubble img{max-width:100%!important;max-height:240px;object-fit:cover;border-radius:12px}'
  // Our live animated Bots only: the blob bob + eye blink always run
  // (overriding the file's noBob/noBlink), plain icons never animate,
  // and no static img avatar shows for a Bot (fixDom swaps in the blob).
  +'.blob,.homeAvatar,.ceyoLiveBot .blob{animation:ceyoAlive 2.8s ease-in-out infinite!important;transform-origin:center}'
  +'.blob .eyesSvg{animation:blink 4.6s infinite!important;transform-box:fill-box;transform-origin:center}'
  +'.botRow .av img,.drawerRow img,.searchRow img,.chatHead img,.profileTop img,.groupStack img,.botPill img{display:none!important}'
  +'@keyframes ceyoAlive{0%,100%{transform:translateY(0) scale(1)}50%{transform:translateY(-3px) scale(1.03)}}'
  // Declutter: duplicate usage/promo clutter in chat is hidden (usage
  // lives in Settings/Manage usage; the cards-hide toggle is dead), and
  // crowded rows/cards get real whitespace between them.
  +'.usagePinned,.cardsHide{display:none!important}'
  // Settings row icons (Hamza Dec 27, still broken): the file inserts
  // .rowIcon from a 60ms observer, restyles it into a colored tile at
  // +40ms and hides it at +40ms — gray -> tile -> gone, text jumping
  // 67px -> 77px -> 33px (measured). CSS gate: NO row icon ever paints
  // unless the bridge marked it final (ceyoIcFinal) synchronously at
  // render, so intermediate states cannot paint in any language/label
  // and hidden icons cause zero layout shift. Final icons keep the
  // approved sizes/colors exactly (gift tile, bare trash/rocket,
  // gray profile glyphs), fixed slot, vertically centered.
  +'#phone .rowIcon{display:none!important}'
  +'#phone .rowIcon.ceyoIcFinal{display:inline-flex!important;align-items:center;justify-content:center;flex:none;align-self:center}'
  +'#phone .rowIcon.ceyoIcGift{width:38px!important;height:38px!important;border-radius:11px;background:#e3f0ff!important;box-shadow:none!important;color:#0a84ff!important}'
  +'#phone .rowIcon.ceyoIcGift svg{width:23px;height:23px;stroke:#0a84ff}'
  +'#phone .rowIcon.ceyoIcBare{width:24px!important;height:24px!important;border-radius:0;background:none!important;box-shadow:none!important}'
  +'#phone .rowIcon.ceyoIcBare svg{width:22px;height:22px}'
  +'#phone .rowIcon.ceyoIcTrash{color:#e5484d!important}#phone .rowIcon.ceyoIcTrash svg{stroke:#e5484d}'
  +'#phone .rowIcon.ceyoIcRocket{color:#0a84ff!important}#phone .rowIcon.ceyoIcRocket svg{stroke:#0a84ff}'
  +'#phone .rowIcon.ceyoIcGray{width:22px!important;height:22px!important;background:none!important;box-shadow:none!important;color:var(--gray)!important}'
  +'#phone .rowIcon.ceyoIcGray svg{width:20px;height:20px;stroke:currentColor}'
  +'#phone .row{align-items:center}'
  // Approved old-design colors, theme-aware (Hamza Dec 27: text/icon
  // colors wrong in Settings). The bridge previously hard-coded
  // near-black text/borders/toggles, invisible on dark. Use the
  // file's own vars: light text #0a0a0a / gray #8a8a8e, dark text
  // #f5f5f7 / gray #98989f, card/sheet/border per theme.
  +'#phone .row{color:var(--text)!important}'
  +'#phone .row .sub,#phone .row .val,#phone .extIc{color:var(--gray)!important}'
  +'#phone .pageTitle,#phone .pageHead .title{color:var(--text)!important}'
  +'#phone .pageHead .circle{color:var(--text)!important}'
  +'#phone .row.ceyoDanger .grow{color:#e5484d!important}'
  +'#phone button[disabled]{color:var(--gray)!important;opacity:.55}'
  +'#phone .row .val{font-weight:500}'
  +'.botRow{padding:13px 16px!important;gap:14px!important}'
  +'.drawerRow{padding:10px 12px!important;gap:13px!important}'
  +'.row{min-height:52px!important;padding-top:8px!important;padding-bottom:8px!important}'
  +'.card{margin-bottom:18px!important}'
  +'.secLabel{margin-top:26px!important;margin-bottom:8px!important}'
  +'.chatCard{margin-bottom:14px!important;padding:12px 14px!important}'
  +'.caption{margin-top:18px!important}'
  
  // --- cloud-phone audit Dec 27: every item ---
  +'.screen input,.screen textarea,.screen select,.sheet input,.sheet textarea,.dialog input,.dialog textarea{background:var(--card)!important;color:var(--text)!important;border:1.5px solid var(--light)!important;border-radius:12px!important;padding:12px 14px!important;opacity:1!important}'
  +'.screen label,.sheet label,.fieldLabel,.formLabel{color:var(--text)!important;opacity:.85;font-weight:600}'
  +'.shapeBtn,.colorBtn{border:2px solid var(--light)!important;min-width:48px;min-height:48px}'
  +'.shapeBtn.sel,.colorBtn.sel,.shapeBtn[aria-checked="true"],.colorBtn[aria-checked="true"]{outline:3px solid var(--text)!important;outline-offset:2px}'
  +'.chips,.chipRow,.filterRow,.catRow,.tabsRow{overflow-x:auto!important;scrollbar-width:none;-webkit-overflow-scrolling:touch;mask-image:linear-gradient(90deg,#000 88%,transparent);padding-right:28px!important}'
  +'.chips::-webkit-scrollbar,.chipRow::-webkit-scrollbar{display:none}'
  +'.botRow .sub,.searchRow .sub,.drawerRow .sub{unicode-bidi:plaintext;text-align:start;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%}'
  +'.msg,.bubble{unicode-bidi:plaintext}'
  +'.msg.bot,.bubble.bot{text-align:start}'
  +'[dir="rtl"] .pageHead .circle,[dir="rtl"] .chatHead .circle{transform:scaleX(-1)}'
  +'.toggle{background:#bfbfc1!important;border:0!important;box-shadow:inset 0 0 0 1px rgba(0,0,0,.08)!important}'
  +'html.dark .toggle{background:#48484a!important}'
  +'.toggle::after{background:#d5d5d7!important;box-shadow:0 1px 4px rgba(0,0,0,.25)}'
  +'html.dark .toggle::after{background:#636366!important}'
  +'.toggle.on,html.dark .toggle.on{background:#87878b!important}'
  +'.toggle.mag.on,html.dark .toggle.mag.on{background:var(--mag)!important}'
  +'.toggle.on::after,html.dark .toggle.on::after{background:#fff!important}'
  +'.radio,.radioCircle{border:2px solid var(--gray)!important;background:transparent!important}'
  +'.radio.sel,.radio[aria-checked="true"]{background:var(--text)!important;box-shadow:inset 0 0 0 3px var(--card)!important}'
  +'.themeTile.sel,.themeCard.sel,[aria-checked="true"].themeTile{outline:3px solid currentColor!important;outline-offset:2px}'
  +'.secLabel,.caption,.dateLabel,.footnote,.subText{color:var(--gray)!important;opacity:1!important}'
  +'.searchRow .grow,.botRow .grow{min-width:0!important}'
  +'.searchRow .sub,.searchRow .preview{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'
  +'.connectRow .grow,.appRow .grow{min-width:0!important}'
  +'.connectBtn{flex:none!important;white-space:nowrap}'
  +'.sheet{max-height:calc(100dvh - var(--ceyo-kb,0px))!important}'
  +'textarea{resize:none!important}'
  +'input::placeholder,textarea::placeholder{text-overflow:ellipsis;color:var(--gray)!important;opacity:1}'
  +'.chatScroll:empty::after{content:"No messages yet — say hello";display:block;text-align:center;color:var(--gray);padding:48px 20px;font-size:14px}'
  +'.paywall-foot,.paywallFooter{padding-bottom:calc(24px + var(--ceyo-bottom))!important}'
  +'.screen{min-height:100%}'
  // Chat composer + plus menu (Hamza Dec 27: both broken). The generic
  // .screen textarea rule above turned the composer into a bordered
  // 44px box inside the pill (placeholder pinned top, overlap). Restore
  // the approved pill: transparent growing textarea, centered text,
  // buttons pinned to the bottom as it grows, menu above the composer.
  +'.composer{align-items:flex-end!important;gap:6px!important;border-radius:26px!important;padding:6px!important;background:var(--card)!important;border:.5px solid var(--border)!important;box-shadow:var(--shadow)!important}'
  +'.composer #composerInput{flex:1!important;min-width:0!important;background:transparent!important;border:0!important;border-radius:0!important;padding:10px 4px!important;margin:0!important;min-height:40px!important;max-height:110px!important;height:auto;overflow-y:auto!important;scrollbar-width:none!important;color:var(--text)!important;font-size:16px!important;line-height:1.35!important;align-self:center}'
  +'.composer #composerInput::placeholder{color:var(--gray)!important;opacity:1}'
  +'.composer .mini,.composer .sendBtn{flex:none!important;width:40px!important;height:40px!important;min-width:40px!important;min-height:40px!important;margin-bottom:1px;display:grid;place-items:center}'
  +'.composer .sp{display:none!important}'
  +'#sendSlot{display:contents}'
  +'.composer #composerInput::-webkit-scrollbar{display:none!important;width:0!important;height:0!important}'
  // Layout stability (Hamza Dec 27): three-dot/+/circle controls must
  // never jump on load/hover/tap/scroll/theme/navigation. Fixed box,
  // reserved space, no transform on controls (live Bot blob inside
  // keeps its own animation within the fixed container).
  +'.circle,.darkCircle{width:44px!important;height:44px!important;min-width:44px!important;min-height:44px!important;max-width:44px!important;max-height:44px!important;flex:none!important;transform:none!important}'
  +'.circle:hover,.circle:active,.darkCircle:hover,.darkCircle:active,button:hover,button:active{transform:none!important}'
  +'.topbar,.pageHead,.pageHeadLeft{min-height:60px!important;box-sizing:border-box!important}'
  +'.bottomBar .circle{width:46px!important;height:46px!important;min-width:46px!important;min-height:46px!important;max-width:46px!important;max-height:46px!important}'
  +'.searchPill{height:48px!important;min-height:48px!important;flex:1 1 auto!important;min-width:0!important}'
  +'.composer .mini,.composer .sendBtn,#micBtn{width:40px!important;height:40px!important;min-width:40px!important;min-height:40px!important;max-width:40px!important;max-height:40px!important;flex:none!important}'
  +'.menuPop{position:fixed!important;background:var(--card)!important;color:var(--text)!important;border:.5px solid var(--border)!important;border-radius:22px!important;box-shadow:0 12px 44px rgba(0,0,0,.22)!important;min-width:230px;max-width:calc(100vw - 24px)!important;max-height:calc(100dvh - 24px)!important;overflow-y:auto!important;z-index:9999!important}'
  +'.composerWrap.groupComposer .composer{margin-left:0!important}'
  +'.composerWrap.groupComposer .attachBtn{position:static!important;transform:none!important;flex:none!important;width:40px!important;height:40px!important}'
  +'.composerWrap.groupComposer #composerInput{white-space:normal!important;overflow-y:auto!important;text-overflow:clip!important}'
  +'.composerWrap.groupComposer #micBtn{width:40px!important;height:40px!important;flex:none!important}'
  +'.menuPop{width:min(280px,calc(100vw - 24px))!important;padding:6px!important;transform:none!important;opacity:1!important;visibility:visible!important;pointer-events:auto!important;animation:none!important}'
  // Menu stability (Hamza Dec 27: the open menu "moves suspiciously",
  // and so do all menus): no entrance animation/transition on any
  // overlay. render() rebuilds #phone, so a sheet/drawer/dialog
  // animation replayed on every rerender and the overlay visibly
  // slid/scaled again and again. Overlays now appear once, in place.
  +'.menuPop,.menuPop.ourMore,.sheet,.groupSheet,.cxSheet19,.emojiSheet,.drawer,.dialog,.selToolbar,#msgMenuWrap,#emojiWrap{animation:none!important;transition:none!important}'
  // Grok Bot chat (Hamza Dec 27: make Ceyo like the Grok reference;
  // chat page was not right): floating 40px header pill, assistant
  // replies as plain text, user messages in a gray radius-19 bubble,
  // pill composer. No entrance animation on messages/rows: render()
  // rebuilds #phone, so msgIn/bubbleIn replayed on every rerender and
  // the chat visibly jumped/moved. Header never covers the first
  // message (scroll top padding clears the floating head).
  +'.msg,.bubble,.botRow,.drawerRow,.searchRow{animation:none!important;transition:none!important}'
  +'.chatHead{height:40px!important;align-items:center!important}'
  +'.pillHead{height:40px!important;border-radius:999px!important;background:var(--card)!important;box-shadow:var(--shadow)!important}'
  +'.chatScroll{padding-inline:18px!important;padding-top:calc(66px + env(safe-area-inset-top,0px) + var(--ceyo-top))!important}'
  +'.msg.bot,.bubble.bot,.botMsg{background:transparent!important;box-shadow:none!important;max-width:94%!important;padding-inline:2px!important}'
  +'.msg.user,.bubble.user,.msg.me{background:var(--chip)!important;border-radius:19px!important;box-shadow:none!important}'
  // Settings icons removed entirely (Hamza Dec 27: remove the icons
  // from all Settings pages, like Grok text-only rows). The icon
  // finalizer below also strips them synchronously on settings
  // screens; this CSS makes any late-inserted row icon unpaintable
  // everywhere (bot profile rows are text-only too, Grok-style).
  +'#phone .rowIcon{display:none!important}'
  +'.sheetWrap{z-index:50!important}.cxSheet19,.emojiSheet{z-index:60!important}.dialogWrap{z-index:10000!important}#toast{z-index:10001!important}.bottomBar{z-index:30!important}.composerWrap{z-index:25!important}.chatHead{z-index:20!important}'
  +'.homePage{padding-bottom:calc(96px + var(--ceyo-bottom))!important}.screen{padding-bottom:calc(24px + var(--ceyo-bottom))}'
  +'.menuPop .mItem{color:var(--text)!important;background:none!important;min-height:48px!important;padding:12px 14px!important;font-size:16px!important;text-align:left!important;width:100%;border-radius:14px!important;border:0!important}'
  +'.menuPop .mItem:active{background:var(--chip)!important}'
  +'.menuPop .mItem+.mItem{border-top:.5px solid var(--border)!important;border-radius:0!important}'
  +'.menuPop .mItem.danger{color:#ff3b30!important}'
  // Create/Edit Bot: approved sheetCreate/scrEditBot design exactly —
  // generic input rules must not restyle its fields/cells.
  +'.nameField input,.createPersona textarea{background:transparent!important;border:0!important;padding:0!important;color:var(--text)!important}'
  +'.shapeCell,.colorCell{min-height:0!important}'
  // Integrations (Hamza approved preview Dec 27, minus the small dot
  // icons): compact 56px rows, 36px logo tiles, search + category
  // chips, detail sheet. Theme vars are the file's own (light sheet
  // #f7f7f7 / dark #000, card, chip, text, gray, border).
  +'.cxInt{background:var(--sheet);color:var(--text);min-height:100%;display:flex;flex-direction:column}'
  +'.cxIntTop{position:sticky;top:0;z-index:3;background:var(--sheet);padding-top:var(--ceyo-top)}'
  +'.cxIntHead{padding:18px 16px 8px;display:flex;align-items:center;gap:10px}'
  +'.cxIntCircle{width:38px;height:38px;min-width:38px!important;min-height:38px!important;border-radius:50%;border:0;background:var(--chip);color:var(--text);cursor:pointer;flex:none;display:grid;place-items:center}'
  +'.cxIntTitle{flex:1;text-align:center;font-size:16px;font-weight:600;color:var(--text)}'
  +'.cxIntSpacer{width:38px;flex:none}'
  +'.cxIntSub{padding:0 20px 10px;color:var(--gray);font-size:13.5px;line-height:1.4;text-align:center}'
  +'.cxIntSearch{box-sizing:border-box;margin:2px 16px 10px;display:flex;align-items:center;gap:8px;height:40px;padding:0 14px;border-radius:999px;background:var(--chip)}'
  +'.cxIntSearch svg{width:16px;height:16px;color:var(--gray);flex:none}'
  +'.cxIntSearch input{flex:1;border:0!important;outline:0;background:none!important;font:inherit;font-size:15px!important;color:var(--text);min-width:0;min-height:0!important;padding:0!important}'
  +'.cxIntSearch input::placeholder{color:var(--gray)!important}'
  +'.cxIntChips{display:flex;gap:7px;overflow-x:auto;padding:2px 16px 12px;scrollbar-width:none;-webkit-overflow-scrolling:touch}'
  +'.cxIntChips::-webkit-scrollbar{display:none}'
  +'.cxIntChip{flex:none;border:0;cursor:pointer;padding:7px 13px;border-radius:999px;background:var(--chip);color:var(--text);font:inherit;font-size:13px;font-weight:550;min-height:0!important}'
  +'.cxIntChipOn{background:var(--text);color:var(--bg)}'
  +'.cxIntList{flex:1;padding-bottom:calc(28px + var(--ceyo-bottom))}'
  +'.cxIntSec{margin:16px 32px 8px;font-size:13px;font-weight:600;color:var(--gray)}'
  +'.cxIntCard{margin:0 16px;background:var(--card);border-radius:16px;overflow:hidden}'
  +'.cxIntRow{display:flex;align-items:center;gap:11px;width:100%;min-height:56px;padding:8px 14px;border:0;background:none;color:var(--text);font:inherit;text-align:left;cursor:pointer;position:relative;box-sizing:border-box}'
  +'.cxIntRow+.cxIntRow:before{content:"";position:absolute;left:61px;right:0;top:0;height:.5px;background:var(--border)}'
  +'.cxIntTile{box-sizing:border-box;width:36px;height:36px;border-radius:10px;flex:none;display:grid;place-items:center;background:#fff;border:.5px solid var(--border);overflow:hidden;position:relative}'
  +'html.dark .cxIntTile{background:#f5f5f7}'
  +'.cxIntTile img{width:20px;height:20px;display:block;object-fit:contain;position:relative}'
  +'.cxIntLetter{position:absolute;font-size:15px;font-weight:650;color:#8a8a8e}'
  +'.cxIntGrow{flex:1;min-width:0}'
  +'.cxIntName{display:block;font-size:15px;font-weight:550;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:var(--text)}'
  +'.cxIntDesc{display:block;font-size:12.5px;color:var(--gray);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:1px}'
  +'.cxIntBtn{flex:none;border:0;cursor:pointer;border-radius:999px;padding:7px 13px;font:inherit;font-size:13px;font-weight:650;background:var(--text);color:var(--bg);min-height:0!important;min-width:0!important}'
  +'.cxIntDone{background:var(--chip);color:var(--gray)}'
  +'.cxIntDanger{background:var(--chip);color:#e5484d}'
  +'.cxIntBtn[disabled]{opacity:.55}'
  +'.cxIntEmpty{text-align:center;color:var(--gray);padding:44px 24px;font-size:14px}'
  +'.cxIntNote{margin:16px 20px 0;color:var(--gray);font-size:12.5px;line-height:1.5;text-align:center}'
  +'.cxIntMore{display:block;margin:12px auto 0;border:0;cursor:pointer;border-radius:999px;padding:9px 18px;background:var(--chip);color:var(--text);font:inherit;font-size:13.5px;font-weight:600;min-height:0!important}'
  +'.cxIntScrim{position:fixed;inset:0;background:rgba(0,0,0,.36);display:flex;align-items:flex-end;z-index:60}'
  +'.cxIntSheet{background:var(--sheet);color:var(--text);width:100%;border-radius:24px 24px 0 0;padding:14px 20px calc(20px + var(--ceyo-bottom));animation:cxIntUp .28s cubic-bezier(.32,.72,0,1);max-height:88dvh;overflow-y:auto;box-sizing:border-box}'
  +'@keyframes cxIntUp{from{transform:translateY(40px);opacity:.4}}'
  +'.cxIntGrab{width:36px;height:5px;border-radius:99px;background:var(--light);margin:0 auto 16px}'
  +'.cxIntTileBig{width:52px;height:52px;border-radius:14px;margin:0 auto}'
  +'.cxIntTileBig img{width:30px;height:30px}'
  +'.cxIntSheet h3{margin:12px 0 4px;text-align:center;font-size:18px;color:var(--text)}'
  +'.cxIntSheetP{margin:0 0 18px;text-align:center;color:var(--gray);font-size:14px;line-height:1.45}'
  +'.cxIntSheetP a{color:var(--gray)}'
  +'.cxIntAcct{display:flex;align-items:center;gap:11px;padding:10px 14px;background:var(--card);border-radius:14px;margin-bottom:10px;font-size:14px;color:var(--text)}'
  +'.cxIntLab{display:block;color:var(--gray);font-size:13px;font-weight:600;margin:0 2px 12px;text-align:left}'
  +'.cxIntInp{width:100%;box-sizing:border-box;margin-top:6px;padding:13px 15px!important;border-radius:14px!important;border:1.5px solid var(--light)!important;background:var(--card)!important;color:var(--text)!important;font:inherit;font-size:16px!important}'
  +'.cxIntBig{width:100%;height:48px;border:0;border-radius:999px;background:var(--text);color:var(--bg);font:inherit;font-size:16px;font-weight:650;cursor:pointer;margin-top:6px}'
  +'.cxIntBigGhost{background:var(--chip);color:var(--text)}'
  +'.cxIntBig[disabled]{opacity:.55}'
  +'.cxIntCancel{width:100%;height:44px;border:0;background:none;color:var(--gray);font:inherit;font-size:15px;cursor:pointer;margin-top:4px}'
  +'@media (prefers-reduced-motion:reduce){.blob,.homeAvatar,.blob .eyesSvg{animation:none!important}}';
  app.document.head.appendChild(st);applyInsets();
  // Outer docs (this bridge doc + signup doc): same 100vh fallback so
  // the nested frames cannot collapse on old WebViews.
  try{var outerCss='iframe{height:100vh!important;height:100dvh!important}html,body{overscroll-behavior:none!important}';
    var os=document.createElement('style');os.textContent=outerCss;document.head.appendChild(os);
    var suDoc=document.getElementById('signup');var sd=suDoc&&suDoc.contentDocument;
    if(sd&&sd.head){var ss=sd.createElement('style');ss.textContent=outerCss;sd.head.appendChild(ss)}
  }catch(e){}
  // Keyboard: visualViewport in the app frame (parent also posts its
  // own measurement; take the larger). Composer/sheets/dialogs ride
  // above the keyboard via --ceyo-kb; chat scrolls to the last message.
  var kbLocal=0,kbParent=0,kbPrev=0;
  function applyKb(){try{var kb=Math.max(kbLocal,kbParent);
    app.document.documentElement.style.setProperty('--ceyo-kb',kb+'px');
    app.document.documentElement.classList.toggle('ceyo-kb',kb>80);
    if(kb>80&&kbPrev<=80)ev('try{scrollChat()}catch(e){}');
    kbPrev=kb;
  }catch(e){}}
  app.__ceyoKb=function(kb){kbParent=Math.max(0,Math.round(+kb||0));applyKb()};
  try{var vv=app.visualViewport;
    var onVv=function(){kbLocal=vv?Math.max(0,Math.round(app.innerHeight-vv.height-vv.offsetTop)):0;applyKb();applyInsets()};
    if(vv){vv.addEventListener('resize',onVv);vv.addEventListener('scroll',onVv)}
    app.addEventListener('resize',onVv);app.addEventListener('orientationchange',function(){setTimeout(onVv,120)});
  }catch(e){}
  app.document.addEventListener('focusin',function(e){
    var t=e.target;if(!t||!/INPUT|TEXTAREA|SELECT/.test(t.tagName||''))return;
    setTimeout(function(){try{t.scrollIntoView({block:'nearest',behavior:'smooth'})}catch(err){}},320);
  },true);
  var editable=function(e){return e.target&&e.target.closest&&e.target.closest('input,textarea,select,[contenteditable]')};
  // No long-press callout / context menu outside inputs. Programmatic
  // copy (message Copy menu) is NOT blocked: user-select:none already
  // stops manual selection, and blocking the copy event broke Copy.
  app.document.addEventListener('contextmenu',function(e){
    if(editable(e))return;e.preventDefault();
    try{if(ev('lpFired'))e.stopPropagation()}catch(err){}
  },true);
  app.document.addEventListener('dragstart',function(e){if(!editable(e))e.preventDefault()},true);
  // Real send: keep the file's own optimistic bubble, parent runs the
  // real conversation + /api/ceyo-chat turn and posts the thread back.
  app.sendMsg=function(id){app.__sendBusy=app.__sendBusy||{};if(app.__sendBusy[id])return;app.__sendBusy[id]=1;setTimeout(function(){delete app.__sendBusy[id]},15000);
    var text=String(ev('(S.drafts['+JSON.stringify(id)+']||"")')||'').trim();
    if(!text){var el=app.document.querySelector('#composerInput');text=el?el.value.trim():''}
    if(!text)return;
    ev('S.drafts['+JSON.stringify(id)+']="";thread('+JSON.stringify(id)+').push({id:"m"+Date.now(),from:"user",text:'+JSON.stringify(text)+',ts:Date.now()});chatForceBottom=true;save();render();scrollChat()');
    try{var slot=app.document.querySelector('#typingSlot');if(slot)slot.innerHTML='<div class="msg bot typing"><i></i><i></i><i></i></div>';ev('scrollChat()')}catch(e){}
    var q=ev('(S.quotes||{})['+JSON.stringify(id)+']||""');app.__attachByBot=app.__attachByBot||{};var at=app.__attachByBot[id]||[];app.__attachByBot[id]=[];app.__lastSend={botId:id,files:at};ev('if(S.quotes)delete S.quotes['+JSON.stringify(id)+'];if(S.attachments)delete S.attachments['+JSON.stringify(id)+']');post({action:'send',botId:id,text:(q?'> '+q+'\\n\\n':'')+text,images:at.filter(function(a){return a.data&&a.data.indexOf('data:image')===0}).map(function(a){return a.data}),files:at.filter(function(a){return !(a.data&&a.data.indexOf('data:image')===0)})});
  };
  var origOpen=app.openBot;
  app.openBot=function(id){try{ev('(function(){var b=bot('+JSON.stringify(id)+');if(b&&b.unread){b.unread=0;save()}})()');post({action:'botMenu',botId:id,op:'read'})}catch(e){}var c=null;try{c=ev('cur()')}catch(e){}if(c&&c.screen==='chat'&&c.params&&c.params.id===id){ev('closeDrawer&&closeDrawer()');post({action:'openThread',botId:id});postNav();return}origOpen(id);post({action:'openThread',botId:id})};
  // Bot/group names: max 3 words (Hamza). Reject here so the sheet/dialog
  // stays open for a fix; the parent re-checks before any save. A name
  // carrying the display ellipsis (legacy long name) is also rejected.
  function botNameOk(name){var w=String(name||'').trim().split(/\s+/).filter(Boolean);
    return w.length>=1&&w.length<=3&&String(name||'').indexOf('…')<0}
  app.__botNameOk=botNameOk;
  app.createGroup=function(){
    var draft=ev('S.groupDraft')||{};var members=draft.members||[];
    if(members.length<2){ev('toast("Pick at least two Bots")');return}
    if(String(draft.name||'').trim()&&!botNameOk(draft.name)){ev('toast("Group name must be 3 words or fewer")');return}
    post({action:'createGroup',name:String(draft.name||'').trim(),memberIds:members});
  };
  app.__submitDone=function(){app.__submitBusy=0;if(app.__submitTimer)clearTimeout(app.__submitTimer);var b=app.document.querySelector('.createBtn');if(b&&b.dataset.ceyoBusy){b.disabled=false;delete b.dataset.ceyoBusy;b.textContent=b.dataset.ceyoLabel||'Create'}};
  app.submitBot=function(editId){if(app.__submitBusy)return;app.__submitBusy=1;
    // Busy until the parent confirms (botCreated/botSaved/botSubmitFailed),
    // not a fixed 4s: create+reload can outlast 4s and a second tap then
    // created a duplicate Bot. 30s is only a stuck-state release.
    app.__submitTimer=setTimeout(function(){app.__submitDone()},30000);
    var __cb=app.document.querySelector('.createBtn');if(__cb){__cb.dataset.ceyoBusy='1';__cb.dataset.ceyoLabel=__cb.textContent;__cb.disabled=true;__cb.textContent=editId?'Saving\u2026':'Creating\u2026'}
    var ni=app.document.querySelector('#botNameInput,#botName,#editBotName');var pi=app.document.querySelector('#botPersonaInput,.createPersona textarea');
    if(ni)ev('createState.name='+JSON.stringify(ni.value));if(pi)ev('createState.persona='+JSON.stringify(pi.value));
    var cs=ev('createState')||{};
    if(!String(cs.name||'').trim()){app.__submitDone();ev('toast("Name your Bot first")');return}
    if(!botNameOk(cs.name)){app.__submitDone();ev('toast("Bot name must be 3 words or fewer")');return}
    // Stay on the form until the parent confirms the DB write
    // (botCreated opens the new chat; botSaved goes back; errors toast
    // here with the form intact — never fake success).
    if(editId){post({action:'editBot',botId:editId,avatarOnly:true,shape:cs.shape,color:cs.color})}else post({action:'createBot',botId:null,name:String(cs.name).trim(),shape:cs.shape,color:cs.color,persona:cs.persona||''});
  };
  app.deleteBot=function(id){post({action:'deleteBot',botId:id});resetHome()};
  app.makePrimary=function(id){post({action:'makePrimary',botId:id})};
  // No mock money: plans/checkout/gift go to the real pages.
  app.payNow=function(){post({action:'openReal',path:'/settings/plans?real=1'})};
  app.pay26=app.payNow;app.cancelSub=function(){post({action:'openReal',path:'/settings/plans?real=1'})};
  app.authorizeApp=function(key){ev('closeDialog&&closeDialog()');var setup=app.__setup&&app.__setup[key];var hasSetup=setup&&Object.keys(setup).some(function(k){return String(setup[k]||'').trim()&&setup[k]!=='Select'});post({action:'connectApp',app:key,hasSetup:!!hasSetup})};
  // Setup secrets (e.g. Datadog API keys) live in memory only — the file
  // saved them into localStorage state; never persist them.
  app.setSetup18=function(key,field,val){app.__setup=app.__setup||{};app.__setup[key]=app.__setup[key]||{};app.__setup[key][field]=val;ev('S.appSetup={}')};
  app.disconnectApp=function(key){post({action:'disconnectApp',app:key})};
  app.redeemGift=function(code){var c=String(code||'').trim();post({action:'openReal',path:'/settings/gift-cards?real=1&tab=redeem'+(c?'&code='+encodeURIComponent(c):'')})};
  app.toggleConnect=function(key){if(ev('S.connected['+JSON.stringify(key)+']'))app.disconnectApp(key);else app.authorizeApp(key)};
  // Voice: the file's voice screen is the UI; parent starts the real
  // LiveKit call for this bot (same intent path as the old UI).
  // Swallow the file's own history pushes; bridge entries carry ceyoDepth.
  try{navPush=app.history.pushState.bind(app.history);navReplace=app.history.replaceState.bind(app.history);
    app.history.pushState=function(state,title,url){if(state&&state.ceyoDepth)return navPush(state,title,url);return undefined};
  }catch(e){}
  var SETTINGS_SUBS={appearance:1,language:1,usage:1,accountSettings:1,subscription:1,texting:1,permissions:1,timezone:1,devices:1,deviceDetail:1,importMemory:1,vault:1,passkeys:1,botComputer:1,feedback:1,legal:1,whatsNew:1,helpCenter:1,dataSharing:1,manageUsage:1,autoTopup:1,gift:1,earn:1,freeSub:1,plans:1,invite:1,connect:1,payout:1};
  var origVoiceNav=app.nav;
  app.nav=function(screen,params,replace){
    params=params||{};try{ev('closeMenu&&closeMenu()');app.document.querySelectorAll('.menuPop').forEach(function(m){m.remove()});app.__menuAnchor=null}catch(e){}
    // Mock auth (any code continues) and mock card checkout must never
    // render: real sign-in / real plans pages instead.
    if(screen.indexOf('auth')===0||screen==='welcome'){post({action:'openReal',path:'/auth'});return}
    if(screen==='checkout'){if(params&&params.gift){post({action:'openReal',path:'/settings/gift-cards?real=1&tab=buy&tier='+encodeURIComponent(params.tier||params.plan||'plus')+'&period='+encodeURIComponent(params.period||params.interval||'monthly')})}else post({action:'openReal',path:'/settings/plans?real=1'});return}
    if(screen==='plans'){post({action:'openReal',path:'/settings/plans?real=1'});return}if(screen==='texting'){screen='settings'}if(screen==='pages'){ev('toast("This page is not available")');return}
    var st=stackNow(),top=st[st.length-1];
    if(!replace&&top&&top.screen===screen&&JSON.stringify(top.params||{})===JSON.stringify(params)){
      ev('closeMenu&&closeMenu()');postNav();return;
    }
    // Settings is a real stack screen (below), so a sub opened from it
    // already has settings under it: back pops to settings, then home.
    // No return flag / sheet reopening is needed or wanted.
    try{var __t=app.document.querySelector('#toast');if(__t){__t.textContent='';__t.classList.remove('show')}}catch(e){}
    try{var __sc=app.document.querySelector('.screen');if(__sc&&top)app.__scrollPos=app.__scrollPos||{},app.__scrollPos[top.screen]=__sc.scrollTop}catch(e){}
    // A settings sub opened from search/content/more (not from Settings)
    // still backs to the one Settings page: insert it under the sub.
    var needSettingsUnder=!!SETTINGS_SUBS_TOP[screen]&&!(top&&(top.screen==='settings'||SETTINGS_SUBS_TOP[top.screen]));
    origVoiceNav(screen,params,replace);
    if(needSettingsUnder&&!replace){try{var __st2=stackNow();__st2.splice(__st2.length-1,0,{screen:'settings',params:{}});ev('stack='+JSON.stringify(__st2))}catch(e){}}
    try{var __pos=app.__scrollPos&&app.__scrollPos[screen];if(__pos){var __sc2=app.document.querySelector('.screen');if(__sc2)__sc2.scrollTop=__pos}}catch(e){}
    if(replace)replaceDepth();else{forwardStack=[];pushDepth();if(needSettingsUnder)pushDepth()}
    if(screen==='voice'&&params.id)post({action:'voice',botId:params.id});
    if(screen==='search')post({action:'searchReady'});
    if(screen==='library'&&params.id)post({action:'library',botId:params.id});
    if(screen==='skills'&&params.id)post({action:'skills',botId:params.id});
    if(screen==='computer'&&params.id){app.__realComputer={status:'checking',botId:params.id};post({action:'computer',botId:params.id})}
    if(['settings','routines','earn','usage','vault','devices','deviceDetail','permissions','connect','search','passkeys','texting','autoTopup','manageUsage'].indexOf(screen)>=0)post({action:'refresh'});
    postNav();
  };
  // Settings opens as a FULL PAGE, never a popup sheet
  // (Hamza Dec 26). The file only has sheetAccount() for the settings
  // list and SCREENS.appearance/language (plus every other sub) as
  // full screens, so register SCREENS.settings reusing sheetAccount's
  // exact rows under a page head with Back, and intercept
  // the account popup / any settings-sub sheet call into nav().
  // Stack then reads home -> settings -> appearance/language/sub:
  // back returns to settings, back again returns home. Create/edit
  // Bot sheets are not settings and keep the sheet. The generic
  // overlay wrapper below still wraps this openSheet for postNav.
  try{var screensS=ev('SCREENS');if(screensS)screensS.settings=function(){
    var body='';
    try{body=String(ev('sheetAccount()')||'')}catch(e){}
    // Drop the sheet's close-X head and its closeSheet(); prefixes:
    // on a full page there is no sheet to close, rows just nav().
    body=body.replace(/<div class=\"sheetHead\">(?:<button[\\s\\S]*?<\\/button>)?(?:<div class=\"title\">[\\s\\S]*?<\\/div>)?<\\/div>/,'').split('closeSheet();').join('');
    if(!body)body='<div class="note">Settings are not available right now.</div>';
    return '<div style="background:var(--sheet);min-height:100%;padding-bottom:38px">'
      +'<div class="pageHead"><button class="circle" aria-label="Back" onclick="back()"><svg width="11" height="18" viewBox="0 0 12 20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M10 2L2 10l8 8"/></svg></button><div class="pageTitle">Settings</div><span class="v25spacer"></span></div>'
      +body+'</div>';
  }}catch(e){}
  // Settings icons must not flicker (Hamza Dec 26 + Dec 27: still
  // broken, colors wrong). Measured root: the file inserts .rowIcon
  // from a 60ms-debounced observer (gray 22px), a +40ms observer
  // restyles it into a colored 32px tile, a +40ms observer hides it;
  // row text jumps 67 -> 77 -> 33px. The previous bridge fix only
  // hid known English labels after insertion, so any missed label,
  // translation or timing still painted intermediate states.
  // Root fix, two layers:
  // 1) CSS gate (above): no .rowIcon paints unless marked
  //    ceyoIcFinal — intermediate gray/tile states are unpaintable
  //    regardless of label, language or observer timing, and hidden
  //    icons take no space, so zero layout shift.
  // 2) This finalizer runs synchronously inside render (before the
  //    browser can paint the new screen) and from a microtask
  //    MutationObserver on the whole document: it inserts/marks the
  //    ONLY final icons (gift tile, bare red trash, bare blue
  //    rocket on Usage, gray Avatar/Voice/Speed on bot profile) with
  //    approved glyphs/colors/sizes, removes duplicate rowIcons and the inline duplicate
  //    rocket on Usage (rowBtn icon + inserted rowIcon = 2 icons),
  //    and leaves every other row text-only. The file's late
  //    observers then find .rowIcon already present (fix25 skips),
  //    v28ic already set (fix28 skips) and v29hide harmless.
  try{app.__ceyoIconCode=('if(!window.__ceyoIconFix2){window.__ceyoIconFix2=1;'
    +'var ROCKET29="M5 15c-2 1-3 5-3 5s4-1 5-3M14 4c3-2 8-2 8-2s0 5-2 8l-7 7H7v-6zM9 12l3 3";'
    +'var FIN29={"Gift 2 weeks of Ceyo Plus":["ceyoIcGift","M4 11h16v9H4zM12 11v9M3.5 7h17v4h-17zM12 7c-4 0-4.5-4-2.5-4S12 7 12 7zM12 7c4 0 4.5-4 2.5-4S12 7 12 7z"],'
    +'"Delete account":["ceyoIcBare ceyoIcTrash","M4 7h16M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13M10 11v6M14 11v6"],'
    +'Avatar:["ceyoIcGray","M12 21a9 9 0 100-18 9 9 0 000 18zM9 10h.01M15 10h.01M8 15a5 5 0 008 0"],'
    +'Voice:["ceyoIcGray","M12 3a3 3 0 013 3v5a3 3 0 01-6 0V6a3 3 0 013-3zM5 11a7 7 0 0014 0M12 18v3"],'
    +'Speed:["ceyoIcGray","M4 14a8 8 0 1116 0M12 14l4-4M4 18h16"],'
    +'Usage:["ceyoIcBare ceyoIcRocket",ROCKET29],'
    +'"Manage subscription":["ceyoIcGray","M4 7h16v10H4zM4 10h16"],Storage:["ceyoIcGray","M4 6h16v12H4zM4 10h16"],Vault:["ceyoIcGray","M5 11h14v9H5zM8 11V8a4 4 0 018 0v3"],'
    +'"Gift cards":["ceyoIcGray","M4 11h16v9H4zM12 11v9M3.5 7h17v4h-17z"],Appearance:["ceyoIcGray","M12 21a9 9 0 100-18 9 9 0 000 18zM12 3v18"],'
    +'Language:["ceyoIcGray","M4 6h9M8.5 4v2c0 4-2.5 7-5 9M6 8c1.5 3 4 5.5 7 7M13 20l4-9 4 9M14.5 16h5"],'
    +'"Data sharing":["ceyoIcGray","M12 3l7 3v6c0 4-3 7-7 9-4-2-7-5-7-9V6z"],"AI Permissions":["ceyoIcGray","M12 3l7 3v6c0 4-3 7-7 9-4-2-7-5-7-9V6zM9 12l2 2 4-4"],'
    +'Permissions:["ceyoIcGray","M12 3l7 3v6c0 4-3 7-7 9-4-2-7-5-7-9V6zM9 12l2 2 4-4"],"Time Zone":["ceyoIcGray","M12 21a9 9 0 100-18 9 9 0 000 18zM12 7v5l3 2"],'
    +'"Agent Computer":["ceyoIcGray","M4 5h16v11H4zM9 20h6M12 16v4"],Computer:["ceyoIcGray","M4 5h16v11H4zM9 20h6M12 16v4"],'
    +'"Manage your devices":["ceyoIcGray","M7 3h10v18H7zM11 18h2"],Devices:["ceyoIcGray","M7 3h10v18H7zM11 18h2"],'
    +'"Import Memory":["ceyoIcGray","M12 4v10M8 10l4 4 4-4M5 20h14"],"Phone calls":["ceyoIcGray","M6 3h4l2 5-2.5 1.5a12 12 0 005 5L16 12l5 2v4a2 2 0 01-2 2A17 17 0 014 5a2 2 0 012-2z"],'
    +'"Connect apps":["ceyoIcGray","M9 4H5v5h4zM19 4h-4v5h4zM9 15H5v5h4zM19 15h-4v5h4zM9 6.5h6M7 9v6M17 9v6M9 17.5h6"],'
    +'"Telegram Community":["ceyoIcGray","M21 4L3 11l6 2 2 6 4-5 5 3z"],"X Community":["ceyoIcGray","M5 4l14 16M19 4L5 20"],'
    +'"Help Center":["ceyoIcGray","M12 21a9 9 0 100-18 9 9 0 000 18zM9.5 9a2.5 2.5 0 115 0c0 2-2.5 2-2.5 4M12 17h.01"],'
    +'"About Ceyo":["ceyoIcGray","M12 21a9 9 0 100-18 9 9 0 000 18zM12 11v6M12 7h.01"],Contact:["ceyoIcGray","M4 6h16v12H4zM4 7l8 6 8-6"],'
    +'"Privacy Policy":["ceyoIcGray","M7 3h7l4 4v14H7zM14 3v4h4"],"Terms of Service":["ceyoIcGray","M7 3h7l4 4v14H7zM14 3v4h4"],'
    +'"Subscription Terms":["ceyoIcGray","M7 3h7l4 4v14H7zM14 3v4h4"],"Cookies & Local Storage":["ceyoIcGray","M7 3h7l4 4v14H7zM14 3v4h4"],'
    +'Security:["ceyoIcGray","M12 3l7 3v6c0 4-3 7-7 9-4-2-7-5-7-9V6z"],"Report content":["ceyoIcGray","M5 21V4h11l-2 4 2 4H5"],'
    +'"Send Feedback":["ceyoIcGray","M4 6h16v12H4zM4 7l8 6 8-6"],"Sign out":["ceyoIcGray","M9 5H5v14h4M16 8l4 4-4 4M20 12H9"],'
    +'Account:["ceyoIcGray","M12 12a4 4 0 100-8 4 4 0 000 8zM4 21c1-4 4-6 8-6s7 2 8 6"],Library:["ceyoIcGray","M5 4h4v16H5zM11 4h4v16h-4zM17 5l3 1-4 15-3-1z"],'
    +'Routines:["ceyoIcGray","M12 21a9 9 0 100-18 9 9 0 000 18zM12 7v5l3 2"],Skills:["ceyoIcGray","M5 4h14v16H5zM9 8h6M9 12h6"],'
    +'Notifications:["ceyoIcGray","M6 16v-5a6 6 0 0112 0v5l1.5 3h-15zM10 21a2 2 0 004 0"],Passkeys:["ceyoIcGray","M14 10a4 4 0 104 4c2 0 2-1 2-1v-2h-3v-2h-3zM5 19l6-6"],'
    +'Haptics:["ceyoIcGray","M4 12h4l2-6 4 12 2-6h4"],"Phone settings":["ceyoIcGray","M7 3h10v18H7zM11 18h2"],General:["ceyoIcGray","M5 7h14M5 12h14M5 17h14"],Keyboard:["ceyoIcGray","M3 7h18v10H3zM7 11h.01M11 11h.01M15 11h.01M7 15h10"],"TON wallet":["ceyoIcGray","M4 7h16v10H4zM16 12h.01"],Wallet:["ceyoIcGray","M4 7h16v10H4zM16 12h.01"],"الإحالة — اربح 50٪":["ceyoIcGray","M12 3v18M7 8c0-2 10-2 10 1 0 4-10 2-10 6 0 3 10 3 10 1"],"احصل على اشتراك مجاني":["ceyoIcGift","M4 11h16v9H4zM12 11v9M3.5 7h17v4h-17z"]};'
    +'function label29(row){var g=row.querySelector(".grow");if(!g)return "";var t="";for(var i=0;i<g.childNodes.length;i++){var n=g.childNodes[i];if(n.nodeType===3){t=n.textContent;break}if(n.classList&&n.classList.contains("sub"))break;t=n.textContent||"";if(t.trim())break}return t.trim()}'
    +'var SET29={settings:1,appearance:1,language:1,usage:1,accountSettings:1,subscription:1,permissions:1,timezone:1,devices:1,deviceDetail:1,importMemory:1,vault:1,vaultDetail:1,passkeys:1,botComputer:1,feedback:1,legal:1,whatsNew:1,helpCenter:1,dataSharing:1,manageUsage:1,autoTopup:1,gift:1,earn:1,freeSub:1,invite:1,payout:1,notif:1,content:1};'
    +'window.__ceyoFixIcons=function(){if(window.__ceyoIcBusy)return;window.__ceyoIcBusy=1;if(window.__ceyoIcObs)window.__ceyoIcObs.disconnect();try{var __scr="";try{__scr=(cur()||{}).screen||""}catch(e){}var __isSet=!!SET29[__scr];if(__isSet){document.querySelectorAll("#phone .rowIcon,#phone .extIc").forEach(function(ic){ic.remove()});document.querySelectorAll("#phone .row").forEach(function(row){row.querySelectorAll(":scope > span").forEach(function(sp){if(!sp.classList.contains("grow")&&!sp.classList.contains("val")&&!sp.classList.contains("hw")&&sp.querySelector("svg"))sp.remove()})})}document.querySelectorAll("#phone .row").forEach(function(row){'
    +'var label=label29(row);if(/texting/i.test(label)||label==="المراسلة"||/texting|settings-phone/.test(row.getAttribute("onclick")||"")){row.remove();return}if(label==="Appearance"){var v=row.querySelector(".val");var th=(window.S&&S.theme)||localStorage.getItem("megsy_theme")||"dark";if(v){var thv=th==="dark"?"Dark":th==="light"?"Light":"System";if(v.textContent!==thv)v.textContent=thv}}var spec=__isSet?null:FIN29[label];if(__isSet){row.querySelectorAll(".rowIcon").forEach(function(ic){ic.remove()});return}'
    +'if(!spec&&label==="Upgrade to Plus"&&/Keep your Bots/.test(row.textContent||""))spec=["ceyoIcBare ceyoIcRocket",ROCKET29];'
    +'if(label==="Delete account")row.classList.add("ceyoDanger");'
    +'if(spec){row.querySelectorAll(":scope > span").forEach(function(sp){if(!sp.classList.contains("grow")&&!sp.classList.contains("val")&&!sp.classList.contains("rowIcon")&&!sp.classList.contains("hw")&&sp.querySelector("svg"))sp.remove()})}'
    +'var icons=row.querySelectorAll(".rowIcon");'
    +'if(!spec){var oc=(row.getAttribute("onclick")||"")+label;if(/usage|plans|upgrade/i.test(oc))spec=["ceyoIcBare ceyoIcRocket",ROCKET29];else if(/gift|earn|referral|freeSub/i.test(oc))spec=FIN29["Gift cards"];else if(/connect|apps/i.test(oc))spec=FIN29["Connect apps"];else if(/account|profile/i.test(oc))spec=FIN29.Account;else if(row.closest&&row.closest(".accountSheet,.card")&&label&&!/^(Dark|Light|System|Follow System|Black|Bot color|Classic|Emerald|Telegram blue|Cyber violet|Ember sunset)$/.test(label))spec=["ceyoIcGray","M5 12h14M13 6l6 6-6 6"]}'
    +'if(!spec){icons.forEach(function(ic){if(ic.classList.contains("ceyoIcFinal"))ic.classList.remove("ceyoIcFinal")});return}'
    +'var ic=icons[0];'
    +'if(!ic){ic=document.createElement("span");ic.className="rowIcon";ic.setAttribute("aria-hidden","true");row.insertBefore(ic,row.firstChild)}'
    +'for(var i=1;i<icons.length;i++)icons[i].remove();'
    +'var want="rowIcon v28ic ceyoIcFinal "+spec[0];'
    +'if(ic.className!==want){ic.className=want;ic.removeAttribute("style");ic.textContent="";var svg=document.createElementNS("http://www.w3.org/2000/svg","svg");svg.setAttribute("viewBox","0 0 24 24");svg.setAttribute("fill","none");svg.setAttribute("stroke","currentColor");svg.setAttribute("stroke-width","1.8");svg.setAttribute("stroke-linecap","round");svg.setAttribute("stroke-linejoin","round");svg.setAttribute("aria-hidden","true");var pa=document.createElementNS("http://www.w3.org/2000/svg","path");pa.setAttribute("d",spec[1]);svg.appendChild(pa);ic.appendChild(svg)}'
    +'});}finally{window.__ceyoIcBusy=0;if(window.__ceyoIcObs)window.__ceyoIcObs.observe(document.documentElement,{childList:true,subtree:true})}};'
    +'var _r29=render;render=function(anim){_r29(anim);window.__ceyoFixIcons()};'
    +'window.__ceyoIcObs=new MutationObserver(function(){if(window.__ceyoIcQueued)return;window.__ceyoIcQueued=1;requestAnimationFrame(function(){window.__ceyoIcQueued=0;window.__ceyoFixIcons()})});window.__ceyoIcObs.observe(document.documentElement,{childList:true,subtree:true});'
    +'window.__ceyoFixIcons()}');app.eval(app.__ceyoIconCode)}catch(e){try{app.__ceyoIconErr=String(e&&e.stack||e)}catch(_){}}
  // Create Bot: approved old design EXACTLY (Hamza Dec 27: page was
  // ruined by a custom bridge form). Reuse sheetCreate's own body —
  // live blob hero, name field, shape/color grids, persona, Create —
  // under a page head. Edit Bot keeps the file's scrEditBot full page
  // untouched; its avatar tap opens sheetCreate(editId) as a sheet.
  try{var screensC=ev('SCREENS');if(screensC){
    screensC.createBot=function(){
      var body='';try{body=String(ev('sheetCreate(null)')||'')}catch(e){}
      body=body.replace(/<div class=\"sheetHead\">(?:<button[\\s\\S]*?<\\/button>)?(?:<div class=\"title\">[\\s\\S]*?<\\/div>)?<\\/div>/,'').split('closeSheet();').join('');
      // Hamza Dec 27: create-Bot is good, keep OUR live Bots, remove
      // the last box at the bottom (the Persona / "what is this Bot
      // for" textarea). Persona stays editable later in Edit Bot;
      // creating needs only our Bot shape/color + name.
      var __pf=body.indexOf('<div class="createPersona">');var __cf=body.indexOf('<div class="createFoot">');if(__pf>=0&&__cf>__pf)body=body.slice(0,__pf)+body.slice(__cf);
      try{ev('createState.persona=""')}catch(e){}
      if(!body)body='<div class="note">Create Bot is not available right now.</div>';
      return '<div style="background:var(--bg);color:var(--text);min-height:100%;padding-bottom:38px">'
        +'<div class="pageHead"><button class="circle" aria-label="Back" onclick="back()"><svg width="11" height="18" viewBox="0 0 12 20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M10 2L2 10l8 8"/></svg></button><div class="pageTitle">New Bot</div><span class="v25spacer"></span></div>'
        +body+'</div>';
    };
  }}catch(e){}
  // Plus/attach menus: real items only, toggle + outside-tap + back
  // close (overlayNow/menuState already owns back). Attach uses the
  // bridge's real file picker; home + creates a real Bot/Group.
  app.attachMenu=function(e,id){
    if(ev('menuState')){ev('closeMenu()');return}
    ev('showMenu')(e,[
      {label:'Photo or video',fn:"closeMenu();pickAttach('"+id+"','media')"},
      {label:'Take photo',fn:"closeMenu();pickAttach('"+id+"','camera')"},
      {label:'Choose file',fn:"closeMenu();pickAttach('"+id+"','file')"}
    ],false,e&&e.currentTarget);
  };
  app.plusMenu=function(e){
    if(ev('menuState')){ev('closeMenu()');return}
    ev('showMenu')(e,[
      {label:'New Bot',fn:"closeMenu();openSheet('create')"},
      {label:'New Group Chat',fn:"closeMenu();nav('group')"}
    ],false,e&&e.currentTarget);
  };
  // Integrations: Hamza approved the redesign preview (Dec 27) minus
  // the small dot icons. This replaces the file's connect/appDetail
  // screens (hard-coded 12 apps, fake "Because you use Cloudflare",
  // count seeded at 4) with the approved compact design wired to the
  // real Composio catalogue/logos/accounts via the parent. Connected
  // means a real ACTIVE account only; no dot indicators anywhere.
  var INT_CATS=['All','Connected','Productivity','Social','Media','Developer','Finance','Business'];
  var intSt={apps:null,accounts:{},perms:{},error:'',loading:false,cat:'All',q:'',limit:60,detail:'',oauth:null,busy:''};
  function intEsc(v){return String(v||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;')}
  function intApp(slug){return (intSt.apps||[]).filter(function(a){return a.slug===slug})[0]||null}
  function intDesc(a){var k=String(a.slug||a.name||'').toLowerCase().replace(/[^a-z0-9]/g,'');
    var m={gmail:'Email inbox access',googlecalendar:'Calendar events access',googledrive:'Files documents access',googlesheets:'Spreadsheets data access',googledocs:'Documents editing access',googleslides:'Presentations slides access',googlemeet:'Meetings calls access',slack:'Team messages access',github:'Code repositories access',gitlab:'Code repositories access',notion:'Notes pages access',stripe:'Payments billing access',shopify:'Store orders access',instagram:'Posts messages access',facebook:'Pages posts access',twitter:'Posts account access',x:'Posts account access',youtube:'Videos channel access',telegram:'Chats messages access',whatsapp:'Chats messages access',discord:'Servers messages access',zoom:'Meetings recordings access',dropbox:'Files folders access',airtable:'Tables records access',hubspot:'CRM contacts access',salesforce:'CRM records access',linear:'Issues projects access',jira:'Issues projects access',figma:'Design files access',canva:'Designs exports access',wordpress:'Sites posts access',mailchimp:'Email campaigns access',calendly:'Scheduling links access',todoist:'Tasks lists access',trello:'Boards cards access',asana:'Tasks projects access',clickup:'Tasks projects access',monday:'Boards projects access',zendesk:'Support tickets access',intercom:'Customer messages access',quickbooks:'Accounting invoices access',xero:'Accounting invoices access',paypal:'Payments account access',linkedin:'Profile posts access',tiktok:'Videos account access',spotify:'Music playlists access',reddit:'Communities posts access',pinterest:'Boards pins access',twitch:'Streams channel access',outlook:'Email calendar access',microsoftteams:'Team messages access',onedrive:'Files folders access',box:'Files folders access',sheets:'Spreadsheets data access',calendar:'Calendar events access',drive:'Files documents access',docs:'Documents editing access'};
    if(m[k])return m[k];
    var c=String(a.cat||'Business');return c+' app connection'}
  function intConnected(a){return !!((intSt.accounts[a.slug]||[]).length)}
  function intTile(a,big){var letter=intEsc((a.name||'?').trim().charAt(0).toUpperCase()||'?');
    var sz=big?52:36,isz=big?40:28;return '<span class="cxIntTile'+(big?' cxIntTileBig':'')+'" style="width:'+sz+'px;height:'+sz+'px;flex:none;display:grid;place-items:center;overflow:hidden;border-radius:'+(big?14:10)+'px;background:#f5f5f7;position:relative"><span class="cxIntLetter" style="position:absolute">'+letter+'</span>'+(a.logo?'<img src="'+intEsc(a.logo)+'" alt="" width="'+isz+'" height="'+isz+'" style="width:'+isz+'px;height:'+isz+'px;object-fit:contain;display:block;position:relative" loading="lazy" onerror="this.remove()" onload="if(this.naturalWidth<2)this.remove()">':'')+'</span>'}
  function intRow(a){var on=intConnected(a);var busy=intSt.busy===a.slug;
    return '<div class="cxIntRow" style="display:flex;align-items:center;gap:11px;min-height:56px;padding:8px 14px;box-sizing:border-box" role="button" tabindex="0" aria-label="'+intEsc(a.name)+(on?', connected':'')+'" onclick="__intOpen(\\''+a.slug+'\\')">'
    +intTile(a)+'<span class="cxIntGrow"><span class="cxIntName">'+intEsc(a.name)+'</span><span class="cxIntDesc">'+intEsc(intDesc(a))+'</span></span>'
    +(a.available===false?'<span class="cxIntBtn cxIntDone">Unavailable</span>'
      :'<button type="button" class="cxIntBtn'+(on?' cxIntDone':'')+'" '+(busy?'disabled':'')+' onclick="event.stopPropagation();__intBtn(\\''+a.slug+'\\')">'+(busy?'Working':on?'Connected':'Connect')+'</button>')
    +'</div>'}
  function intListHtml(){
    if(intSt.apps===null)return '<div class="cxIntEmpty">Loading apps</div>';
    var q=intSt.q.trim().toLowerCase();
    var list=intSt.apps.filter(function(a){return !q||(a.name+' '+a.desc+' '+a.slug+' '+a.cat).toLowerCase().indexOf(q)>=0});
    var html=intSt.error?'<div class="cxIntNote">'+intEsc(intSt.error)+'</div>':'';
    var card=function(apps){return '<div class="cxIntCard">'+apps.map(intRow).join('')+'</div>'};
    if(intSt.cat==='All'&&!q){
      var conn=list.filter(intConnected);
      if(conn.length)html+='<div class="cxIntSec">Connected</div>'+card(conn);
      INT_CATS.slice(2).forEach(function(c){
        var g=list.filter(function(a){return a.cat===c&&!intConnected(a)});
        if(!g.length)return;
        html+='<div class="cxIntSec">'+c+'</div>'+card(g.slice(0,8));
        if(g.length>8)html+='<button type="button" class="cxIntMore" onclick="__intCat(\\''+c+'\\')">Show all '+g.length+' '+c+' apps</button>';
      });
      if(!conn.length&&html=== (intSt.error?html:''))html+='<div class="cxIntEmpty">No apps available right now.</div>';
      return html;
    }
    var view=intSt.cat==='Connected'?list.filter(intConnected):intSt.cat==='All'?list:list.filter(function(a){return a.cat===intSt.cat});
    if(!view.length)return html+'<div class="cxIntEmpty">'+(intSt.cat==='Connected'&&!q?'No connected apps yet.':'No apps match &quot;'+intEsc(intSt.q)+'&quot;.')+'</div>';
    html+='<div class="cxIntSec">'+(q?'Results':intSt.cat)+'</div>'+card(view.slice(0,intSt.limit));
    if(view.length>intSt.limit)html+='<button type="button" class="cxIntMore" onclick="__intMore()">Show more</button>';
    return html;
  }
  function intChipsHtml(){var n=Object.keys(intSt.accounts).filter(function(k){return (intSt.accounts[k]||[]).length}).length;
    return INT_CATS.map(function(c){return '<button type="button" class="cxIntChip'+(c===intSt.cat?' cxIntChipOn':'')+'" onclick="__intCat(\\''+c+'\\')">'+c+(c==='Connected'&&n?' '+n:'')+'</button>'}).join('')}
  function intSheetHtml(){
    var a=intApp(intSt.detail);if(!a)return '';
    var accts=intSt.accounts[a.slug]||[];var on=accts.length>0;var busy=intSt.busy===a.slug;var body='';
    if(intSt.oauth&&intSt.oauth.slug===a.slug){
      body='<p class="cxIntSheetP">This app needs your own developer app credentials. They go straight to the provider and are never stored here.</p>'
      +(intSt.oauth.docsUrl?'<p class="cxIntSheetP"><a href="'+intEsc(intSt.oauth.docsUrl)+'" target="_blank" rel="noreferrer">How to create them</a></p>':'')
      +'<label class="cxIntLab">Client ID<input id="intClientId" autocomplete="off" class="cxIntInp"></label>'
      +'<label class="cxIntLab">Client Secret<input id="intClientSecret" type="password" autocomplete="off" class="cxIntInp"></label>'
      +'<button type="button" class="cxIntBig" '+(busy?'disabled':'')+' onclick="__intOAuthSubmit()">'+(busy?'Working':'Connect '+intEsc(a.name))+'</button>';
    }else if(on){
      body='<p class="cxIntSheetP">'+intEsc(intDesc(a))+'</p>'
      +accts.map(function(ac){return '<div class="cxIntAcct"><span class="cxIntGrow">'+intEsc(ac.label||'Connected account')+'</span><button type="button" class="cxIntBtn cxIntDanger" '+(busy?'disabled':'')+' onclick="__intDisconnect(\\''+a.slug+'\\',\\''+String(ac.id).replace(/'/g,'')+'\\')">Disconnect</button></div>'}).join('')
      +['read','write','background'].map(function(k){var v=((intSt.perms[a.slug]||{})[k])||'ask';var lab=v==='allow'?'Always allow':v==='deny'?'Never':'Ask first';return '<div class="cxIntAcct"><span class="cxIntGrow">'+k.charAt(0).toUpperCase()+k.slice(1)+' permission</span><button type="button" class="cxIntBtn" onclick="__intPerm(\\''+a.slug+'\\',\\''+k+'\\',\\''+v+'\\')">'+lab+'</button></div>'}).join('')
      +'<button type="button" class="cxIntBig cxIntBigGhost" '+(busy?'disabled':'')+' onclick="__intConnect(\\''+a.slug+'\\')">Add another account</button>';
    }else{
      body='<p class="cxIntSheetP">'+intEsc(intDesc(a))+'</p>'
      +(a.available===false?'<button type="button" class="cxIntBig" disabled>Unavailable</button>'
        :'<button type="button" class="cxIntBig" '+(busy?'disabled':'')+' onclick="__intConnect(\\''+a.slug+'\\')">'+(busy?'Working':'Connect '+intEsc(a.name))+'</button>');
    }
    return '<div class="cxIntScrim" onclick="if(event.target===this)__intClose()"><div class="cxIntSheet" role="dialog" aria-label="'+intEsc(a.name)+'"><div class="cxIntGrab"></div>'+intTile(a,true)+'<h3>'+intEsc(a.name)+'</h3>'+body+'<button type="button" class="cxIntCancel" onclick="__intClose()">Cancel</button></div></div>';
  }
  function intPage(detailKey){
    if(detailKey){var found=(intSt.apps||[]).filter(function(a){return a.slug===detailKey||a.name.toLowerCase()===String(detailKey).toLowerCase()})[0];if(found)intSt.detail=found.slug}
    if(intSt.apps===null&&!intSt.loading){intSt.loading=true;post({action:'integrationsLoad'})}
    return '<div class="cxInt">'
    +'<div class="cxIntTop"><div class="cxIntHead"><button type="button" class="cxIntCircle" aria-label="Back" onclick="__intBack()"><svg width="11" height="18" viewBox="0 0 12 20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M10 2L2 10l8 8"/></svg></button><span class="cxIntSpacer"></span></div>'
    +'<label class="cxIntSearch"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><input id="intQ" placeholder="Search apps" aria-label="Search apps" value="'+intEsc(intSt.q)+'" oninput="__intSearch(this.value)"></label>'
    +'<div class="cxIntChips" id="intChips">'+intChipsHtml()+'</div></div>'
    +'<div class="cxIntList" id="intList">'+intListHtml()+'</div>'
    +'<div id="intSheet">'+intSheetHtml()+'</div></div>';
  }
  function intRefreshList(){var l=app.document.getElementById('intList');if(l)l.innerHTML=intListHtml();var c=app.document.getElementById('intChips');if(c)c.innerHTML=intChipsHtml();var s=app.document.getElementById('intSheet');if(s)s.innerHTML=intSheetHtml()}
  app.__intSearch=function(v){intSt.q=String(v||'');intSt.limit=60;intRefreshList()};
  app.__intCat=function(c){intSt.cat=c;intSt.limit=60;intRefreshList()};
  app.__intMore=function(){intSt.limit+=60;intRefreshList()};
  app.__intOpen=function(slug){intSt.detail=slug;intSt.oauth=null;intRefreshList()};
  app.__intClose=function(){intSt.detail='';intSt.oauth=null;intRefreshList()};
  app.__intPerm=function(slug,kind,cur){var next=cur==='ask'?'allow':cur==='allow'?'deny':'ask';intSt.perms[slug]=intSt.perms[slug]||{};intSt.perms[slug][kind]=next;intRefreshList();post({action:'toolPermSet',app:slug,kind:kind,mode:next==='allow'?'Always allow':next==='deny'?'Never':'Ask first'})};
  app.__intBack=function(){if(intSt.detail){app.__intClose()}else ev('back()')};
  app.__intBtn=function(slug){var a=intApp(slug);if(!a)return;if(intConnected(a))app.__intOpen(slug);else app.__intConnect(slug)};
  app.__intConnect=function(slug){if(intSt.busy)return;intSt.busy=slug;intRefreshList();post({action:'connectApp',app:slug});setTimeout(function(){if(intSt.busy===slug){intSt.busy='';intRefreshList();ev('toast("Connection did not start. Try again.")')}},20000)};
  app.__intDisconnect=function(slug,accountId){if(intSt.busy)return;intSt.busy=slug;intRefreshList();post({action:'disconnectApp',app:slug,accountId:accountId||''})};
  app.__intOAuthSubmit=function(){var idEl=app.document.getElementById('intClientId');var secEl=app.document.getElementById('intClientSecret');var cid=idEl?idEl.value.trim():'';var sec=secEl?secEl.value.trim():'';if(!cid||!sec){ev('toast("Enter both the Client ID and Client Secret")');return}if(secEl)secEl.value='';intSt.busy=intSt.detail;intRefreshList();post({action:'connectOAuthApp',app:intSt.detail,clientId:cid,clientSecret:sec})};
  app.__intData=function(d){intSt.loading=false;if(d){if(d.apps)intSt.apps=d.apps;if(d.accounts)intSt.accounts=d.accounts;if(d.perms)intSt.perms=d.perms;if(d.error!==undefined)intSt.error=d.error||'';if(d.busy!==undefined)intSt.busy=d.busy||'';if(d.oauth!==undefined){intSt.oauth=d.oauth;if(d.oauth&&d.oauth.slug)intSt.detail=d.oauth.slug}}
    try{var conn={};Object.keys(intSt.accounts).forEach(function(k){if((intSt.accounts[k]||[]).length)conn[k]=true});ev('S.connected='+JSON.stringify(conn)+';S.connectCount='+Object.keys(conn).length)}catch(e){}
    intRefreshList()};
  try{var screensI=ev('SCREENS');if(screensI){screensI.connect=function(){return intPage('')};screensI.appDetail=function(p){return intPage((p&&(p.slug||p.name))||'')}}}catch(e){}

  // Menu anchoring (Hamza screenshot): More submenu opened upward over
  // content/image. Anchor every .menuPop to the tapped element: below
  // it when it fits, above only when below does not, clamped fully
  // on-screen with internal scroll; z-index above cover imagery.
  // Stability (Hamza Dec 27: open menu moves suspiciously, all menus):
  // place each menu ONCE, from a snapshot of the anchor rect taken at
  // tap time, then freeze it. The old code re-ran placeMenu() on
  // every DOM mutation against the live anchor element: rerenders
  // moved/replaced the anchor (disconnected anchor => menu jumped to
  // screen centre), item removal changed the height and flipped the
  // menu above/below, and a pointerdown on a menu item made that
  // item the new anchor. None of that can move a placed menu now.
  try{
    var lastAnchor=null,lastAnchorRect=null,placedMenu=null;
    var snapAnchor=function(el){if(!el||!el.getBoundingClientRect)return null;var r=el.getBoundingClientRect();return{left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width,height:r.height}};
    app.document.addEventListener('pointerdown',function(e){if(e.target&&e.target.closest&&e.target.closest('.menuPop'))return;var t=e.target&&e.target.closest?e.target.closest('.row,.botRow,button'):null;if(t){lastAnchor=t;lastAnchorRect=snapAnchor(t)}},true);
    var placeMenu=function(center){var m=app.document.querySelector('.menuPop');if(!m){placedMenu=null;return}if(placedMenu===m)return;if(m.parentNode!==app.document.body)app.document.body.appendChild(m);m.classList.remove('center');m.style.transform='none';var vw=app.innerWidth,vh=app.innerHeight;var bar=app.document.querySelector('.bottomBar,.composerWrap');var reserve=bar?Math.max(0,vh-bar.getBoundingClientRect().top):0;var r=center?null:lastAnchorRect;var anchorInBar=!!(r&&bar&&r.bottom>bar.getBoundingClientRect().top);var limit=anchorInBar?vh-12:vh-reserve-12;var w=Math.min(m.offsetWidth||280,vw-24);m.style.maxHeight=Math.max(120,limit-12)+'px';var h=Math.min(m.scrollHeight||m.offsetHeight||300,limit-12);var x,y;if(r){x=r.left<vw/2?Math.max(12,Math.min(r.left,vw-w-12)):Math.max(12,Math.min(r.right-w,vw-w-12));y=r.bottom+6;if(y+h>limit)y=r.top-h-6;if(y<12)y=Math.max(12,limit-h)}else{x=Math.max(12,(vw-w)/2);y=Math.max(12,(limit-h)/2)}m.style.left=x+'px';m.style.top=y+'px';m.style.right='auto';m.style.bottom='auto';placedMenu=m};
    try{var _sm=ev('showMenu');if(typeof _sm==='function')app.showMenu=function(e,items,center,anchor){var __a=anchor||(e&&e.currentTarget);if(ev('menuState')&&__a&&app.__menuAnchor===__a){ev('closeMenu()');app.__menuAnchor=null;placedMenu=null;return}app.__menuAnchor=__a;items=(items||[]).filter(function(i){var l=String(i.label||'').trim();return l!=='New section'&&l.indexOf('Share as template')!==0});if(__a){lastAnchor=__a;lastAnchorRect=snapAnchor(__a)}var r=_sm(e,items,center,anchor);placedMenu=null;placeMenu(center);return r}}catch(e){}
    app.document.addEventListener('pointerdown',function(e){var m=app.document.querySelector('.menuPop');if(!m)return;if(e.target&&e.target.closest&&e.target.closest('.menuPop'))return;ev('closeMenu&&closeMenu()');placedMenu=null;e.stopPropagation();e.preventDefault()},true);
    app.document.addEventListener('keydown',function(e){if(e.key==='Escape'){ev('closeMenu&&closeMenu()');placedMenu=null}},true);
    app.document.addEventListener('scroll',function(e){if(e.target&&e.target.closest&&e.target.closest('.menuPop'))return;ev('closeMenu&&closeMenu()');placedMenu=null},true);
    // Viewport resize (rotation/emulator/keyboard): only clamp a
    // placed menu back on-screen; never re-anchor it.
    app.addEventListener('resize',function(){var m=placedMenu;if(!m||!m.isConnected)return;var vw=app.innerWidth,vh=app.innerHeight;var w=m.offsetWidth||280,h=m.offsetHeight||300;var x=parseFloat(m.style.left)||12,y=parseFloat(m.style.top)||12;var nx=Math.max(12,Math.min(x,vw-w-12)),ny=Math.max(12,Math.min(y,vh-h-12));if(nx!==x)m.style.left=nx+'px';if(ny!==y)m.style.top=ny+'px'});
    new MutationObserver(function(){placeMenu();
      try{var cs=app.document.querySelector('.chatScroll');if(cs){var near=cs.scrollHeight-cs.scrollTop-cs.clientHeight<220;var key=cs.childElementCount+':'+cs.scrollHeight;if(app.__chatKey!==key){app.__chatKey=key;if(near||!app.__chatInit){app.__chatInit=1;requestAnimationFrame(function(){cs.scrollTop=cs.scrollHeight})}}}}catch(e){}app.document.querySelectorAll('.menuPop .mItem').forEach(function(el){if((el.textContent||'').trim()==='New section')el.remove()});
      app.document.querySelectorAll('#botName,#editBotName,#nameInput,#renameInput').forEach(function(i){i.removeAttribute('maxlength')});
      var cur=null;try{cur=ev('cur()')}catch(e){}
      if(cur&&cur.screen==='editBot'&&!app.document.querySelector('#persona26')){var b=null;try{b=(ev('S.bots')||[]).filter(function(x){return x.id===cur.params.id})[0]}catch(e){}var host=app.document.querySelector('.screen');if(host&&b){var d=app.document.createElement('div');d.innerHTML='<div class="secLabel">Persona</div><div class="field"><textarea id="persona26" rows="3" maxlength="500" placeholder="How should this Bot work and sound?"></textarea></div>';host.appendChild(d);var ta=d.querySelector('textarea');if(ta)ta.value=b.persona||''}}
    }).observe(app.document.body,{childList:true,subtree:true});
    app.document.addEventListener('click',function(e){var t=e.target&&e.target.closest?e.target.closest('.row,button'):null;if(!t)return;var tx=(t.textContent||'').trim();var th=tx==='Dark'?'dark':tx==='Light'?'light':(tx==='System'||tx==='Follow System')?'system':null;if(th&&ev('cur()')&&ev('cur()').screen==='appearance'){try{localStorage.setItem('megsy_theme',th)}catch(err){}post({action:'themeSave',theme:th})}},true);
  }catch(e){}

  var origOpenSheet=app.openSheet;
  if(typeof origOpenSheet==='function')app.openSheet=function(name,params){
    if(name==='account'){ev('closeMenu&&closeMenu();closeDrawer&&closeDrawer()');app.nav('settings',params||{});return}
    if(name==='create'){ev('closeMenu&&closeMenu();closeDrawer&&closeDrawer()');app.nav('createBot',{});return}
    if(name==='edit'){var __cur=null;try{__cur=ev('cur()')}catch(e){}if(__cur&&__cur.screen==='editBot')return origOpenSheet(name,params);ev('closeMenu&&closeMenu();closeDrawer&&closeDrawer()');app.nav('editBot',params||{});return}
    if(SETTINGS_SUBS[name]){app.nav(name,params||{});return}
    return origOpenSheet(name,params);
  };
  // Back: close the topmost overlay first; otherwise traverse history
  // (popstate below pops/reconciles). At the root it is a no-op here —
  // Android hardware back is intercepted by the parent only while
  // depth>1 or an overlay is open, so root back still exits/goes home.
  app.back=function(){
    // Double-tap back must not pop two screens: history.back() is async
    // and the stack only reconciles on popstate.
    var now=Date.now();if(now<backBusyUntil)return;backBusyUntil=now+150;
    var ov=overlayNow();
    if(ov){closeOverlay(ov);postNav();setTimeout(postNav,280);return}
    if(stackNow().length>1){
      // A closing sheet must not make the file's popstate handler close
      // the sheet instead of popping the screen (double-tap back).
      ev('if(sheetState){sheetState=null;clearTimeout(sheetCloseTimer)}');
      try{app.history.back()}catch(e){
        ev('stack.pop();render("enterBack")');postNav();
      }
      return;
    }
    postNav();
  };
  // Appearance/language Back: settings is already under them in the
  // stack when they were opened from it, so a plain back lands there;
  // opened directly, the same back lands home. Never reopen a sheet.
  app.backToSettings17=function(){app.back()};
  app.addEventListener('popstate',function(e){
    backBusyUntil=0;
    var st=e.state||{};
    var target=typeof st.ceyoDepth==='number'?st.ceyoDepth:null;
    if(typeof st.ceyoIdx==='number')histIdx=st.ceyoIdx;
    if(collapsingHome){
      // Landed on the guard after delete/reset: push fresh home,
      // truncating every stale forward entry.
      collapsingHome=false;forwardStack=[];
      ev('stack=[{screen:"home",params:{}}];sheetState=null;render()');
      pushDepth();postNav();return;
    }
    if(st.ceyoGuard){
      // System back from the root. Overlay open: close it and stay.
      // Nothing open: traverse past the guard and really leave.
      var gov=overlayNow()||lastOverlay;
      if(gov||lastStack.length>1){
        if(gov)closeOverlay(gov);
        ev('stack='+JSON.stringify(lastStack.length?lastStack:[{screen:'home',params:{}}])+';render()');
        pushDepth();postNav();setTimeout(postNav,280);
      }else{
        try{app.history.back()}catch(err){}
      }
      return;
    }
    if(typeof st.ceyoGen==='number'&&st.ceyoGen!==ceyoGen){
      // Stale entry from before a delete/reset: collapse to the guard
      // and re-push home instead of replaying the deleted screen.
      collapsingHome=true;
      var steps=Math.max(0,histIdx-guardIdx);
      if(steps>0){try{app.history.go(-steps)}catch(err){collapsingHome=false;pushDepth();postNav()}}
      else{collapsingHome=false;pushDepth();postNav()}
      return;
    }
    // Live overlay wins over the snapshot (dialog opened inside the
    // MutationObserver debounce window still counts).
    var ov=overlayNow()||lastOverlay;
    if(ov){
      // Hardware/browser back with an overlay open: the file handler
      // closed menu/sheet (consuming the entry) or popped the screen
      // under a dialog/drawer/cx/emoji/sel. Restore stack + entry;
      // closing the overlay is the whole back step. A sheet under a
      // menu/dialog is restored; settings/appearance/language are
      // full pages in the stack, never sheets to reopen.
      var keepSheet=(ov!=='sheet:appearance'&&ov!=='sheet:language'&&ov.indexOf('sheet:')!==0)?lastSheet:null;
      ev('stack='+JSON.stringify(lastStack)+';sheetState='+(keepSheet?JSON.stringify(keepSheet):'null')+';render()');
      closeOverlay(ov);
      pushDepth();postNav();setTimeout(postNav,280);return;
    }
    if(target==null){
      // Entry created before the bridge wired (no ceyoDepth): treat as
      // one inner back step instead of eating the press.
      if(lastStack.length>1){
        var popped0=lastStack.slice(-1);forwardStack=popped0.concat(forwardStack);
        ev('stack='+JSON.stringify(lastStack.slice(0,-1))+';sheetState=null;render("enterBack")');
        pushDepth();
      }
      postNav();return;
    }
    if(target<lastStack.length){
      var popped=lastStack.slice(target);forwardStack=popped.concat(forwardStack);
      if(stackNow().length!==target)ev('stack='+JSON.stringify(lastStack.slice(0,target))+';sheetState=null;render("enterBack")');
      // Popping a settings sub lands on the settings page under it
      // (or home when it was opened directly) — nothing to reopen.
    }else if(target>lastStack.length){
      var add=forwardStack.splice(0,target-lastStack.length);
      if(add.length)ev('stack='+JSON.stringify(lastStack.concat(add))+';sheetState=null;render("enter")');
    }
    postNav();
  });
  // Keep overlay snapshot fresh for popstate + Android interception.
  ['openSheet','showMenu','openDrawer','dialog','v15Dialog','cxSheet19','showMsgMenu','showEmojiPicker'].forEach(function(name){
    var orig=app[name];if(typeof orig!=='function')return;
    app[name]=function(){var r=orig.apply(null,arguments);postNav();return r};
  });
  ['closeSheet','closeMenu','closeDrawer','closeDialog','closeCxSheet19','closeMsgMenu','closeEmoji18','closeSelToolbar18'].forEach(function(name){
    var orig=app[name];if(typeof orig!=='function')return;
    app[name]=function(){var r=orig.apply(null,arguments);postNav();setTimeout(postNav,280);return r};
  });
  // Dialogs are opened through a closure the bridge cannot wrap
  // (window.dialog is undefined; only v15Dialog is exposed), so watch
  // the DOM for overlay nodes to keep the snapshot honest.
  try{var navObsTimer=null;new app.MutationObserver(function(){
    if(navObsTimer)return;navObsTimer=setTimeout(function(){navObsTimer=null;
      fixDom();if(overlayNow()!==lastOverlay)postNav()},60);
  }).observe(app.document.documentElement,{childList:true,subtree:true})}catch(e){}
  // A menu/long-press click swallow must not eat a back/close tap, and
  // Escape is back (the file only handled menu/sheet/connect).
  app.addEventListener('click',function(e){
    var t=e.target&&e.target.closest?e.target.closest('button'):null;if(!t)return;
    var oc=t.getAttribute&&t.getAttribute('onclick')||'';
    if(oc==='back()'||oc==='closeSheet()'||oc==='closeDrawer()'||oc==='closeDialog()'||t.getAttribute('aria-label')==='Back'){
      ev('try{swallowNextClick=false}catch(err){}'); // resetting the press timer made every real tap read as a long-press and killed back/close clicks
    }
  },true);
  app.addEventListener('keydown',function(e){
    if(e.key!=='Escape')return;
    var tag=e.target&&e.target.tagName;
    if((tag==='INPUT'||tag==='TEXTAREA')&&!app.document.querySelector('#dialogWrap'))return;
    e.preventDefault();e.stopPropagation();app.back();
  },true);
  installGuard();
  // Value-property fills fire neither input nor mutation; poll only
  // while a create form is on screen so Create enables immediately.
  setInterval(function(){try{if(app.document.querySelector('.createBtn'))fixDom()}catch(e){}},300);
  app.endVoice=function(id){post({action:'voiceEnd',botId:id});ev('back()')};
  // --- Bot computer: honest screen over the real browser session ---
  // The file's scrComputer flips starting->live on a 1.6s timer and
  // draws a fake desktop with a fake Take-control toggle. Replace it:
  // only a verified live session (parent-checked) shows a screen, and
  // that screen is the real live view iframe.
  function escHtml(s){return String(s||'').replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
  function computerScreen(p){
    var b={};try{b=ev('bot('+JSON.stringify(p&&p.id)+')')||{}}catch(e){}
    var st=app.__realComputer||{status:'checking'};
    if(st.botId&&p&&st.botId!==p.id)st={status:'checking'};
    var center='';
    if(st.status==='live'&&st.liveUrl&&st.liveUrl.indexOf('https://')===0){
      center='<iframe title="Bot computer live view" src="'+escHtml(st.liveUrl)+'" style="width:100%;height:62dvh;border:0;border-radius:14px;background:#111"></iframe>'
        +'<div class="compNote">Live screen — tap inside it to take control for passwords, 2FA and CAPTCHAs.'
        +(st.expiresAt?' Session ends '+escHtml(new Date(st.expiresAt).toLocaleTimeString([],{hour:'numeric',minute:'2-digit'}))+'.':'')+'</div>';
    }else if(st.status==='live'){
      center='<div style="font-size:17px">Your Bot\\'s browser is running</div><div class="compNote">A live view is not available for this session. Your Bot keeps working; approvals still appear in chat.</div>'
        +'<button class="compRetry" onclick="compRetry()">Check again</button>';
    }else if(st.status==='idle'){
      center='<div style="font-size:17px">No computer session is running</div><div class="compNote">It starts when your Bot uses its browser during a task — then the real live screen appears here.</div>'
        +'<button class="compRetry" onclick="compRetry()">Check again</button>';
    }else if(st.status==='unavailable'){
      center='<div style="font-size:17px">Computer status is unavailable</div><div class="compNote">We could not verify the session just now. Nothing is shown rather than a simulated screen.</div>'
        +'<button class="compRetry" onclick="compRetry()">Try again</button>';
    }else{
      center='<div class="spinner" style="margin:0 auto 18px"></div><div style="font-size:17px">Checking your Bot\\'s computer…</div>';
    }
    return '<div class="computer"><div class="compHead"><button class="darkCircle" aria-label="Back" onclick="back()"><svg width="11" height="18" viewBox="0 0 12 20" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round"><path d="M10 2L2 10l8 8"/></svg></button>'
      +'<span style="flex:1;font-size:17px;font-weight:500">'+escHtml(b.name||'Bot')+'</span></div>'
      +'<div style="position:absolute;top:16%;left:16px;right:16px;text-align:center" id="compCenter16">'+center+'</div></div>';
  }
  app.scrComputer=computerScreen;
  try{var screens=ev('SCREENS');if(screens){screens.computer=computerScreen;
    // Bot's-computer settings: "Disk space: Normal" is invented; blank it.
    var origBotComputer=screens.botComputer;
    if(typeof origBotComputer==='function')screens.botComputer=function(p){return String(origBotComputer(p)).replace('>Normal<','>—<')};
  }}catch(e){}
  app.compRetry=function(){var id=ev('cur().params.id');app.__realComputer={status:'checking',botId:id};ev('render()');post({action:'computer',botId:id})};
  app.compPreviewState=function(){app.compRetry()};
  app.compToggleControl=function(){var f=app.document.querySelector('iframe[title="Bot computer live view"]');if(f){f.focus();ev('toast("You are in control — tap inside the live screen")')}else ev('toast("No live screen to control right now")')};

  // --- real wiring for every remaining preview control ---
  app.pickAttach=function(id,kind){var inp=app.document.createElement('input');inp.type='file';inp.multiple=true;if(kind==='media')inp.accept='image/*,video/*';if(kind==='camera'){inp.accept='image/*';inp.setAttribute('capture','environment')}inp.onchange=function(){app.__attachByBot=app.__attachByBot||{};app.__attachByBot[id]=app.__attachByBot[id]||[];var total=app.__attachByBot[id].reduce(function(n,a){return n+(a.size||0)},0);Array.prototype.forEach.call(inp.files,function(f){if(f.size>10*1024*1024||total+f.size>25*1024*1024){ev('toast("Attachment too large \u2014 10 MB per file, 25 MB total")');return}total+=f.size;var r=new FileReader();r.onload=function(){app.__attachByBot[id].push({name:f.name,mime:f.type,size:f.size,data:String(r.result)});ev('S.attachments=S.attachments||{};S.attachments['+JSON.stringify(id)+']=(S.attachments['+JSON.stringify(id)+']||[]).concat(['+JSON.stringify(f.name)+']);save();render()')};r.readAsDataURL(f)})};inp.click()};
  app.addAttach=function(x){app.pickAttach(ev('cur().params.id'),x==='Camera'?'camera':x==='Photo'?'media':'file')};
  // --- real approvals (agent_action_requests via parent) ---
  // The file's card is a hardcoded Gmail mock gated behind ?cards and its
  // detail screen invents the request; both are replaced here with the
  // user's actual pending rows (safe projection from the parent — the
  // executable payload never reaches this frame). A decision posts the
  // request id; the card clears only when the parent confirms the real
  // status, never optimistically, and there is no Undo: Allow/Deny claim
  // the stored action exactly once server-side.
  app.__approvalBusy=app.__approvalBusy||{};
  function approvalsFor(botId){var list=ev('S.approvals')||[];var bots=ev('S.bots')||[];var primary=(bots.filter(function(b){return b.primary})[0]||bots[0]||{}).id;
    return list.filter(function(a){return (a.botId||primary)===botId})}
  function approvalMins(a){var ms=Date.parse(a.expiresAt||'')-Date.now();return isFinite(ms)?Math.max(0,Math.round(ms/60000)):null}
  function approvalCard(a,botId){
    var busy=!!app.__approvalBusy[a.id];var mins=approvalMins(a);
    var head='<div class="chatCard" data-lp="approval" onclick="if(event.target.tagName!==\\'BUTTON\\')nav(\\'approvalDetail\\',{id:\\''+botId+'\\',approvalId:\\''+a.id+'\\'})">'
      +'<div class="cTitle">Ceyo needs permission</div>'
      +'<div class="cSub">'+escHtml(a.summary||a.action||'Approval needed')+(a.host?' · '+escHtml(a.host):a.app?' · '+escHtml(a.app):'')+'</div>';
    if(a.status==='running'||busy)return head+'<div class="cSub" style="margin-top:12px;font-weight:500;color:var(--text)">Working…</div></div>';
    return head+(mins!==null?'<div class="cSub" style="margin-top:6px">Expires in '+mins+' min</div>':'')
      +'<div class="approveBtns">'
      +'<button class="allow" onclick="event.stopPropagation();setApproval(\\'once\\',\\''+a.id+'\\')">Allow once</button>'
      +(a.allowAlways?'<button onclick="event.stopPropagation();setApproval(\\'always\\',\\''+a.id+'\\')">Always allow</button>':'')
      +'<button class="deny" onclick="event.stopPropagation();setApproval(\\'deny\\',\\''+a.id+'\\')">Deny</button></div></div>';
  }
  function approvalCardsHtml(botId){
    var list=approvalsFor(botId);
    if(!list.length)return ev('S.approvalsError')?'<div class="chatCard"><div class="cTitle">Approvals unavailable</div><div class="cSub">We could not check for pending approvals just now. Nothing was approved or denied — reopen this chat to retry.</div></div>':'';
    return list.map(function(a){return approvalCard(a,botId)}).join('');
  }
  app.setApproval=function(v,id){
    var botId=ev('cur().params.id');
    var list=approvalsFor(botId);
    var target=id?list.filter(function(a){return a.id===id})[0]:(list.filter(function(a){return a.status==='pending'})[0]);
    if(!target){ev('toast("No pending approval here — it may have expired or already been decided")');return}
    if(app.__approvalBusy[target.id])return;
    app.__approvalBusy[target.id]=true;ev('render()');
    post({action:'approval',value:v,approvalId:target.id,botId:botId});
  };
  // Replace the mock cards (?cards) and inject real cards into every chat.
  app.chatCards=function(b){return approvalCardsHtml(b&&b.id)};
  try{var screensA=ev('SCREENS');if(screensA){
    var origChat=screensA.chat;
    if(typeof origChat==='function')screensA.chat=function(p){
      var html=String(origChat(p));
      var cards=approvalCardsHtml(p&&p.id);
      if(!cards||html.indexOf('data-lp="approval"')>=0||html.indexOf('Approvals unavailable')>=0)return html;
      var slot=html.indexOf('<div id="typingSlot">');
      return slot>=0?html.slice(0,slot)+cards+html.slice(slot):html+cards;
    };
    screensA.approvalDetail=function(p){
      var list=approvalsFor(p&&p.id);
      var a=(p&&p.approvalId?list.filter(function(x){return x.id===p.approvalId})[0]:null)||list[0];
      var b={};try{b=ev('bot('+JSON.stringify(p&&p.id)+')')||{}}catch(e){}
      var head='<div><div class="pageHead"><button class="circle" aria-label="Back" onclick="back()"><svg width="11" height="18" viewBox="0 0 12 20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M10 2L2 10l8 8"/></svg></button><div class="pageTitle">Permission request</div></div>';
      if(!a)return head+'<div class="card" style="padding:6px 0"><div class="row"><span class="grow">No pending approval</span></div></div>'
        +'<div class="note">No approval is waiting. There is nothing waiting for your decision here. It may have expired (cards last 15 minutes) or already been decided.</div></div>';
      var mins=approvalMins(a);var busy=!!app.__approvalBusy[a.id]||a.status==='running';
      return head+'<div class="card" style="padding:6px 0">'
        +'<div class="row"><span class="grow">Bot</span><span class="val">'+escHtml(b.name||'Bot')+'</span></div>'
        +'<div class="row"><span class="grow">Action</span><span class="val">'+escHtml(a.action||a.summary||'')+'</span></div>'
        +'<div class="row"><span class="grow">'+(a.host?'Site':'App')+'</span><span class="val">'+escHtml(a.host||a.app||'')+'</span></div>'
        +(mins!==null?'<div class="row"><span class="grow">Expires</span><span class="val">in '+mins+' min</span></div>':'')
        +'</div>'
        +(a.detail&&a.detail!==a.summary?'<div class="note" style="word-break:break-word">'+escHtml(a.detail)+'</div>':'')
        +'<div class="note">Allow runs this exact action once. '+(a.allowAlways?'Always allow also saves the rule for this '+(a.host?'site':'app')+'; you can change it in Settings. ':'')+'Deny runs nothing. This cannot be undone after you decide.</div>'
        +(busy?'<div class="note">Working…</div>'
          :'<div style="padding:10px 17px"><div class="approveBtns">'
          +'<button class="allow" onclick="setApproval(\\'once\\',\\''+a.id+'\\');back()">Allow once</button>'
          +(a.allowAlways?'<button onclick="setApproval(\\'always\\',\\''+a.id+'\\');back()">Always allow</button>':'')
          +'<button class="deny" onclick="setApproval(\\'deny\\',\\''+a.id+'\\');back()">Deny</button></div></div>')
        +'</div>';
    };
  }}catch(e){}
  app.toggleMsgPin19=function(id,i){var m=ev('thread('+JSON.stringify(id)+')['+i+']');if(m&&m.id)post({action:'pin',messageId:m.id,pinned:!ev('!!(S.msgPins&&S.msgPins['+JSON.stringify(id+':')+'+'+JSON.stringify(String(m.id))+'])')});else ev('toast("That message is not available")');ev('closeCxSheet19&&closeCxSheet19()')};
  app.createRoutine26=function(botId){var name=(app.document.querySelector('#routineName26')||{}).value||'';var when=(app.document.querySelector('#routineWhen26')||{}).value||'';if(!name.trim()){ev('toast("Name the routine first")');return}post({action:'routineCreate',botId:botId,name:name.trim(),when:when})};
  app.runRoutineNow=function(i){var r=ev('S.routines['+i+']');if(r&&r.id)post({action:'routineRun',id:r.id,botId:r.botId,name:r.name});else ev('toast("That routine is not available")')};
  app.deleteRoutine=function(i){var r=ev('S.routines['+i+']');if(r&&r.id)post({action:'routineDelete',id:r.id});else ev('toast("That routine is not available")')};
  app.confirmDeleteRoutine=app.deleteRoutine;
  app.saveGroupEdit26=function(){var d=ev('groupEditDraft26');if(!d||!d.members||d.members.length<2){ev('toast("Pick at least two Bots")');return}if(!botNameOk(d.name)){ev('toast("Group name must be 3 words or fewer")');return}post({action:'groupEdit',id:d.id,name:String(d.name).trim(),memberIds:d.members});ev('groupEditDraft26=null;back()')};
  app.deleteGroup26=function(id){post({action:'groupDelete',id:id});resetHome()};
  app.confirmDeleteGroup26=function(id){app.deleteGroup26(id)};
  app.groupInstructions26=function(id){var cur='';try{cur=(ev('S.bots')||[]).filter(function(b){return b.id===id})[0].instructions||''}catch(e){}app.__groupInstrId=id;if(app.dialog){app.dialog('<h3>Instructions</h3><div class="field"><label>How this group should work</label><textarea id="groupInstr" rows="4" maxlength="1000"></textarea></div><div class="btns"><button class="cancel" onclick="closeDialog()">Cancel</button><button class="cont" onclick="saveGroupInstructions26()">Save</button></div>');var el=app.document.querySelector('#groupInstr');if(el)el.value=cur}else{var v=app.prompt('Group instructions',cur);if(v!=null)post({action:'groupInstructions',id:id,text:v})}};
  app.saveGroupInstructions26=function(id){id=id||app.__groupInstrId;var el=app.document.querySelector('#groupInstr');if(!el)return;post({action:'groupInstructions',id:id,text:el.value.trim()});ev('closeDialog()')};
  app.saveCustomSkill=function(id){var n=(app.document.querySelector('#csName')||{}).value||'',b=(app.document.querySelector('#csBody')||{}).value||'',w=(app.document.querySelector('#csWhen')||{}).value||'';if(!n.trim()||!b.trim()){ev('toast("Name and instructions are required")');return}var ed=ev('skillEditor');var prev=ed&&ed.index>=0?(ev('S.customSkills['+JSON.stringify(id)+']')||[])[ed.index]:null;if(prev&&prev.id)post({action:'skillEdit',id:prev.id,name:n,body:b,when:w});else post({action:'skillSave',botId:id,name:n,body:b,when:w});ev('skillEditor=null;render()')};
  app.toggleSkill18=function(id,i){var c=ev('(S.customSkills['+JSON.stringify(id)+']||[])['+i+']');if(c&&c.id){ev('S.customSkills['+JSON.stringify(id)+']['+i+'].on=S.customSkills['+JSON.stringify(id)+']['+i+'].on===false;save();render()');post({action:'skillToggle',id:c.id})}else ev('toast("That skill is not available")')};
  app.deleteSkill18=function(id,i){var c=ev('(S.customSkills['+JSON.stringify(id)+']||[])['+i+']');if(c&&c.id)post({action:'skillDelete',id:c.id});else ev('toast("That skill is not available")')};
  app.saveSkillDesc18=function(id,i){var c=ev('(S.customSkills['+JSON.stringify(id)+']||[])['+i+']');var el=app.document.querySelector('#skillDescInput');if(c&&c.id&&el)post({action:'skillDesc',id:c.id,text:el.value});else ev('toast("That skill is not available")');ev('closeDialog();render()')};
  app.deleteFile26=function(botId,name){var f=(ev('S.library['+JSON.stringify(botId)+']')||[]).filter(function(x){return x[0]===name})[0];if(!f||!f[2]){ev('toast("This file cannot be deleted here")');return}if(app.showMenu)ev('showMenu(null,[{label:"Delete this file?",danger:true,fn:"closeMenu();finishDeleteFile26('+JSON.stringify(botId)+','+JSON.stringify(name)+')"} ,{label:"Cancel",fn:"closeMenu()"}],true)');else app.finishDeleteFile26(botId,name)};
  app.finishDeleteFile26=function(botId,name){var f=(ev('S.library['+JSON.stringify(botId)+']')||[]).filter(function(x){return x[0]===name})[0];if(!f||!f[2]){ev('toast("This file cannot be deleted here")');return}post({action:'fileDelete',id:f[2],botId:botId});ev('back()')};
  app.deleteVault26=function(id){if(!id){ev('toast("This vault item cannot be deleted here")');return}if(app.confirm('Delete this vault item?')){post({action:'vaultDelete',id:id});ev('back()')}};
  app.deleteVaultItem=function(i){var x=ev('S.vaultItems['+i+']');if(!x||!x.id){ev('toast("This vault item cannot be deleted here")');return}post({action:'vaultDelete',id:x.id})};
  app.addVault26=function(){if(app.dialog){app.dialog('<h3>Add vault item</h3><div class="field"><label>Type</label><select id="vaultType26" class="selectField"><option>Logins</option><option>Payments</option><option>Contact info</option></select></div><div class="field"><label>Name</label><input id="vaultTitle26" maxlength="60" placeholder="e.g. GitHub"></div><div class="field"><label>Detail</label><input id="vaultSub26" maxlength="80" placeholder="Username, card last 4, or contact — no passwords"></div><div class="btns"><button class="cancel" onclick="closeDialog()">Cancel</button><button class="cont" onclick="finishVault26()">Add</button></div>')}else{var name=app.prompt('Vault item name');if(name)post({action:'vaultAdd',name:name,detail:app.prompt('Detail (label only, no password)')||''})}};
  app.addVaultDialog=app.addVault26;
  app.finishVault26=function(){var t=(app.document.querySelector('#vaultTitle26')||{}).value||'';if(!t.trim()){ev('toast("Name the item first")');return}var ty=(app.document.querySelector('#vaultType26')||{}).value||'Contact info';var d=(app.document.querySelector('#vaultSub26')||{}).value||'';post({action:'vaultAdd',name:t.trim(),detail:d.trim(),kind:ty});ev('closeDialog()')};
  app.finishAddVault=function(){var n=(app.document.querySelector('#vaultName')||{}).value||'';if(!n.trim()){ev('toast("Give it a name first")');return}var t=(app.document.querySelector('#vaultType')||{}).value||'contact';var d=(app.document.querySelector('#vaultDetail')||{}).value||'';post({action:'vaultAdd',name:n.trim(),detail:d.trim(),kind:t});ev('closeDialog()')};
  app.saveSecret=function(){var el=app.document.querySelector('#secretInput');var v=el?el.value.trim():'';if(!v){ev('toast("Paste a key first")');return}if(el)el.value='';post({action:'vaultSecretAdd',name:'API key',secret:v})};
  app.signOutDevice=function(i){var d=ev('S.devices['+i+']');post({action:'deviceSignOut',index:i,id:d&&d.id||null,current:!!(d&&d.this)});};
  app.signOutOthers=function(){post({action:'deviceSignOutOthers'})};
  app.signOutDevice26=function(i){var d=ev('S.devices['+i+']');if(!d){ev('toast("That device is not available")');return}post({action:'deviceSignOut',index:i,id:d.id||null,current:!!d.this})};
  app.saveEditBot=function(id){var d=ev('editDraft')||{};var pe=app.document.querySelector('#persona26');var name=String(d.name||'').trim();if(!name){ev('toast("Give your Bot a name")');return}if(!botNameOk(name)){ev('toast("Bot name must be 3 words or fewer")');return}post({action:'editBotFull',botId:id,name:name,persona:pe?pe.value.trim():null,voice:d.voice||null,speed:d.speed||null,language:d.language||null})};
  app.finishPermRule=function(kind){var el=app.document.querySelector('#permRuleText');var v=el?el.value.trim():'';if(!v){ev('toast("Describe the rule first")');return}post({action:'permRuleAdd',kind:kind,text:v});ev('closeDialog()')};
  app.removePermRule=function(kind,i){var r=ev('S.permRules['+JSON.stringify(kind)+']['+i+']');if(r)post({action:'permRuleRemove',kind:kind,text:r});else ev('toast("That rule is not available")')};
  app.toolPermMenu=function(e,key){var cur=ev('S.toolPerm['+JSON.stringify(key)+']')||'Ask first';if(app.showMenu)ev('showMenu(null,'+JSON.stringify(['Always allow','Ask first','Never'].map(function(v){return{label:(v===cur?'✓  ':'    ')+v,fn:'closeMenu();toolPermSet26('+JSON.stringify(key)+','+JSON.stringify(v)+')'}}))+',true)');};
  app.toolPermSet26=function(key,v){ev('S.toolPerm['+JSON.stringify(key)+']='+JSON.stringify(v)+';render()');post({action:'toolPermSet',app:key,mode:v})};
  app.resetComputerConfirm=function(){if(app.confirm('Reset computer? Files and sign-ins stay.'))post({action:'computerReset'})};
  app.eraseComputerConfirm=function(){if(app.confirm('Erase computer permanently? Files, browser sign-ins and paired computers are deleted.'))post({action:'computerErase'})};
  app.computerAction26=function(kind){if(kind==='erase')app.eraseComputerConfirm();else app.resetComputerConfirm()};
  // Passkeys: real WebAuthn in the parent frame, record stored server-side.
  app.addPasskeyDialog=function(){post({action:'passkeyAdd'})};
  app.finishAddPasskey=app.addPasskeyDialog;app.addPasskey26=app.addPasskeyDialog;
  app.deletePasskey=function(i){var k=ev('S.passkeys['+i+']');if(k&&k.id)post({action:'passkeyDelete',id:k.id});else ev('toast("That passkey is not available")')};
  // Texting: phone number is real (profiles.phone_e164, used for agent
  // calls); SMS/RCS and bot email have no provider — say so, never fake.
  app.linkPhoneDialog=function(){app.dialog('<h3>Link your phone</h3><p>Save your number so your Bots can call you. No text message is sent.</p><div class="field"><label>Phone number</label><input id="linkPhone" inputmode="tel" placeholder="+20 1xx xxx xxxx"></div><div class="btns"><button class="cancel" onclick="closeDialog()">Cancel</button><button class="cont" onclick="finishLinkPhone()">Save number</button></div>')};
  app.finishLinkPhone=function(){var el=app.document.querySelector('#linkPhone');var v=el?el.value.trim():'';if(v.replace(/\D/g,'').length<9){ev('toast("Enter your phone number")');return}post({action:'textingLink',phone:v});ev('closeDialog()')};
  app.unlinkPhone=function(){post({action:'textingUnlink'})};
  app.rcsDialog=function(){ev('toast("Texting by SMS/RCS is not available yet")')};
  app.botEmailDialog=function(){ev('toast("Bot email is not available yet")')};
  app.finishBotEmail=app.botEmailDialog;app.botEmail26=app.botEmailDialog;app.linkPhone26=app.linkPhoneDialog;app.finishLinkPhone26=function(){var el=app.document.querySelector('#phone26')||app.document.querySelector('#linkPhone');var v=el?el.value.trim():'';if(v.replace(/\D/g,'').length<9){ev('toast("Enter your phone number")');return}post({action:'textingLink',phone:v});ev('closeDialog()')};
  // Auto-review mode + auto top-up are inline onclick in the file;
  // intercept the taps and persist them for real in the parent.
  app.document.addEventListener('click',function(e){var t=e.target&&e.target.closest?e.target.closest('button'):null;if(!t)return;var label=(t.textContent||'');var scr=ev('cur().screen');
    if(t.id==='muteBtn')post({action:'voiceMute',muted:!ev('voiceMuted')});
  },true);
  app.copyRefLink26=function(){post({action:'referralLink'})};
  app.requestPayout26=function(){var dest=((app.document.querySelector('#payoutDest26')||{}).value||'').trim();var method=ev('S.payoutMethod')||'Vodafone Cash';var earned=(ev('S.earn')||{}).earned||0;if(earned<=0){ev('toast("Payouts open after your first referral earning")');return}if(!dest){ev('toast("Enter the payout destination")');return}post({action:'payoutRequest',dest:dest,method:method,earned:earned})};
  app.regenRefCode=function(){ev('toast("Your referral code does not change — copying your link instead")');post({action:'referralLink'})};
  app.finishImportMemory=function(){var el=app.document.querySelector('#importText');var v=el?el.value.trim():'';if(!v){ev('toast("Paste something to remember first")');return}post({action:'memoryImport',text:v})};
  app.deleteAccount26=function(){if(app.confirm('Delete your account permanently? This cannot be undone.'))post({action:'deleteAccount'})};
  app.deleteAccountConfirm=app.deleteAccount26;
  app.sendFeedback=function(){var el=app.document.querySelector('#fbText');var v=el?el.value.trim():'';if(!v){ev('toast("Write your feedback first")');return}post({action:'feedback',text:v})};
  app.endVoiceChat=function(id){app.endVoice(id)};app.minimizeVoice=function(){ev('back()')};
  // Record the actually-tapped message (data-lp="msg:<botId>:<index>")
  // and the long-press sheet target; Edit/Delete/Pin act on that message
  // only — never on the last message in the thread.
  function recordTap(el){try{var lp=el&&el.getAttribute&&el.getAttribute('data-lp');if(!lp||lp.indexOf('msg:')!==0)return;var rest=lp.slice(4);var cut=rest.lastIndexOf(':');var botId=rest.slice(0,cut),idx=+rest.slice(cut+1);var m=(ev('thread('+JSON.stringify(botId)+')')||[])[idx];if(m&&m.id)app.__tappedMsg={botId:botId,index:idx,id:m.id,text:m.text||'',from:m.from}}catch(e){}}
  ['pointerdown','contextmenu','click'].forEach(function(type){app.document.addEventListener(type,function(e){var el=e.target&&e.target.closest?e.target.closest('[data-lp^="msg:"]'):null;if(el)recordTap(el)},true)});
  // --- Home bot long-press menu: every item real + DB-persisted ---
  // The file's own handlers only mutated local state behind a 900ms
  // debounced prefs snapshot (lost on quick reload, silent on failure),
  // New section was a toast in one layer, and Rename never reached the
  // backend for groups. Intercept the menu here: apply locally for instant
  // UI, post an explicit action, parent persists immediately and toasts
  // only after the DB write; on failure it resyncs from the server.
  ['pointerdown','contextmenu'].forEach(function(type){app.document.addEventListener(type,function(e){var el=e.target&&e.target.closest?e.target.closest('[data-lp^="bot:"]'):null;if(el)app.__menuBotId=el.getAttribute('data-lp').slice(4)},true)});
  try{new MutationObserver(function(){app.document.querySelectorAll('.menuPop .mItem').forEach(function(el){if((el.textContent||'').trim()==='New section')el.remove()})}).observe(app.document.body,{childList:true,subtree:true})}catch(e){}
  function menuBot(){var id=app.__menuBotId;var b=(ev('S.bots')||[]).filter(function(x){return x.id===id})[0];return b||null}
  function persistMenu(op,extra){var b=menuBot();if(!b)return;var m={action:'botMenu',op:op,botId:b.id};if(extra)for(var k in extra)m[k]=extra[k];post(m)}
  app.__botMenuMore=function(e){var b=menuBot();if(!b)return;var muted=ev('S.profileNotif')&&ev('S.profileNotif['+JSON.stringify(b.id)+']')===false;
    var items=[{label:'Open chat',fn:"closeMenu();openBot('"+b.id+"')"}];
    if(!b.group)items.push({label:'Edit Bot',fn:"closeMenu();nav('editBot',{id:'"+b.id+"'})"});
    if(!b.primary)items.push({label:'Make primary',fn:"closeMenu();postPrimary('"+b.id+"')"});
    items.push({label:muted?'Unmute notifications':'Mute notifications',fn:"closeMenu();botMenuMute()"});
    items.push({label:'Copy ID',fn:"closeMenu();copyText('"+b.id+"','ID copied')"});
    if(!b.primary)items.push({label:b.group?'Delete group':'Delete',danger:true,fn:"closeMenu();botMenuDelete()"});
    ev('showMenu')(e,items,false,e&&e.currentTarget)};
  app.postPrimary=function(id){post({action:'makePrimary',botId:id})};
  app.botMenuMute=function(){var b=menuBot();if(!b)return;var cur=ev('S.profileNotif')||{};var on=cur[b.id]===false;ev('S.profileNotif=S.profileNotif||{};S.profileNotif['+JSON.stringify(b.id)+']='+JSON.stringify(on)+';save();render()');persistMenu('mute',{on:on})};
  app.botMenuDelete=function(){var b=menuBot();if(!b)return;if(app.confirm('Delete '+(b.name||'this Bot')+'? This cannot be undone.'))if(b.group)post({action:'groupDelete',id:b.id});else post({action:'deleteBot',botId:b.id})};
  app.botMenuRenameSave=function(){var b=menuBot();var el=app.document.querySelector('#renameInput');var v=el?el.value.trim():'';if(!b||!v){ev('toast("Give your Bot a name")');return}if(!botNameOk(v)){ev('toast("Bot name must be 3 words or fewer")');return}ev('closeDialog()');post({action:b.group?'groupRename':'editBot',botId:b.id,name:v})};
  app.document.addEventListener('click',function(e){
    var t=e.target&&e.target.closest?e.target.closest('.menuPop .mItem'):null;if(!t)return;
    var label=(t.textContent||'').trim().replace(/›$/,'').trim();
    var known=['Mark unread','Pin','Unpin','Rename','Rename group','Hide','Unhide','More'];
    if(known.indexOf(label)<0)return;
    var b=menuBot();if(!b)return;
    e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();
    if(label==='More'){app.__botMenuMore(e);return}
    ev('closeMenu()');
    if(label==='Mark unread'){b.unread=1;ev('save();render()');persistMenu('unread')}
    else if(label==='Pin'||label==='Unpin'){var on=label==='Pin';ev('S.pinned=S.pinned||{};S.pinned['+JSON.stringify(b.id)+']='+JSON.stringify(on)+';save();render()');persistMenu('pin',{on:on})}
    else if(label==='Hide'||label==='Unhide'){var hid=label==='Hide';ev('S.hidden=S.hidden||{};S.hidden['+JSON.stringify(b.id)+']='+JSON.stringify(hid)+';save();render()');persistMenu('hide',{on:hid})}
    else if(label==='Rename'||label==='Rename group'){if(app.dialog){app.dialog('<h3>Rename</h3><div class="field"><label>Name</label><input id="renameInput" maxlength="40"></div><div class="btns"><button class="cancel" onclick="closeDialog()">Cancel</button><button class="cont" onclick="botMenuRenameSave()">Save</button></div>');var ri=app.document.querySelector('#renameInput');if(ri){ri.value=b.name||'';ri.focus();ri.select()}}else ev('toast("Rename is not available here")')}
  },true);
  if(typeof app.cxSheet19==='function'){var origCx=app.cxSheet19;app.cxSheet19=function(id,i){var m=(ev('thread('+JSON.stringify(id)+')')||[])[i];if(m&&m.id)app.__tappedMsg={botId:id,index:i,id:m.id,text:m.text||'',from:m.from};origCx(id,i);try{if(m&&m.from==='user'){var sheet=app.document.querySelector('.cxSheet19');if(sheet&&!sheet.querySelector('[data-ceyo-edit]')){var grp=app.document.createElement('div');grp.className='cxGroup19';grp.innerHTML='<button data-ceyo-edit="1">Edit</button><button data-ceyo-delete="1" style="color:#ff3b30">Delete</button>';sheet.appendChild(grp)}}}catch(e){}};app.showMsgMenu=app.cxSheet19}
  app.document.addEventListener('click',function(e){var t=e.target&&e.target.closest?e.target.closest('button'):null;if(!t)return;var label=(t.textContent||'').trim();var isEdit=t.hasAttribute('data-ceyo-edit')||label==='Edit';var isDelete=t.hasAttribute('data-ceyo-delete')||label==='Delete';if(!isEdit&&!isDelete&&label!=='Pin'&&label!=='Unpin')return;var tap=app.__tappedMsg;var curId=ev('cur().params.id');var m=tap&&(ev('thread('+JSON.stringify(tap.botId)+')')||[]).filter(function(x){return x.id===tap.id})[0];if(!tap||!m||tap.botId!==curId){ev('toast("Long-press the message first")');return}if(isEdit){if(m.from!=='user'){ev('toast("Only your own messages can be edited")');return}var v=app.prompt('Edit message',m.text);if(v&&v.trim())post({action:'msgEdit',messageId:m.id,text:v.trim(),botId:tap.botId});ev('closeCxSheet19&&closeCxSheet19()')}else if(isDelete){if(m.from!=='user'){ev('toast("Only your own messages can be deleted")');return}post({action:'msgDelete',messageId:m.id,botId:tap.botId});ev('closeCxSheet19&&closeCxSheet19()')}else{post({action:'pin',messageId:m.id,pinned:label==='Pin'});ev('closeCxSheet19&&closeCxSheet19()')}},true);
  // --- audit Dec 26: every remaining mock/dead control wired or honest ---
  // Prefs snapshot: pins/hidden/muted/reactions/sections/theme/etc. were
  // device-local only; persist them server-side (debounced via save()).
  try{var origSave=app.save;var prefTimer=null,lastPrefs='';
  app.save=function(){origSave();clearTimeout(prefTimer);prefTimer=setTimeout(function(){try{
    var bots=ev('S.bots')||[];var botSections={},unread={};
    bots.forEach(function(b){if(b.sectionId)botSections[b.id]=b.sectionId;if(b.unread>0)unread[b.id]=b.unread});
    var prefs={pinned:ev('S.pinned'),hidden:ev('S.hidden'),muted:ev('S.muted'),reactions:ev('S.reactions'),msgPins:ev('S.msgPins'),libStar:ev('S.libStar'),profileNotif:ev('S.profileNotif'),sections:ev('S.sections'),cardsOn:ev('S.cardsOn'),usageDismissed:ev('S.usageDismissed'),theme:ev('S.theme'),chatBg:ev('S.chatBg'),accent:ev('S.accent'),haptics:ev('S.haptics'),botSections:botSections,unread:unread};
    var json=JSON.stringify(prefs);if(json!==lastPrefs){lastPrefs=json;post({action:'prefsSave',prefs:prefs})}
  }catch(e){}},900)}}catch(e){}
  // Toggles: routine pause, built-in skills and notifications were local
  // flips that reset on reload and changed nothing real.
  var origFlip=app.flipToggle;
  app.flipToggle=function(btn,path){
    if(path&&path.indexOf('routine:')===0){var r=ev('S.routines['+(+path.slice(8))+']');if(!r||!r.id){ev('toast("That routine is not available")');return}if(origFlip)origFlip(btn,path);post({action:'routineToggle',id:r.id,on:!!r.on});return}
    if(path&&path.indexOf('skill:')===0){var rest=path.slice(6);var cut=rest.indexOf(':');var bid=rest.slice(0,cut),k=rest.slice(cut+1);if(!bid||!k){ev('toast("That skill is not available")');return}if(origFlip)origFlip(btn,path);post({action:'coreSkillToggle',botId:bid,key:k,on:!!ev('S.skillsByBot['+JSON.stringify(bid)+']['+JSON.stringify(k)+']')});return}
    if(path==='notif'){var on=!ev('S.notif');ev('S.notif='+JSON.stringify(on)+';save();render()');post({action:'notifToggle',on:on});return}
    // Per-Bot/group notifications + haptics: flip for real, persist via
    // the prefs snapshot save() posts (profileNotif/haptics are in it),
    // and say so — these used to flip silently with no confirmation.
    if(path&&path.indexOf('profileNotif:')===0){if(origFlip)origFlip(btn,path);var pnId=path.slice(13);var pnOn=ev('S.profileNotif['+JSON.stringify(pnId)+']')!==false;ev('toast('+JSON.stringify(pnOn?'Notifications on for this Bot':'Notifications off for this Bot')+')');return}
    if(path==='haptics'){if(origFlip)origFlip(btn,path);var hOn=!!ev('S.haptics');if(hOn&&app.navigator&&app.navigator.vibrate)try{app.navigator.vibrate(12)}catch(e){}ev('toast('+JSON.stringify(hOn?'Haptics on':'Haptics off')+')');return}
    // Unknown switch path: the file's flipToggle would clear the visual
    // state and save nothing real. Refuse honestly, leave it untouched.
    ev('toast("This setting is not available here")');
  };
  // Fake links (ceyo.si/b/<id>, /files/<name>, demo email) must not copy.
  var origCopy=app.copyText;
  app.copyText=function(t,msg){t=String(t||'');
    if(/ceyo\\.si\\/(b|files)\\//.test(t)){ev('toast("No public link for this — open it here instead")');return}
    if(/ceyo\\.si\\/r\\//.test(t)){post({action:'referralLink'});return}
    if(t==='hamza@example.com')t=app.__realEmail||t;
    if(!t){ev('toast("Nothing to copy yet")');return}
    // Parent frame does the clipboard write (nested frames are not
    // delegated clipboard-write) and toasts honestly either way.
    post({action:'copy',text:t,msg:msg||'Copied'})};
  app.shareLink=function(link){link=String(link||'');if(!link||/ceyo\\.si\\/(b|files|r)\\//.test(link)){post({action:'referralLink'});return}
    post({action:'share',url:link,title:'Ceyo'})};
  // Dead share button (file's final shareBotTemplate is an empty fn).
  app.shareBotTemplate=function(){ev('toast("Sharing a Bot template is not available")')};
  app.buildTemplateInChat=function(){var id=app.__templateBot||ev('cur().params.id');post({action:'templateShare',botId:id});if(id)ev('nav("chat",{id:'+JSON.stringify(id)+'})')};
  app.finishRename=function(id){var el=app.document.querySelector('#renameInput');var v=el?el.value.trim():'';if(!v){ev('toast("Give your Bot a name")');return}if(!botNameOk(v)){ev('toast("Bot name must be 3 words or fewer")');return}post({action:'editBot',botId:id,name:v});ev('closeDialog();closeDrawer&&closeDrawer()')};
  app.addAppAccount=function(key){post({action:'connectApp',app:key})};
  app.removeAppAccount=function(key){post({action:'disconnectApp',app:key})};
  app.finishAuthorize=function(key){ev('closeDialog&&closeDialog()');post({action:'connectApp',app:key})};
  app.addAccountDialog=function(){ev('toast("Sign in with the other account to switch")');post({action:'openReal',path:'/auth'})};
  app.finishAddAccount=app.addAccountDialog;
  app.signOutPreview=function(){post({action:'signOut'})};
  app.signOut26=app.signOutPreview;
  app.sendCode=function(){post({action:'openReal',path:'/auth'})};
  app.verifyCode=function(){ev('toast("Sign-in codes are handled on the sign-in page")');post({action:'openReal',path:'/auth'})};app.sendAuthCode26=app.sendCode;app.finishAuth26=app.sendCode;
  app.copySkillTo=function(id,i){var o=(app._pickSkills||[])[i];if(!o||!o.skill){ev('toast("That skill is not available")');return}post({action:'skillSave',botId:id,name:o.skill.name,body:o.skill.body||'',when:o.skill.when||''});ev('closeDialog()')};
  app.saveRoutineInstr=function(i){var r=ev('S.routines['+i+']');var el=app.document.querySelector('#routineInstr');if(!r||!r.id){ev('toast("That routine is not available")');return}if(!el||!el.value.trim()){ev('toast("Write the instructions first")');return}post({action:'routineInstr',id:r.id,text:el.value.trim()})};
  app.removeAttachIdx=function(id,i){if(app.__attachByBot&&app.__attachByBot[id])app.__attachByBot[id].splice(i,1);ev('S.attachments['+JSON.stringify(id)+']=(S.attachments['+JSON.stringify(id)+']||[]).filter(function(a,j){return j!=='+i+'});save();render()')};
  app.removeAttach=function(id,x){if(app.__attachByBot&&app.__attachByBot[id])app.__attachByBot[id]=app.__attachByBot[id].filter(function(a){return a.name!==x});ev('S.attachments['+JSON.stringify(id)+']=(S.attachments['+JSON.stringify(id)+']||[]).filter(function(a){return (typeof a==="string"?a:a.name)!=='+JSON.stringify(x)+'});save();render()')};
  app.finishRule26=function(){var el=app.document.querySelector('#ruleText26');var text=el?el.value.trim():'';if(!text){ev('toast("Name the action first")');return}var kindEl=app.document.querySelector('#ruleKind26');var kv=kindEl?kindEl.value:'Always ask';post({action:'permRuleAdd',kind:kv==='Allow without asking'?'allow':kv==='Never allow'?'never':'alwaysAsk',text:text});ev('closeDialog()')};
  app.setLang=function(l){ev('S.lang='+JSON.stringify(l)+';save();try{applyLang()}catch(e){}render()');try{app.document.documentElement.dir=(l==='العربية'||l==='ar')?'rtl':'ltr';app.document.documentElement.lang=(l==='العربية'||l==='ar')?'ar':'en'}catch(e){}post({action:'langSave',lang:l})};
  app.setTz=function(z){ev('S.tz='+JSON.stringify(z)+';save();render()');post({action:'tzSave',tz:z})};
  app.setTzAuto=function(){ev('S.tz="";save();render()');post({action:'tzSave',tz:''})};
  var origSelAct=app.selAct18;
  app.selAct18=function(action,id,i){if(action==='translate'){var text='';try{text=String(app.getSelection()||'').trim()}catch(e){}if(!text){var mm=(ev('thread('+JSON.stringify(id)+')')||[])[i];text=mm?mm.text:''}if(text)post({action:'translate',botId:id,text:text});ev('closeSelToolbar18&&closeSelToolbar18()');return}if(origSelAct)origSelAct(action,id,i)};
  app.voicePickMenu=function(e,kind){var d=ev('editDraft')||{};var opts;
    if(kind==='voice'){opts=app.__realVoices||[];if(!opts.length){ev('toast("Voices are not available right now")');post({action:'voicesLoad'});return}}
    else if(kind==='speed')opts=['0.75x','1x','1.25x','1.5x','2x'];
    else opts=['Auto','English','العربية'];
    ev('showMenu')(e,opts.map(function(o){return{label:(d[kind]===o?'✓  ':'   ')+o,fn:"closeMenu();setEditField('"+kind+"','"+String(o).replace(/'/g,'')+"')"}}),false,e&&e.currentTarget)};
  app.toggleAppTools18=function(key){post({action:'toolPermList',app:key})};
  app.toggleAppTools=app.toggleAppTools18;
  // Dictation: no speech recognition = say so, never a fake timer/send.
  var origDictate=app.dictate;
  // The file fabricates a transcript ("Remind me to follow up tomorrow
  // morning") after 1.8s with no speech, even when SpeechRecognition
  // exists. Never let that sentence reach the composer or a send.
  function clearFakeDictation(){try{if(app._dictText==='Remind me to follow up tomorrow morning')app._dictText=''}catch(e){}}
  app.dictate=function(id){if(!(app.SpeechRecognition||app.webkitSpeechRecognition)){ev('toast("Dictation is not available in this browser — hold to use voice, or type")');return}if(origDictate)origDictate(id);
    var ticks=0;var iv=setInterval(function(){clearFakeDictation();if(++ticks>20)clearInterval(iv)},200)};
  ['finishDictation','dictSend18'].forEach(function(name){
    var orig=app[name];if(typeof orig!=='function')return;
    app[name]=function(id){clearFakeDictation();return orig(id)};
  });
  // Manage usage: the file hard-codes per-Bot percentages (Ceyo 46%...)
  // and a fake reset; show the real plan/usage instead.
  try{var screens2=ev('SCREENS');if(screens2)screens2.manageUsage=function(){
    var pct=ev('S.usagePct')||0;var plan=ev('S.subPlan')||'Free';var alerts=ev('S.usageAlerts')!==false;
    return '<div class="pageHead"><button class="circle" aria-label="Back" onclick="back()"><svg width="20" height="20" viewBox="0 0 20 20" fill="none"><path d="M12.5 3L6 10l6.5 7" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></button><div class="pageTitle">Manage usage</div><span class="v25spacer"></span></div>'+(
      '<div class="secLabel">Today</div><div class="card"><div class="row"><span class="grow">'+plan+' plan<span class="sub">'+pct+'% of today\\'s usage</span><span style="display:block;height:6px;border-radius:99px;background:var(--chip);margin-top:8px;overflow:hidden"><i style="display:block;height:100%;width:'+pct+'%;background:#1484ff;border-radius:99px"></i></span></span></div></div>'
      +'<div class="secLabel">Alerts</div><div class="card"><div class="row"><span class="grow">Usage alerts<span class="sub">Get notified before your Bots hit the limit</span></span><button class="toggle '+(alerts?'on':'')+'" role="switch" aria-label="Usage alerts" aria-checked="'+alerts+'" onclick="usageAlerts26()"></button></div></div>'
      +'<div class="card" style="margin-top:14px"><button class="row" onclick="nav(\\'plans\\')"><span class="grow">Buy credits<span class="sub">Credits come with Plus, Pro and Ultra</span></span></button><button class="row" onclick="nav(\\'autoTopup\\')"><span class="grow">Set up auto top-up<span class="sub">Adds credits when your balance runs low</span></span></button></div>'
      +'<div class="caption">Usage resets daily. Extra credits are used only after the included limit.</div>');
  }}catch(e){}
  app.usageAlerts26=function(){var on=ev('S.usageAlerts')===false;ev('S.usageAlerts='+JSON.stringify(on)+';save();render()');post({action:'usageAlerts',on:on})};
  // File open: real agent_documents content, shown/downloaded here.
  app.openFile26=function(botId,name){var f=(ev('S.library['+JSON.stringify(botId)+']')||[]).filter(function(x){return x[0]===name})[0];post({action:'fileOpen',id:f&&f[2]||null,botId:botId,name:name})};
  app.uploadLibrary26=function(botId){var inp=app.document.createElement('input');inp.type='file';inp.onchange=function(){var file=inp.files&&inp.files[0];if(!file)return;if(file.size>10*1024*1024){ev('toast("File is too large — 10 MB maximum")');return}var r=new FileReader();r.onload=function(){post({action:'fileUpload',botId:botId,name:file.name,mime:file.type,data:String(r.result)})};r.readAsDataURL(file)};inp.click()};
  // Inline-onclick mocks: intercept in capture phase before the file's
  // handler runs (routine pause/schedule, custom-skill toggle, memory/
  // passkey/rule removal, data-sharing, auto top-up amounts, Android
  // permissions, content-page rows, report, credits, voice sample...).
  app.document.addEventListener('click',function(e){
    var t=e.target&&e.target.closest?e.target.closest('button'):null;if(!t)return;
    var oc=t.getAttribute&&t.getAttribute('onclick')||'';var label=(t.textContent||'').trim();
    var scr='';try{scr=ev('cur().screen')}catch(e2){}
    function stop(){e.preventDefault();e.stopPropagation()}
    var m;
    if(m=oc.match(/S\\.customSkills\\['([^']+)'\\]\\[(\\d+)\\]\\.splice/)){stop();var cs=(ev('S.customSkills['+JSON.stringify(m[1])+']')||[])[+m[2]];if(cs&&cs.id)post({action:'skillDelete',id:cs.id});else ev('toast("That skill is not available")');return}
    if(m=oc.match(/libFiles\\('([^']+)'\\)\\.unshift/)){stop();app.uploadLibrary26(m[1]);return}
    if(m=oc.match(/S\\.profileNotif\\['([^']+)'\\]=S\\.profileNotif\\['[^']+'\\]===false/)){stop();var pnOn2=ev('S.profileNotif['+JSON.stringify(m[1])+']')===false;ev('S.profileNotif=S.profileNotif||{};S.profileNotif['+JSON.stringify(m[1])+']='+JSON.stringify(pnOn2)+';save();render()');ev('toast('+JSON.stringify(pnOn2?'Notifications on for this Bot':'Notifications off for this Bot')+')');return}
    if(m=oc.match(/S\\.notif=(true|false)/)){post({action:'notifToggle',on:m[1]==='true'});return}
    if(m=oc.match(/S\\.lang='([^']+)'/)){post({action:'langSave',lang:m[1]});return}
    if(m=oc.match(/S\\.payoutMethod='([^']+)'/)){post({action:'payoutMethod',method:m[1]});return}
    if(m=oc.match(/S\\.autoReview='(on|everything)'/)){stop();ev('S.autoReview='+JSON.stringify(m[1])+';save();render()');post({action:'permMode',mode:m[1]});return}
    if(oc.indexOf('S.usageAlerts=')>=0){stop();app.usageAlerts26();return}
    if(oc.indexOf('S.botEmail=')>=0){stop();ev('closeDialog();toast("Bot email is not available yet")');return}
    if(oc.indexOf('payout request simulated')>=0){stop();app.requestPayout26();return}
    if(oc.indexOf('deletion simulated')>=0){stop();ev('closeMenu&&closeMenu()');post({action:'deleteAccount'});return}
    if(oc.indexOf('subscription cancelled')>=0){stop();ev('closeMenu&&closeMenu()');post({action:'openReal',path:'/settings/plans?real=1'});return}
    if(oc.indexOf('computer reset simulated')>=0){stop();ev('closeMenu&&closeMenu()');post({action:'computerReset'});return}
    if(oc.indexOf('erase simulated')>=0){stop();ev('closeMenu&&closeMenu()');post({action:'computerErase'});return}
    if(oc.indexOf('routine run simulated')>=0){stop();ev('closeDialog&&closeDialog()');var ri=ev('cur().params.i');var rr=ri==null?null:ev('S.routines['+ri+']');if(rr)post({action:'routineRun',id:rr.id,botId:rr.botId,name:rr.name});else ev('toast("That routine is not available")');return}
    if(oc.indexOf('switching accounts is simulated')>=0){stop();post({action:'openReal',path:'/auth'});return}
    if(m=oc.match(/S\\.routines\\[(\\d+)\\]\\.on=!S\\.routines/)){stop();var r=ev('S.routines['+m[1]+']');if(r&&r.id){var rOn=!r.on;ev('S.routines['+m[1]+'].on='+JSON.stringify(rOn)+';save();render()');post({action:'routineToggle',id:r.id,on:rOn})}else ev('toast("That routine is not available")');return}
    if(m=oc.match(/S\\.routines\\[(\\d+)\\]\\.when='([^']+)'/)){stop();var r2=ev('S.routines['+m[1]+']');if(r2)post({action:'routineWhen',id:r2.id,when:m[2]});return}
    if(m=oc.match(/S\\.customSkills\\['([^']+)'\\]\\[(\\d+)\\]\\.on=/)){stop();var c=(ev('S.customSkills['+JSON.stringify(m[1])+']')||[])[+m[2]];if(c&&c.id){ev('S.customSkills['+JSON.stringify(m[1])+']['+m[2]+'].on=S.customSkills['+JSON.stringify(m[1])+']['+m[2]+'].on===false;save();render()');post({action:'skillToggle',id:c.id})}else ev('toast("That skill is not available")');return}
    if(m=oc.match(/S\\.memories\\.splice\\((\\d+),1\\)/)){stop();var mid=(app.__memoryIds||[])[+m[1]];if(mid)post({action:'memoryDelete',id:mid});else ev('toast("That memory is not available")');return}
    if(m=oc.match(/S\\.passkeys\\.splice\\((\\d+),1\\)/)){stop();var k=ev('S.passkeys['+m[1]+']');post({action:'passkeyDelete',id:k&&k.id});return}
    if(m=oc.match(/S\.permissionRules\.splice\((\d+),1\)/)){stop();var pr=ev('S.permissionRules['+m[1]+']');if(pr&&pr.text)post({action:'permRuleRemove',kind:pr.kind||'never',text:pr.text});else ev('toast("That rule is not available")');return}
    if(oc.indexOf('S.dataSharing=')>=0){stop();var on=ev('S.dataSharing')===false;ev('S.dataSharing='+JSON.stringify(on)+';save();render()');post({action:'dataSharing',on:on});return}
    if((m=oc.match(/S\\.autoTopupAmt='\\$(\\d+)'/))){stop();ev('S.autoTopupAmount='+m[1]+';S.autoTopupAmt="$'+m[1]+'";save();render()');post({action:'autoTopup',on:!!ev('S.autoTopup'),amt:'$'+m[1],below:ev('S.autoTopupBelow')});return}
    if((m=oc.match(/S\\.autoTopupAmount=(\\d+)/))){stop();ev('S.autoTopupAmount='+m[1]+';S.autoTopupAmt="$'+m[1]+'";save();render()');post({action:'autoTopup',on:!!ev('S.autoTopup'),amt:'$'+m[1],below:ev('S.autoTopupBelow')});return}
    if((m=oc.match(/S\\.autoTopupBelow=(\\d+)/))){stop();ev('S.autoTopupBelow='+m[1]+';save();render()');post({action:'autoTopup',on:!!ev('S.autoTopup'),amt:ev('S.autoTopupAmt'),below:+m[1]});return}
    if(oc.indexOf('S.autoTopup=!S.autoTopup')>=0){stop();var on2=!ev('S.autoTopup');ev('S.autoTopup='+JSON.stringify(on2)+';save();render()');post({action:'autoTopup',on:on2,amt:ev('S.autoTopupAmt'),below:ev('S.autoTopupBelow')});return}
    if(oc.indexOf('S.androidPerms')>=0||/permission requested/.test(oc)){stop();var pm=oc.match(/S\\.androidPerms\\['([^']+)'\\]/);var perm=(pm&&pm[1])||t.getAttribute('aria-label')||label.replace(/\\s*(Allow|Allowed)$/,'');post({action:'phonePerm',perm:perm});return}
    if(oc.indexOf("toast('Preview: opening")>=0){stop();var botId=ev('cur().params.id');var nameEl=t.querySelector?t.querySelector('.t'):null;var nm=nameEl?nameEl.textContent.trim():(ev('cur().params.name')||label);app.openFile26(botId,nm);return}
    if(label==='Open'&&scr==='fileDetail'){stop();app.openFile26(ev('cur().params.id'),ev('cur().params.name')||'');return}
    if(label==='Report'){stop();var tap=app.__tappedMsg;post({action:'report',messageId:tap&&tap.id,botId:tap&&tap.botId||ev('cur().params.id'),excerpt:tap&&tap.text||''});ev('closeMsgMenu&&closeMsgMenu();closeCxSheet19&&closeCxSheet19()');return}
    if(label==='Send report'){stop();var rt=app.document.querySelector('#reportText26');var v=rt?rt.value.trim():'';if(!v){ev('toast("Describe what happened first")');return}post({action:'report',excerpt:v,details:v});ev('back()');return}
    if(label==='Clear cache'){stop();post({action:'clearCache'});return}
    if(/^(Buy credits|اشتري رصيد)$/.test(label)||label==='Manage in Google Play'||oc.indexOf("toast('Preview: no credits yet')")>=0||oc.indexOf('credits come with')>=0){stop();post({action:'openReal',path:'/settings/plans?real=1'});return}
    if(label==='Play voice sample'){stop();post({action:'voiceSample',botId:ev('cur().params.id')});return}
    if(label==='Copy details'){stop();var ap=(approvalsFor(ev('cur().params.id'))||[])[0];ev('closeMenu&&closeMenu()');if(ap&&app.copyText)app.copyText(ap.summary+(ap.detail&&ap.detail!==ap.summary?' — '+ap.detail:''),'Copied');else ev('toast("No approval details to copy")');return}
    if(label==='Stop task'){stop();post({action:'stopTask',botId:ev('cur().params.id')});ev('closeMenu&&closeMenu()');return}
    if(label==='Find in chat'){stop();ev('closeMenu&&closeMenu();nav("search")');return}
    if(label==='Mark as unread'||label==='Mark unread'){stop();var bid=ev('cur().params.id');ev('closeMsgMenu&&closeMsgMenu();closeMenu&&closeMenu()');if(bid)ev('(function(){var b=bot('+JSON.stringify(bid)+');if(b){b.unread=(b.unread||0)+1}save();render()})()');ev('toast("Marked as unread")');return}
    if(t.getAttribute&&t.getAttribute('aria-label')==='More emoji'){stop();var tap2=app.__tappedMsg;if(tap2&&app.showEmojiPicker)app.showEmojiPicker(tap2.botId,tap2.index);ev('closeMsgMenu&&closeMsgMenu()');return}
    if(label==='Upload'&&(scr==='library'||scr==='profile')){stop();app.uploadLibrary26(ev('cur().params.id'));return}
    if(t.classList.contains('toggle')&&oc==="this.classList.toggle('on')"){stop();ev('toast("This setting is not available here")');return}
    if(scr==='content'&&t.classList.contains('toggle')){stop();ev('toast("This setting is not available here")');return}
    if(scr==='content'&&oc.indexOf("toast('Preview:")>=0){stop();
      var routes={'Usage':'usage','Appearance':'appearance','Language':'language','Notifications':'notif','Connect apps':'connect','Permissions':'permissions','Manage devices':'devices','Devices':'devices','Passkeys':'passkeys','Vault':'vault','Texting':'texting','Time zone':'timezone','Data sharing':'dataSharing','Gift cards':'gift','Earn':'earn','Manage subscription':'subscription','Subscription':'subscription','Help':'helpCenter','Feedback':'feedback','Send feedback':'feedback','Routines':'routines','Library':'library','Skills':'skills','Account':'accountSettings','Auto top-up':'autoTopup','Manage usage':'manageUsage','Import memory':'importMemory','Bot computer':'botComputer','Computer':'botComputer'};
      var dest=routes[label];if(dest)ev('nav('+JSON.stringify(dest)+')');else ev('toast("This is not available here")');return}
  },true);
  // Sign out inside the file must really sign out, never mock-welcome.
  app.document.addEventListener('click',function(e){
    var t=e.target&&e.target.closest?e.target.closest('button,.row'):null;
    if(!t||!/sign out/i.test(t.textContent||''))return;
    var oc=t.getAttribute&&t.getAttribute('onclick')||'';
    var scr='';try{scr=ev('cur().screen')}catch(e2){}
    if(scr==='devices'||scr==='deviceDetail'||/signOutDevice|signOutOthers/.test(oc)||/sign out (this|other) device/i.test(t.textContent||''))return;
    e.preventDefault();e.stopPropagation();post({action:'signOut'})
  },true);
  // Initial screen stack is applied in applyData, once real bots exist.
  ready=true;post({action:'ready'});
  if(pending){applyData(pending);pending=null}
}
function openApp(){
  try{
    var onb=document.getElementById('onboarding');if(onb)onb.style.display='none';
    var su=document.getElementById('signup');if(!su)return;
    su.style.display='block';
    var d=su.contentDocument;if(!d)return;
    if(d.body)d.body.classList.add('appOpen');
    var frame=d.getElementById('appFrame');
    if(frame&&frame.contentWindow){app=frame.contentWindow;wire()}
  }catch(e){}
}
var iv=setInterval(function(){openApp();if(ready)clearInterval(iv)},50);
// Backstop matching the parent's 10s reveal: if real data never lands,
// the inner frame must still become visible (honest empty shell + toast),
// not stay visibility:hidden inside a revealed parent iframe — blank root.
setTimeout(function(){try{var su=document.getElementById('signup');if(su)su.style.visibility='visible'}catch(e){}},10000);
addEventListener('message',function(e){
  if(e.source!==parent)return;
  if(/^https?:$/.test(location.protocol)&&e.origin!==location.origin)return;
  var m=e.data;if(!m||!m.ceyoShellData)return;
  if(m.kind==='data'){if(ready)applyData(m.data);else pending=m.data}
  if(m.kind==='thread')applyThread(m.data);
  if(m.kind==='approvals'&&app){var na=(m.data&&m.data.approvals)||[];var ne=!!(m.data&&m.data.error);var wasBusy=Object.keys(app.__approvalBusy||{}).length>0;app.__approvalBusy={};var curA=[];try{curA=ev('S.approvals')||[]}catch(e){}if(wasBusy||JSON.stringify(curA)!==JSON.stringify(na)||ev('S.approvalsError')!==ne)ev('S.approvals='+JSON.stringify(na)+';S.approvalsError='+JSON.stringify(ne)+';save();render()')}
  if(m.kind==='library'&&app)ev('S.library=Object.assign({},S.library,'+JSON.stringify(m.data||{})+');save();render()');
  if(m.kind==='toast'&&app)ev('toast('+JSON.stringify(String(m.data||''))+')');
  if(m.kind==='integrations'&&app&&app.__intData)app.__intData(m.data||{});
  if(m.kind==='voices'&&app)app.__realVoices=m.data||[];
  if(m.kind==='botCreated'&&app&&m.data&&m.data.botId){if(app.__submitDone)app.__submitDone();ev('createState={shape:"circle",color:"#ff309b",name:"",persona:""};sheetState=null');
    // Replace the create form in the stack with the new chat: pushing
    // chat over createBot left the form overlaying chat and Back
    // reopened an empty New Bot instead of home.
    var __cur=null;try{__cur=ev('cur()')}catch(e){}
    if(__cur&&__cur.screen==='createBot'){try{app.nav('chat',{id:m.data.botId},true);post({action:'openThread',botId:m.data.botId})}catch(e){ev('nav("chat",{id:'+JSON.stringify(m.data.botId)+'},true)')}}
    else{try{app.openBot(m.data.botId)}catch(e){ev('nav("chat",{id:'+JSON.stringify(m.data.botId)+'})')}}}
  if(m.kind==='botSaved'&&app){if(app.__submitDone)app.__submitDone();try{var c2=ev('cur()');if(c2&&(c2.screen==='createBot'||c2.screen==='editBot'))app.back()}catch(e){}}
  if(m.kind==='botSubmitFailed'&&app&&app.__submitDone)app.__submitDone();
  if(m.kind==='phonePerm'&&app&&m.data)ev('S.androidPerms=S.androidPerms||{};S.androidPerms['+JSON.stringify(String(m.data.perm||''))+']='+JSON.stringify(!!m.data.granted)+';render()');
  if(m.kind==='computer'&&app){app.__realComputer=m.data||{status:'unavailable'};ev('if(cur().screen==="computer")render()')}
  if(m.kind==='file'&&app&&m.data){try{var fd=m.data;var content=String(fd.content||'');
    if(content.indexOf('data:')===0){var a=app.document.createElement('a');a.href=content;a.download=fd.name||'file';a.target='_blank';app.document.body.appendChild(a);a.click();a.remove()}
    else if(app.dialog){app.dialog('<h3>'+String(fd.name||'File').replace(/[<>&]/g,'')+'</h3><div style="white-space:pre-wrap;word-break:break-word;max-height:50vh;overflow:auto;text-align:left;font-size:14px;line-height:1.5"></div><div class="btns"><button class="cont" onclick="closeDialog()">Done</button></div>');var box=app.document.querySelector('.dialog div[style]');if(box)box.textContent=content.slice(0,20000)}
  }catch(e){}}
  if(m.kind==='back'&&app&&app.back)app.back();
  if(m.kind==='viewport'&&app){if(app.__ceyoKb)app.__ceyoKb(m.data&&m.data.kb);if(app.__ceyoApplyInsets)app.__ceyoApplyInsets(m.data)}
  if(m.kind==='draft'&&app&&m.data){ev('S.drafts=S.drafts||{};if(!S.drafts['+JSON.stringify(String(m.data.botId))+'])S.drafts['+JSON.stringify(String(m.data.botId))+']='+JSON.stringify(String(m.data.text||''))+';save();render()');if(app.__lastSend&&app.__lastSend.botId===String(m.data.botId)){app.__attachByBot=app.__attachByBot||{};app.__attachByBot[String(m.data.botId)]=app.__lastSend.files||[];ev('S.attachments=S.attachments||{};S.attachments['+JSON.stringify(String(m.data.botId))+']='+JSON.stringify((app.__lastSend.files||[]).map(function(a){return a.name}))+';save();render()')}if(app.__sendBusy)delete app.__sendBusy[String(m.data.botId)]}
});
})();</script>`;
}

type PreviewSettings = {
  passkeys?: Array<{ id: string; name: string; added: string; transports?: string[] }>;
  autoReview?: string; permRules?: { alwaysAsk: string[]; allow: string[]; never?: string[] };
  autoTopup?: boolean; autoTopupAmt?: string; autoTopupBelow?: number; computerResetAt?: string;
  dataSharing?: boolean; usageAlerts?: boolean; notif?: boolean; payoutDest?: string; payoutMethod?: string;
  coreSkills?: Record<string, Record<string, boolean>>;
  prefs?: Record<string, unknown>;
};
async function loadPreviewSettings(userId: string): Promise<{ all: Record<string, unknown>; preview: PreviewSettings }> {
  const { data, error } = await (supabase as any).from("user_settings").select("notifications").eq("user_id", userId).maybeSingle();
  // A read failure must NEVER look like "no settings": the old code
  // returned {} and the next save upserted over every saved setting.
  if (error) throw new Error("Could not load your settings. Please retry.");
  const all = data?.notifications && typeof data.notifications === "object" ? data.notifications : {};
  return { all, preview: (all.preview as PreviewSettings) || {} };
}
const settingsWriteQueue = new Map<string, Promise<unknown>>();
async function savePreviewSettings(userId: string, patch: Partial<PreviewSettings>) {
  // Serialize writes per user: concurrent read-modify-write cycles
  // (prefs snapshot + a toggle) used to overwrite each other.
  const run = async () => {
    const { all, preview } = await loadPreviewSettings(userId);
    const { error } = await (supabase as any).from("user_settings")
      .upsert({ user_id: userId, notifications: { ...all, preview: { ...preview, ...patch } }, updated_at: new Date().toISOString() }, { onConflict: "user_id" });
    if (error) throw new Error("Could not save. Please try again.");
  };
  const next = (settingsWriteQueue.get(userId) || Promise.resolve()).catch(() => {}).then(run);
  settingsWriteQueue.set(userId, next);
  try { await next; } finally { if (settingsWriteQueue.get(userId) === next) settingsWriteQueue.delete(userId); }
}
const b64url = (buf: ArrayBuffer) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const fromB64url = (v: string) => Uint8Array.from(atob(v.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
/** Phone app UI sat too high (under the status bar): the preview file's
 *  headers only pad 14px and env(safe-area-inset-top) is 0 inside the
 *  nested srcDoc frame on Android. Measure the real inset in the parent
 *  and pass it into the bridge; native/standalone gets a status-bar floor. */
export function measureSafeInsets(): { top: number; bottom: number; left: number; right: number } {
  if (typeof window === "undefined") return { top: 0, bottom: 0, left: 0, right: 0 };
  const probe = document.createElement("div");
  probe.style.cssText = "position:fixed;top:0;left:0;padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px);padding-left:env(safe-area-inset-left,0px);padding-right:env(safe-area-inset-right,0px);visibility:hidden";
  document.body.appendChild(probe);
  const cs = getComputedStyle(probe);
  const envTop = parseFloat(cs.paddingTop) || 0;
  const envBottom = parseFloat(cs.paddingBottom) || 0;
  const envLeft = parseFloat(cs.paddingLeft) || 0;
  const envRight = parseFloat(cs.paddingRight) || 0;
  probe.remove();
  const native = !!(window as any).Capacitor?.isNativePlatform?.() || !!(window as any).MegsyAndroid;
  const standalone = window.matchMedia?.("(display-mode: standalone)").matches || (navigator as any).standalone;
  // env() is 0 inside the nested srcDoc frame on Android, so native gets a
  // floor on BOTH edges: status bar on top, gesture/home bar at the bottom
  // (the preview's .bottomBar/.composerWrap env() padding collapses there).
  return {
    top: Math.round(Math.max(envTop, native ? 28 : 0)),
    bottom: Math.round(Math.max(envBottom, native ? 18 : 0)),
    left: Math.round(envLeft),
    right: Math.round(envRight),
  };
}
export function measureTopInset(): number { return measureSafeInsets().top; }

/** Deep-link params the route shell used to drop: app id/slug, library file,
 *  public username, and /?chat=bot:<id> (the documented chat URL). */
export function initialParamsFromLocation(pathname: string, search: string): { screen?: string; params: Record<string, string> } {
  const params: Record<string, string> = {};
  const app = pathname.match(/^\/settings\/apps\/(?:category\/)?([^/]+)/);
  if (app) params.id = decodeURIComponent(app[1]);
  const lib = pathname.match(/^\/library\/preview\/([^/]+)/);
  if (lib) params.id = decodeURIComponent(lib[1]);
  const pub = pathname.match(/^\/g\/([^/]+)/);
  if (pub) params.username = decodeURIComponent(pub[1]);
  const chat = new URLSearchParams(search).get("chat");
  if (chat?.startsWith("bot:") && chat.length > 4) return { screen: "chat", params: { id: chat.slice(4) } };
  return { params };
}

export default function PreviewShellPage({ initialScreen = "home" }: { initialScreen?: string }) {
  const fullPreviewHtml = usePreviewHtml();
  const frameRef = useRef<HTMLIFrameElement>(null);
  // Hidden until real data is applied inside the frame: the file seeds
  // demo bots/identity and paints them before the bridge wires real data.
  const [revealed, setRevealed] = useState(false);
  const sessionByBot = useRef(new Map<string, string>());
  const botsRef = useRef<ShellBot[]>([]);
  const loadSeq = useRef(0);
  const threadSeq = useRef(new Map<string, number>());
  const navStateRef = useRef<{ depth: number; overlay: string }>({ depth: 1, overlay: "" });
  const approvalsBusyRef = useRef(new Set<string>());
  const createBotInFlightRef = useRef<Promise<string | null> | null>(null);
  // Router navigation for real pages: location.assign reloaded the
  // shell on return and left stale inner-depth entries behind.
  const navigate = useNavigate();
  const navigateRef = useRef(navigate);
  navigateRef.current = navigate;

  useEffect(() => {
    let alive = true;
    const revealBackstop = setTimeout(() => { /* keep loading skeleton; never reveal seeded demo state */ }, 10000);
    const send = (kind: string, data: unknown) =>
      frameRef.current?.contentWindow?.postMessage({ ceyoShellData: true, kind, data }, window.location.origin);
    // Data loads in parallel with the iframe parse, not after its "ready"
    // message; the latest payload is kept and (re)sent when ready lands.
    let latestData: Record<string, unknown> | null =
      shellDataCache && shellDataCache.ownerId === cachedOwner() ? shellDataCache.data
      : (() => { const c = readCache<Record<string, unknown>>("shellHome"); return c?.bots ? { ...c, partial: true, ownerId: cachedOwner() || "" } : null; })();
    const sendData = (data: Record<string, unknown>) => { latestData = data; send("data", data); };
    const toast = (t: string) => send("toast", t);
    const requireUser = async () => {
      // Local session read, no network round trip per tap; the backend
      // still validates the token on every query/RPC that follows.
      const { data } = await supabase.auth.getSession();
      if (!data.session?.user) throw new Error("Sign in again");
      return data.session.user;
    };
    /** Run a user-scoped update/delete; success only if a row changed. */
    const checked = async (q: PromiseLike<{ data: unknown; error: { message: string } | null }>, what: string) => {
      const { data, error } = await q;
      if (error) throw new Error(error.message || `Could not ${what}`);
      if (!Array.isArray(data) || data.length === 0) throw new Error(`Nothing was ${what} — it may already be gone`);
    };

    /** Integrations payload for the approved Connect apps screen: real
     *  Composio catalogue + logos, real ACTIVE accounts only (INITIATED /
     *  EXPIRED leftovers never render as connected). Catalogue cached
     *  for the session; accounts refetched on every call. */
    const integrationsPayload = async () => {
      const [{ integrations: CATALOG }, backend, cats] = await Promise.all([
        import("@/lib/integrationsData"), import("@/lib/integrationBackend"), import("@/lib/ceyo/connectorCategories"),
      ]);
      let catalog = intCatalogCache; let error = "";
      if (!catalog) {
        try { catalog = await backend.loadToolkitCatalog(CATALOG as any) as Array<Record<string, any>>; intCatalogCache = catalog; }
        catch { catalog = CATALOG as unknown as Array<Record<string, any>>; error = "Live catalogue unavailable right now. Showing the saved list."; }
      }
      const snap: any = await backend.loadIntegrationConnections(catalog as any)
        .catch((e: any) => ({ accounts: [], providerWarning: e?.message || "App connections are not available right now." }));
      if (snap.providerWarning) error = String(snap.providerWarning);
      const accounts: Record<string, Array<{ id: string; label: string }>> = {};
      for (const a of snap.accounts || []) {
        if (a.status !== "ACTIVE") continue;
        const item = catalog.find((i) => backend.canonicalAppSlug(i.app) === backend.canonicalAppSlug(a.app));
        const slug = item ? item.app : a.app;
        (accounts[slug] = accounts[slug] || []).push({ id: String(a.id), label: String(a.label || "Connected account") });
      }
      const catMap: Record<string, string> = { Productivity: "Productivity", Social: "Social", Media: "Media", Developer: "Developer", Finance: "Finance", Business: "Business", AI: "Developer", Marketing: "Business", Health: "Business" };
      const apps = cats.sortConnectors(catalog as any, (i: any) => !!accounts[i.app])
        .filter((i: any) => /^[a-z0-9_]+$/.test(String(i.app)))
        .map((i: any) => ({ slug: i.app, name: i.name, desc: i.description || "", cat: catMap[cats.sectionOf(i).name] || "Business", logo: i.logoUrl || "", available: i.available !== false }));
      let perms: Record<string, { read?: string; write?: string; background?: string }> = {};
      try { const { integrationPermissions } = await import("@/lib/ceyo/integrations.functions"); const r: any = await (integrationPermissions as any)({ data: {} }); perms = r?.permissions || {}; } catch { /* sheet shows Ask first defaults only when connected */ }
      return { apps, accounts, error, perms };
    };
    const sendIntegrations = async (extra: Record<string, unknown> = {}) =>
      send("integrations", { ...(await integrationsPayload()), ...extra });
    const intItemFor = (slug: string) =>
      (intCatalogCache || []).find((i) => i.app === slug) ||
      { id: slug, app: slug, name: slug, description: "", category: "Apps", type: "oauth" };
    const intActiveCount = async (slug: string) => {
      const backend = await import("@/lib/integrationBackend");
      const { integrationAccounts } = await import("@/lib/ceyo/integrations.functions");
      const accts: any = await (integrationAccounts as any)({ data: {} });
      return (accts?.accounts || []).filter((a: any) =>
        String(a.status || "").toUpperCase() === "ACTIVE" &&
        backend.canonicalAppSlug(a.app) === backend.canonicalAppSlug(slug)).length;
    };
    const intWaitConnected = async (slug: string, before: number, popup: Window | null) => {
      const backend = await import("@/lib/integrationBackend");
      await backend.waitForConnectionRefresh(async () => (await intActiveCount(slug)) > before, popup);
    };

    /** Pending approval cards (safe projection; payload stays server-side).
     *  A failed check is reported as approvalsError — never as "none pending",
     *  which would silently hide a card the bot is waiting on. */
    async function fetchApprovals(): Promise<{ approvals: unknown[]; error: boolean }> {
      try {
        const { integrationApprovalPending } = await import("@/lib/ceyo/integrations.functions");
        const r: any = await (integrationApprovalPending as any)({ data: {} });
        const approvals = Array.isArray(r?.approvals) ? r.approvals : [];
        const primaryId = botsRef.current.find((b) => b.primary)?.id || botsRef.current[0]?.id || null;
        return { approvals: approvals.map((a: any) => ({ ...a, botId: a.botId || primaryId })), error: false };
      } catch { return { approvals: [], error: true }; }
    }
    async function refreshApprovals() {
      const r = await fetchApprovals();
      if (alive) send("approvals", r);
      return r;
    }
    // A bot can ask for approval while the user sits in the chat (routine,
    // background job, another device): poll lightly so the card appears
    // inside its 15-minute life instead of only on reload.
    const approvalsTimer = setInterval(() => { void refreshApprovals(); }, 20_000);

    async function loadData() {
      const seq = ++loadSeq.current;
      let loadPartialError = false;
      const approvalsPromise = fetchApprovals();
      const [{ agents }, groups, { sessions }, sessionRes] = await Promise.all([
        agentApi.bootstrap(), agentApi.groups().catch(() => { loadPartialError = true; return []; }), agentApi.sessions().catch(() => { loadPartialError = true; return { sessions: [] }; }),
        supabase.auth.getSession().catch(() => null),
      ]);
      const latest = new Map<string, { title: string; at?: string; status?: string }>();
      for (const s of sessions) { const k = (s as { groupId?: string }).groupId || s.agentId; if (k && !latest.has(k)) latest.set(k, { title: s.title, at: s.updatedAt, status: s.status }); }
      const bots: ShellBot[] = agents.map((a) => ({
        id: a.id, name: displayBotName(a.name), description: a.description, prompt: a.prompt, persona: a.prompt || "",
        shape: normalizeBotShape(a.look?.shape), agentColor: a.color,
        color: normalizeBotColor(a.look?.hex),
        primary: a.isDefault, time: relTime(latest.get(a.id)?.at),
        preview: stripMarkdown(latest.get(a.id)?.title || a.description || ""), unread: 0,
        state: latest.get(a.id)?.status === "running" ? "working" : "idle",
        voice: a.voiceSettings?.voice || "Default", language: a.voiceSettings?.language || "Auto",
        speed: a.voiceSettings?.speed ? `${a.voiceSettings.speed}x` : "1x", voiceSettings: a.voiceSettings,
      }));
      if (bots.length && !bots.some((b) => b.primary)) bots[0].primary = true;
      for (const g of groups as Array<{ id: string; name: string; memberIds: string[]; description?: string }>) {
        bots.push({ id: g.id, name: displayBotName(g.name), shape: "circle", color: "#000000", time: relTime(latest.get(g.id)?.at), preview: stripMarkdown(latest.get(g.id)?.title || "Group chat"),
          unread: 0, state: latest.get(g.id)?.status === "running" ? "working" : "idle", group: true, members: g.memberIds, instructions: g.description || "" });
      }
      // agentApi.groups() does not return description; read it owner-scoped.
      if (groups.length) {
        const { data: gRows } = await (supabase as any).from("bot_groups").select("id,description").in("id", bots.filter((b) => b.group).map((b) => b.id));
        for (const r of (gRows || []) as Array<{ id: string; description?: string }>) {
          const b = bots.find((x) => x.id === r.id); if (b) b.instructions = r.description || "";
        }
      }
      { const seenIds = new Set<string>(); for (let i = bots.length - 1; i >= 0; i--) { const b = bots[i];
          // Same group rendered twice (same name + same members) shows once;
          // distinct groups (different members) are never merged/deleted.
          const key = b.group ? `g:${b.name.trim().toLowerCase()}:${[...(b.members || [])].sort().join(",")}` : `id:${b.id}`;
          if (seenIds.has(key) || seenIds.has(`id:${b.id}`)) bots.splice(i, 1); else { seenIds.add(key); seenIds.add(`id:${b.id}`); } } }
      botsRef.current = bots;
      // Phase 1 reveal: real bots + identity now; routines/vault/skills/
      // integrations/usage/etc. follow in the full payload below instead
      // of holding the whole app behind ~15 serial queries.
      const sessionUser = sessionRes?.data?.session?.user ?? null;
      if (alive && seq === loadSeq.current) {
        const email0 = sessionUser?.email || "";
        const cachedName = (latestData as any)?.displayName || ""; const initials0 = (cachedName || email0).split(/[\s@.]+/).filter(Boolean).slice(0, 2).map((w: string) => w[0]!.toUpperCase()).join("") || "C";
        sendData({ partial: true, bots, initials: initials0, email: email0, displayName: cachedName, ownerId: sessionUser?.id || "" });
        if (sessionUser?.id) writeCache("shellHome", { bots, initials: initials0, email: email0, displayName: "" }, sessionUser.id);
      }
      const userData = { user: sessionUser };
      const email = userData.user?.email || "";
      let initials = "C"; let displayName = ""; let profileLang = "";
      if (userData.user) {
        const { data: prof } = await supabase.from("profiles").select("display_name,language").eq("id", userData.user.id).maybeSingle();
        displayName = (prof as { display_name?: string } | null)?.display_name || "";
        profileLang = (prof as { language?: string } | null)?.language || "";
        const name = displayName || email;
        initials = name.split(/[\s@.]+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("") || "C";
      }
      let routines: unknown[] = [];
      if (userData.user) {
        const { data, error: rErr } = await supabase.from("agent_routines")
          .select("id,title,goal,active,next_run_at,interval_hours,conversation_id,last_result,updated_at")
          .eq("user_id", userData.user.id).order("next_run_at").limit(100);
        if (rErr) throw rErr;
        const convBot = new Map<string, string>();
        const convIds = [...new Set((data || []).map((r: any) => r.conversation_id).filter(Boolean))];
        if (convIds.length) {
          const { data: convs } = await supabase.from("conversations").select("id,bot_id,group_id").eq("user_id", userData.user.id).in("id", convIds);
          for (const c of (convs || []) as any[]) convBot.set(c.id, c.group_id || c.bot_id || "");
        }
        routines = (data || []).map((r: Record<string, unknown>) => ({
          id: r.id, name: r.title || r.goal || "Routine", on: !!r.active,
          botId: convBot.get(String(r.conversation_id)) || "",
          when: r.interval_hours === 1 ? "Every hour" : `${r.interval_hours === 168 ? "Every week" : "Every day"}${r.next_run_at ? ` · ${new Date(String(r.next_run_at)).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}` : ""}`,
          instructions: r.goal || "",
          lastRun: r.last_result ? `${new Date(String(r.updated_at)).toLocaleString()} · ${String(r.last_result).slice(0, 80)}` : "",
          sub: r.next_run_at ? `Next ${new Date(String(r.next_run_at)).toLocaleString()}` : "",
        }));
      }
      
      let vaultItems: unknown[] = [], memories: unknown[] = [], memoryIds: string[] = [], customSkills: Record<string, unknown[]> = {}, connected: Record<string, boolean> = {};
      const appAccounts: Record<string, string[]> = {}; const toolPerm: Record<string, string> = {}; let toolPermUnavailable = false;
      if (userData.user) {
        const [v, mem, sk] = await Promise.all([
          supabase.from("vault_items").select("id,kind,title,detail").eq("user_id", userData.user.id).limit(100),
          supabase.from("agent_memories").select("id,content").eq("user_id", userData.user.id).order("created_at",{ascending:false}).limit(100),
          supabase.from("bot_skills").select("id,bot_id,name,description,instructions,enabled,created_at").eq("user_id", userData.user.id).limit(200),
        ]);
        if (v.error || mem.error || sk.error) throw (v.error || mem.error || sk.error);
        const vaultType = (k: string) => /login/i.test(k) ? "Logins" : /card|pay/i.test(k) ? "Payments" : "Contact info";
        vaultItems = (v.data||[]).map((x:any)=>({id:x.id,type:vaultType(String(x.kind||"")),title:x.title||x.kind,name:x.title||x.kind,sub:x.detail||x.kind,detail:x.detail||""}));
        memories = (mem.data||[]).map((x:any)=>String(x.content||""));
        memoryIds = (mem.data||[]).map((x:any)=>String(x.id));
        for (const x of (sk.data||[]) as any[]) (customSkills[x.bot_id]=customSkills[x.bot_id]||[]).push({id:x.id,name:x.name,when:x.description||"",body:x.instructions||"",on:x.enabled!==false,addedBy:displayName||email,addedAt:x.created_at?Date.parse(x.created_at):undefined});
        try { const { integrationAccounts, integrationPermissions } = await import("@/lib/ceyo/integrations.functions");
          const [accts, permsEarly]: any[] = await Promise.all([(integrationAccounts as any)({data:{}}), (integrationPermissions as any)({data:{}}).catch(() => null)]);
          for (const a of (accts?.accounts||accts||[])) { if (String(a.status||"").toUpperCase() !== "ACTIVE") continue; const key = String(a.app||a.toolkit||a.slug||"").toLowerCase().replace(/\s/g,""); if (!key) continue; connected[key]=true; (appAccounts[key]=appAccounts[key]||[]).push(String(a.label||a.email||"Connected account")); }
          const perms:any = permsEarly;
          if (!perms) toolPermUnavailable = true;
          for (const [slug, modes] of Object.entries((perms?.permissions || {}) as Record<string, { write?: string }>)) {
            const write = modes?.write; if (write) toolPerm[slug.toLowerCase().replace(/\s/g,"")] = write === "allow" ? "Always allow" : write === "deny" ? "Never" : "Ask first";
          }
        } catch { toolPermUnavailable = true; }
      }
      let devices: unknown[] = [{ name: navigator.userAgent.includes("Android") ? "Android" : "This device", sub: "Current session", this: true }];
      let extra: Record<string, unknown> = {};
      if (userData.user) {
        try {
          const { listDeviceSessions, deviceLabel } = await import("@/pages/ceyo/deviceSessions");
          const rows = await listDeviceSessions();
          if (rows.length) devices = rows.map((r) => ({ id: r.id, name: deviceLabel(r.user_agent), this: !!r.is_current,
            sub: `${r.is_current ? "This device" : "Signed in"}${r.last_active_at ? ` · Last active ${new Date(r.last_active_at).toLocaleString()}` : ""}` }));
        } catch { /* RPC unavailable: current-device row above stays honest */ }
        try {
          const { preview } = await loadPreviewSettings(userData.user.id);
          const { data: prof } = await supabase.from("profiles").select("phone_e164").eq("id", userData.user.id).maybeSingle();
          const phone = (prof as { phone_e164?: string } | null)?.phone_e164 || "";
          extra = {
            passkeys: (preview.passkeys || []).map((k) => ({ id: k.id, name: k.name, added: k.added, when: k.added })),
            texting: { linked: !!phone, phone, email: "" },
            autoReview: preview.autoReview || "on",
            permRules: preview.permRules || { alwaysAsk: [], allow: [] },
            autoTopup: !!preview.autoTopup, autoTopupAmt: preview.autoTopupAmt || "$10", autoTopupBelow: preview.autoTopupBelow ?? 5,
            computerResetAt: preview.computerResetAt || "",
            dataSharing: typeof preview.dataSharing === "boolean" ? preview.dataSharing : null, usageAlerts: typeof preview.usageAlerts === "boolean" ? preview.usageAlerts : null,
            // Data-sharing client consumer: mirror the opt-out where
            // observability/client.ts optedOut() can read it synchronously.
            ...(function () { try { localStorage.setItem("ceyo_data_sharing", preview.dataSharing === true ? "on" : "off"); } catch { /* optional */ } return {}; })(),
            notif: !!preview.notif, payoutDest: preview.payoutDest || "", payoutMethod: preview.payoutMethod || "",
            coreSkills: preview.coreSkills || {}, prefs: preview.prefs || {},
            email, displayName,
            lang: profileLang === "ar" ? "العربية" : profileLang === "en" ? "English" : undefined,
            tz: (() => { try { return localStorage.getItem("ceyo_timezone") || Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch { return ""; } })(),
            appAccounts, toolPerm, toolPermUnavailable,
          };
        } catch { extra.settingsError = true; extra.dataSharing = null; extra.usageAlerts = null; try { localStorage.setItem("ceyo_data_sharing", "off"); } catch { /* optional */ } }
        try {
          const { getUsageStatus } = await import("@/lib/ceyo/usage.functions");
          const u: any = await (getUsageStatus as any)();
          extra.usage = { plan: u.plan, pct: u.tokenLimit > 0 ? (u.tokensToday / u.tokenLimit) * 100 : 0, voiceMinutes: u.voiceMinutesToday ?? 0 };
        } catch { extra.usageUnavailable = true; /* honest unavailable, never the seeded 75% */ }
      }
      let library: Record<string, string[][]> = {};
      for (const b of bots) library[b.id] = [];
      if (userData.user) {
        const { data: docs, error: dErr } = await supabase.from("agent_documents")
          .select("id,name,created_at,bot_id").eq("user_id", userData.user.id).order("created_at", { ascending: false }).limit(200);
        if (dErr) throw dErr;
        for (const d of (docs || []) as Array<Record<string, unknown>>) {
          const key = String(d.bot_id || bots.find((b) => b.primary)?.id || "");
          if (key) (library[key] = library[key] || []).push([String(d.name || "file"), new Date(String(d.created_at)).toLocaleDateString(), String(d.id)]);
        }
      }
      let giftCards: Array<{ plan: string; period: string; code: string; redeemed: boolean }> = [];
      if (userData.user) {
        try {
          const { listGiftCards } = await import("@/lib/payments/giftCards");
          giftCards = (await listGiftCards())
            .filter((c) => c.status !== "pending")
            .map((c) => ({ plan: c.tier.charAt(0).toUpperCase() + c.tier.slice(1),
              period: c.interval === "yearly" ? "1 year" : "1 month",
              code: c.code, redeemed: c.status === "redeemed" }));
        } catch { /* gift list unavailable: empty, never invented */ }
      }
      let earn: { earned: number; signups: number; paid: number; code?: string } = { earned: 0, signups: 0, paid: 0 };
      if (userData.user) {
        try {
          const { data: summary } = await (supabase as any).rpc("my_referral_summary");
          if (summary && typeof summary.signups === "number") earn = {
            signups: summary.signups, paid: summary.paid || 0,
            earned: Array.isArray(summary.earnings) ? summary.earnings.reduce((n: number, e: any) => n + (Number(e?.share) || 0), 0) : 0,
            code: typeof summary.code === "string" ? summary.code : undefined,
          };
        } catch { /* earn stays zeroed rather than invented */ }
      }
      // A slower earlier loadData must not overwrite a newer one (e.g. a
      // refresh started before a bot delete resurrecting the deleted bot).
      const approvalState = userData.user ? await approvalsPromise : { approvals: [], error: false };
      if (alive && seq === loadSeq.current) {
        try { const { getVoices } = await import("@/lib/audio/voiceClient"); const vs: any[] = await getVoices().catch(() => []); if (vs.length) send("voices", vs.map((v) => String(v.name || v.id)).filter(Boolean).slice(0, 30)); } catch { /* picker toasts honestly */ }
        const full = { bots, routines, connected, library, initials, vaultItems, memories, memoryIds, customSkills, devices, earn, giftCards, loadError: loadPartialError, ownerId: userData.user?.id || "", email, displayName, appAccounts, toolPerm, toolPermUnavailable, approvals: approvalState.approvals, approvalsError: approvalState.error, ...extra };
        if (full.ownerId) shellDataCache = { ownerId: full.ownerId, data: full };
        if (full.ownerId) writeCache("shellHome", { bots, initials, email, displayName, prefs: (extra as any).prefs || {} }, full.ownerId);
        sendData(full);
      }
    }

    async function loadThread(botId: string) {
      const tSeq = (threadSeq.current.get(botId) || 0) + 1;
      threadSeq.current.set(botId, tSeq);
      const bot = botsRef.current.find((b) => b.id === botId);
      let sessionId = sessionByBot.current.get(botId);
      if (!sessionId) {
        if (bot?.group) {
          const { sessions } = await agentApi.sessions();
          sessionId = sessions.find((s) => (s as { groupId?: string }).groupId === botId)?.id;
          if (!sessionId) {
            // Older groups may predate the welcome conversation; create the
            // group conversation itself (same shape saveGroup creates).
            const u = await requireUser();
            const { data, error } = await (supabase as any).from("conversations")
              .insert({ user_id: u.id, group_id: botId, bot_id: bot.members?.[0] || null, title: bot.name })
              .select("id").single();
            if (error) throw error;
            sessionId = data.id;
          }
        } else {
          sessionId = (await agentApi.openBotThread(botId)).session.id;
        }
        sessionByBot.current.set(botId, sessionId);
      }
      const { events } = await agentApi.events(sessionId, { botIdHint: bot?.group ? undefined : botId });
      const messages = shellMessagesFromEvents(events as Array<Record<string, unknown>>);
      if (alive && threadSeq.current.get(botId) === tSeq) send("thread", { botId, messages });
      return messages;
    }

    // Start loading immediately (parallel with preview fetch + iframe
    // parse). One retry: a transient bootstrap failure left an empty
    // shell that looked like all the user's work was gone.
    const initialLoad = loadData().catch(async () => { await new Promise((r) => setTimeout(r, 1500)); await loadData(); })
      .catch(() => { if (!latestData) { setRevealed(true); toast("Could not load your data. Pull to retry."); } });
    // Android hardware back: while the preview has somewhere to go
    // back to (inner stack or an overlay), it wins over route back/exit.
    const unregisterBack = registerBackInterceptor(() => {
      const s = navStateRef.current;
      if (s.depth > 1 || s.overlay) { send("back", {}); return true; }
      return false;
    });
    const onMessage = async (e: MessageEvent) => {
      if (e.source !== frameRef.current?.contentWindow) return;
      if (e.origin !== window.location.origin && e.origin !== "null") return;
      const m = e.data as Record<string, unknown> | null;
      if (!m?.ceyoShell) return;
      try {
        switch (m.action) {
          case "dataApplied": setRevealed(true); break;
          case "ready": {
            postViewport();
            if (latestData) send("data", latestData);
            await initialLoad.catch(() => {});
            const chatBot = initialParamsFromLocation(window.location.pathname, window.location.search).params.id;
            if (window.location.search.includes("chat=bot") && chatBot) await loadThread(chatBot).catch(() => {});
            break;
          }
          case "openThread": await loadThread(String(m.botId)); void refreshApprovals(); break;
          case "send": {
            const botId = String(m.botId);
            if (!sessionByBot.current.has(botId)) await loadThread(botId).catch(() => {});
            const sessionId = sessionByBot.current.get(botId);
            if (!sessionId) { toast("Couldn't open this chat"); break; }
            
            try {
            for (const f of ((m.files as Array<Record<string,unknown>>)||[])) {
              const u = await requireUser();
              const { error } = await supabase.from("agent_documents").insert({ user_id: u.id, bot_id: botsRef.current.some((b) => b.id === botId && !b.group) ? botId : null, name: String(f.name||"file"), mime: String(f.mime||"application/octet-stream"), content: String(f.data||"") });
              if (error) throw new Error(`Could not save ${String(f.name || "file")}`);
            }
            const sentAt = Date.now();
            await agentApi.send(sessionId, String(m.text || ""), (m.images as string[])||[]);
            // agentApi.send resolves on insert; the reply streams
            // server-side and is saved async. Poll the thread until a
            // bot message newer than this send is persisted (cap ~3min
            // for long tool turns), instead of stopping at 35s.
            void (async () => {
              for (const delay of [3000, 2000, 3000, 4000, 6000, 7000, 10000, 15000, 20000, 25000, 30000, 35000]) {
                await new Promise((r) => setTimeout(r, delay));
                if (!alive) return;
                const msgs = await loadThread(botId).catch(() => null);
                void refreshApprovals();
                if (msgs?.some((x) => x.from === "bot" && (x.ts || 0) >= sentAt - 5000)) return;
              }
            })();
            } catch (err) {
              // Draft was cleared optimistically in the shell; give the
              // text back instead of losing the user's work on a failure.
              send("draft", { botId, text: String(m.text || "") });
              throw err;
            }
            break;
          }
          case "themeSave": { try { localStorage.setItem("megsy_theme", String(m.theme || "dark"));
            // Same theme on web and app: persist in account prefs too.
            void (async () => { try { const u = await requireUser(); const { preview } = await loadPreviewSettings(u.id); await savePreviewSettings(u.id, { prefs: { ...((preview.prefs as Record<string, unknown>) || {}), theme: String(m.theme || "dark") } }); } catch { /* local theme still applied */ } })(); const t = m.theme === "system" ? (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light") : m.theme; document.documentElement.setAttribute("data-theme", String(t)); document.documentElement.classList.toggle("dark", t === "dark"); } catch {} break; }
          case "createBot": {
            if (!isValidBotName(m.name)) { toast(BOT_NAME_TOO_LONG); send("botSubmitFailed", {}); break; }
            // One in-flight creation per shell: a double submit (Enter +
            // tap, slow create+reload) joins the same creation instead
            // of inserting a duplicate Bot.
            if (!createBotInFlightRef.current) {
              createBotInFlightRef.current = (async () => {
                const { agent } = await agentApi.createAgent({
                  name: String(m.name).trim(), description: String(m.persona || ""), prompt: String(m.persona || ""),
                  color: agentColorForPreviewHex(normalizeBotColor(m.color)) as never, look: { shape: normalizeBotShape(m.shape), hex: normalizeBotColor(m.color) },
                });
                await loadData();
                return agent?.id || null;
              })().finally(() => { createBotInFlightRef.current = null; });
            }
            const createdId = await createBotInFlightRef.current;
            toast("Bot created");
            if (createdId) send("botCreated", { botId: createdId }); else send("botSubmitFailed", {});
            break;
          }
          case "editBot": case "editBotFull": {
            const cur = botsRef.current.find((b) => b.id === m.botId);
            if (!cur || cur.group) { toast("That Bot is not available"); break; }
            if (!isValidBotName(typeof m.name === "string" && m.name.trim() ? m.name : cur.name)) { toast(BOT_NAME_TOO_LONG); break; }
            // Persona: editBotFull carries the field explicitly, so an
            // emptied field really clears it. Avatar sheet sends no
            // persona/name at all (avatarOnly) and changes look only.
            const persona = m.action === "editBotFull" && typeof m.persona === "string" ? m.persona.trim() : null;
            await agentApi.updateAgent(String(m.botId), {
              name: m.avatarOnly ? cur.name : String(m.name || cur.name).trim(),
              description: persona !== null ? persona : cur.description || "",
              prompt: persona !== null ? persona : cur.prompt ?? "",
              color: (m.color ? agentColorForPreviewHex(normalizeBotColor(m.color)) : cur.agentColor || "aurora") as never,
              look: { shape: normalizeBotShape(m.shape || cur.shape), hex: normalizeBotColor(m.color || cur.color) },
              // Edit Bot voice/speed/language were posted but dropped here.
              ...(m.voice || m.speed || m.language ? { voiceSettings: {
                voice: String(m.voice || cur.voiceSettings?.voice || "Liora"),
                language: String(m.language || cur.voiceSettings?.language || "Auto"),
                speed: parseFloat(String(m.speed || cur.voiceSettings?.speed || 1)) || 1,
                ...(cur.voiceSettings?.autoVoiceId ? { autoVoiceId: cur.voiceSettings.autoVoiceId } : {}),
              } } : {}),
            });
            await loadData(); toast("Saved"); send("botSaved", {}); break;
          }
          case "deleteBot": {
            const victim = botsRef.current.find((b) => b.id === m.botId && !b.group);
            if (!victim) { toast("That Bot is not available"); break; }
            await agentApi.deleteAgent(victim.id);
            sessionByBot.current.delete(victim.id);
            if (victim.primary) {
              const next = botsRef.current.find((b) => !b.group && b.id !== victim.id);
              // Promote for real; loadData's local bots[0].primary fallback
              // alone left profiles.primary_bot_id pointing at a deleted bot.
              if (next) await agentApi.makePrimary(next.id).catch(() => {});
            }
            await loadData(); toast("Bot deleted"); break;
          }
          case "makePrimary": {
            const target = botsRef.current.find((b) => b.id === m.botId && !b.group);
            if (!target) { toast("That Bot is not available"); break; }
            await agentApi.makePrimary(target.id); await loadData(); toast("Primary Bot updated"); break;
          }
          case "createGroup": {
            const members = ((m.memberIds as string[]) || []).filter((id) => botsRef.current.some((b) => b.id === id && !b.group));
            if (members.length < 2) { toast("Pick at least two Bots"); break; }
            if (String(m.name || "").trim() && !isValidBotName(m.name)) { toast(GROUP_NAME_TOO_LONG); break; }
            await agentApi.saveGroup({ name: String(m.name || "Group").trim(), coordinatorId: members[0], memberIds: members, category: "" });
            await loadData(); toast("Group created"); break;
          }
          case "voice": {
            // Real LiveKit call via CallHost's invoke event (primary bot).
            { const vb = botsRef.current.find((b) => b.id === m.botId);
              if (!vb || vb.group) { toast("Voice calls need a single Bot, not a group"); break; }
              if (vb.primary) localStorage.setItem("ceyo_primary_bot", JSON.stringify({ id: vb.id, name: vb.name, isDefault: true }));
              window.dispatchEvent(new CustomEvent("ceyo-voice-invoke", { detail: { invokedAt: Date.now(), botId: vb.id } }));
              // Single voice UI: preview voice screen paints; React call
              // host runs minimized (engine + incoming overlay only).
              import("@/lib/calls/callStore").then(({ calls }) => {
                const iv = setInterval(() => { if (calls.get().active) { calls.minimize(true); clearInterval(iv); } }, 300);
                setTimeout(() => clearInterval(iv), 15000);
              }).catch(() => {}); }
            break;
          }
          case "library": {
            const u = await requireUser();
            const { data: docs, error } = await supabase.from("agent_documents").select("id,name,created_at,bot_id")
              .eq("user_id", u.id).eq("bot_id", String(m.botId)).order("created_at",{ascending:false}).limit(100);
            if (error) throw error;
            send("library", { [String(m.botId)]: ((docs||[]) as Array<Record<string,unknown>>).map((d) =>
              [String(d.name||"file"), new Date(String(d.created_at)).toLocaleDateString(), String(d.id)]) });
            break;
          }
          case "skills": {
            const u = await requireUser();
            const { data: skills, error } = await supabase.from("bot_skills").select("id,name,description,instructions,enabled")
              .eq("user_id", u.id).eq("bot_id",String(m.botId)).limit(100);
            if (error) throw error;
            await loadData();
            toast(skills?.length?`${skills.length} custom skill(s) on this bot`:"No custom skills yet");
            break;
          }

          case "computer": {
            const botId = String(m.botId || "");
            const bot = botsRef.current.find((b) => b.id === botId);
            if (!bot || bot.group) { send("computer", { status: "unavailable", botId }); break; }
            try {
              const { data: sess } = await supabase.auth.getSession();
              const token = sess.session?.access_token;
              if (!token) throw new Error("Sign in again");
              const res = await fetch("/api/bot-profile", {
                method: "POST",
                headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
                body: JSON.stringify({ botId }),
                signal: AbortSignal.timeout(8000),
              });
              if (!res.ok) throw new Error("unavailable");
              const json = await res.json().catch(() => null);
              const c = json?.computer;
              if (c && typeof c.live === "boolean") {
                send("computer", { status: c.live ? "live" : "idle", botId,
                  liveUrl: c.live && typeof c.liveUrl === "string" && c.liveUrl.startsWith("https://") ? c.liveUrl : undefined,
                  expiresAt: typeof c.expiresAt === "string" ? c.expiresAt : undefined });
              } else if (Array.isArray(json?.browserSession)) {
                send("computer", { status: json.browserSession.length ? "live" : "idle", botId });
              } else send("computer", { status: "unavailable", botId });
            } catch { send("computer", { status: "unavailable", botId }); }
            break;
          }
          case "navState": navStateRef.current = { depth: Number(m.depth) || 1, overlay: String(m.overlay || "") }; break;
          case "refresh": await loadData(); break;
          case "approval": {
            // Real claim+execute of the stored request. The old handler only
            // sent a chat sentence ("I approve…") and never claimed the row,
            // so nothing ran and the card stayed pending server-side.
            const approvalId = String(m.approvalId || "");
            const botId = String(m.botId || botsRef.current.find((b) => b.primary)?.id || "");
            if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(approvalId)) {
              toast("That approval is no longer available — reopen the chat"); void refreshApprovals(); break;
            }
            if (approvalsBusyRef.current.has(approvalId)) break;
            approvalsBusyRef.current.add(approvalId);
            try {
              const { integrationApproval, integrationApprovalStatus } = await import("@/lib/ceyo/integrations.functions");
              const approved = m.value !== "deny";
              let result: any = await (integrationApproval as any)({ data: { id: approvalId, approved, always: m.value === "always" } });
              // Another tap/device may hold the claim: poll the real status
              // instead of claiming success or spinning forever.
              for (let i = 0; result?.status === "running" && i < 10; i++) {
                await new Promise((r) => setTimeout(r, 3000));
                result = await (integrationApprovalStatus as any)({ data: { id: approvalId } }).catch(() => result);
              }
              const status = String(result?.status || "failed");
              // Continue the bot from the exact step it stopped at (same
              // contract as HubChat's IntegrationApprovalCard onApproved).
              let notified = false;
              if ((status === "completed" || status === "rejected") && botId) {
                if (!sessionByBot.current.has(botId)) await loadThread(botId).catch(() => {});
                const sid = sessionByBot.current.get(botId);
                if (sid) {
                  await agentApi.sendInternal(sid, status === "rejected"
                    ? "I denied that action. Do not proceed with it; continue without it or ask me what to do instead."
                    : "I approved that action and it ran. Continue from the exact step you stopped at without redoing finished steps.")
                    .then(() => { notified = true; }).catch(() => {});
                }
              }
              toast(status === "completed"
                ? (m.value === "always" ? "Approved and done — always allow saved" : "Approved and done") + (notified ? "" : ". Send a message so your Bot continues")
                : status === "rejected" ? "Denied — nothing ran"
                : status === "expired" ? "That approval expired — ask your Bot again"
                : status === "running" ? "Still running — check the chat in a moment; do not tap again"
                : "That action did not finish — check the chat before trying again");
            } catch (err) {
              // Server errors here can mean "ran, receipt failed — do not
              // repeat": surface the exact message, never a generic retry.
              toast(err instanceof Error ? err.message : "Approval failed — check the chat before trying again");
            } finally {
              approvalsBusyRef.current.delete(approvalId);
              await refreshApprovals();
              if (botId) await loadThread(botId).catch(() => {});
            }
            break;
          }
          case "pin": await agentApi.setMessagePinned(String(m.messageId), m.pinned !== false); toast(m.pinned === false ? "Unpinned" : "Pinned"); break;
          case "msgEdit": await agentApi.editMessage(String(m.messageId), String(m.text)); await loadThread(String(m.botId)); toast("Message edited"); break;
          case "msgDelete": await agentApi.deleteMessage(String(m.messageId)); await loadThread(String(m.botId)); toast("Message deleted"); break;
          case "groupEdit": { const g=botsRef.current.find(b=>b.id===m.id); const members=(m.memberIds as string[])||[]; if(members.length<2){toast("Pick at least two Bots");break;} if(!isValidBotName(typeof m.name==="string"&&m.name.trim()?m.name:g?.name||"Group")){toast(GROUP_NAME_TOO_LONG);break;} await agentApi.saveGroup({id:String(m.id),name:String(m.name||g?.name||"Group").trim(),coordinatorId:members[0],memberIds:members,category:""});
            if (g?.instructions) { const u=await requireUser(); await checked((supabase as any).from("bot_groups").update({description:g.instructions}).eq("id",String(m.id)).eq("owner_id",u.id).select("id"), "saved"); }
            await loadData(); toast("Group saved"); break; }
          case "groupDelete": await agentApi.deleteGroup(String(m.id)); await loadData(); toast("Group deleted"); break;
          case "groupInstructions": {
            // Stored on the group itself — never overwrites a member Bot's prompt.
            const u = await requireUser();
            await checked((supabase as any).from("bot_groups").update({ description: String(m.text || "").slice(0, 1000) })
              .eq("id", String(m.id)).eq("owner_id", u.id).select("id"), "saved");
            await loadData(); toast("Instructions saved"); break; }
          case "routineCreate": {
            const u = await requireUser();
            const botId = String(m.botId || botsRef.current.find((b) => b.primary)?.id || "");
            const bot = botsRef.current.find((b) => b.id === botId);
            if (!bot) { toast("Pick a Bot for this routine"); break; }
            if (!sessionByBot.current.has(botId)) await loadThread(botId).catch(() => {});
            const conversationId = sessionByBot.current.get(botId);
            if (!conversationId) throw new Error("Could not open this Bot's chat for the routine");
            const sched = routineSchedule(String(m.when || ""));
            const { error } = await supabase.from("agent_routines").insert({
              user_id: u.id, conversation_id: conversationId, title: String(m.name).slice(0, 80),
              goal: String(m.name), active: true, interval_hours: sched.intervalHours, next_run_at: sched.nextRunAt,
            } as never);
            if (error) throw error;
            await loadData(); toast("Routine added"); break; }
          case "routineRun": { const botId=String(m.botId||botsRef.current.find(b=>b.primary)?.id||""); let started=false; if(botId){ if(!sessionByBot.current.has(botId)) await loadThread(botId).catch(()=>{}); const sid=sessionByBot.current.get(botId); if(sid){ await agentApi.send(sid,`Run this routine now: ${String(m.name||"")}`); started=true; } } toast(started?"Routine started":"Could not start the routine — open the Bot chat and try again"); break; }
          case "routineDelete": { const u=await requireUser(); await checked(supabase.from("agent_routines").delete().eq("id",String(m.id)).eq("user_id",u.id).select("id"), "deleted"); await loadData(); toast("Routine deleted"); break; }
          case "skillSave": { const u=await requireUser(); if(!String(m.name||"").trim()){toast("Name the skill first");break;} const {error}=await supabase.from("bot_skills").insert({user_id:u.id,bot_id:String(m.botId),name:String(m.name).trim(),description:String(m.when||""),instructions:String(m.body||""),enabled:true}); if(error) throw error; await loadData(); toast("Skill saved"); break; }
          case "skillToggle": { const u=await requireUser(); const {data,error}=await supabase.from("bot_skills").select("enabled").eq("id",String(m.id)).eq("user_id",u.id).maybeSingle(); if(error) throw error; if(!data) throw new Error("Skill not found"); await checked(supabase.from("bot_skills").update({enabled:!(data as any).enabled}).eq("id",String(m.id)).eq("user_id",u.id).select("id"), "updated"); await loadData(); toast((data as any).enabled ? "Skill off" : "Skill on"); break; }
          case "skillDelete": { const u=await requireUser(); await checked(supabase.from("bot_skills").delete().eq("id",String(m.id)).eq("user_id",u.id).select("id"), "deleted"); await loadData(); toast("Skill deleted"); break; }
          case "skillDesc": { const u=await requireUser(); await checked(supabase.from("bot_skills").update({description:String(m.text||"")}).eq("id",String(m.id)).eq("user_id",u.id).select("id"), "saved"); await loadData(); toast("Saved"); break; }
          case "fileDelete": { const u=await requireUser(); await checked(supabase.from("agent_documents").delete().eq("id",String(m.id)).eq("user_id",u.id).select("id"), "deleted");
            if (m.botId) { const { data: docs } = await supabase.from("agent_documents").select("id,name,created_at").eq("user_id",u.id).eq("bot_id",String(m.botId)).order("created_at",{ascending:false}).limit(100);
              send("library", { [String(m.botId)]: ((docs||[]) as any[]).map((d) => [String(d.name||"file"), new Date(String(d.created_at)).toLocaleDateString(), String(d.id)]) }); }
            toast("File deleted"); break; }
          case "vaultDelete": { const u=await requireUser(); await checked(supabase.from("vault_items").delete().eq("id",String(m.id)).eq("user_id",u.id).select("id"), "deleted"); await loadData(); toast("Vault item deleted"); break; }
          case "voiceEnd": window.dispatchEvent(new CustomEvent("ceyo-voice-end")); break;
          case "voiceMute": window.dispatchEvent(new CustomEvent("ceyo-voice-mute", { detail: { muted: !!m.muted } })); toast(m.muted ? "Muted" : "Unmuted"); break;
          case "integrationsLoad": {
            try { await sendIntegrations(); }
            catch (err) { send("integrations", { apps: [], accounts: {}, error: err instanceof Error ? err.message : "App connections are not available right now.", busy: "" }); }
            break;
          }
          case "connectApp": {
            if (m.hasSetup) { toast("API-key setup for this app is not available yet — your keys were not stored"); send("integrations", { busy: "" }); break; }
            const slug = String(m.app);
            try {
              const backend = await import("@/lib/integrationBackend");
              const item = intItemFor(slug);
              const before = await intActiveCount(slug).catch(() => 0);
              const result: any = await Promise.race([backend.startIntegrationConnection(item as any, undefined, { sameTab: true }), new Promise((_, rej) => setTimeout(() => rej(new Error('Connection did not start. Try again.')), 15000))]);
              if (result.mode === "needs_oauth_app") {
                send("integrations", { oauth: { slug, docsUrl: result.needsOAuthApp?.docsUrl || "" }, busy: "" });
                break;
              }
              if (result.mode === "redirect") break; // navigating to the provider in this tab
              await intWaitConnected(slug, before, result.popup || null);
              await sendIntegrations({ busy: "", oauth: null });
              await loadData(); toast(`${item.name} connected`);
            } catch (err) { send("integrations", { busy: "" }); throw err; }
            break;
          }
          case "connectOAuthApp": {
            const slug = String(m.app);
            const clientId = String(m.clientId || "").trim();
            const clientSecret = String(m.clientSecret || "").trim();
            m.clientSecret = ""; // never retained beyond this call
            try {
              if (!clientId || !clientSecret) { toast("Enter both the Client ID and Client Secret"); send("integrations", { busy: "" }); break; }
              const backend = await import("@/lib/integrationBackend");
              const item = intItemFor(slug);
              const before = await intActiveCount(slug).catch(() => 0);
              const result: any = await Promise.race([backend.startOAuthAppConnection(item as any, clientId, clientSecret, { sameTab: true }), new Promise((_, rej) => setTimeout(() => rej(new Error('Connection did not start. Try again.')), 15000))]);
              if (result.mode === "redirect") break;
              await intWaitConnected(slug, before, result.popup || null);
              await sendIntegrations({ busy: "", oauth: null });
              await loadData(); toast(`${item.name} connected`);
            } catch (err) { send("integrations", { busy: "" }); throw err; }
            break;
          }
          case "disconnectApp": {
            const slug = String(m.app);
            try {
              const backend = await import("@/lib/integrationBackend");
              const { integrationAccounts } = await import("@/lib/ceyo/integrations.functions");
              const accts: any = await (integrationAccounts as any)({ data: {} });
              const active = (accts?.accounts || []).filter((a: any) =>
                String(a.status || "").toUpperCase() === "ACTIVE" &&
                backend.canonicalAppSlug(a.app) === backend.canonicalAppSlug(slug));
              const target = m.accountId ? active.find((a: any) => String(a.id) === String(m.accountId))
                : active.length === 1 ? active[0] : null;
              if (!target?.id) {
                send("integrations", { busy: "" });
                toast(active.length > 1 ? "Choose the account to disconnect" : "No connected account found for this app");
                break;
              }
              await backend.disconnectIntegration(intItemFor(slug) as any, String(target.id));
              await sendIntegrations({ busy: "" });
              await loadData(); toast("Disconnected");
            } catch (err) { send("integrations", { busy: "" }); throw err; }
            break;
          }
          case "vaultSecretAdd": {
            await requireUser();
            // Server encrypts (AES-256-GCM) and returns masked metadata
            // only. On failure this throws -> honest toast, no fake
            // "saved" label (the old saveSecret discarded the key).
            const { saveVaultSecret } = await import("@/lib/ceyo/vaultSecrets.functions");
            const saved = await saveVaultSecret({ data: { kind: "api_key", title: String(m.name || "API key").slice(0, 100), detail: "", secret: String(m.secret || "") } });
            await loadData();
            toast(`Key saved to vault (${saved.masked})`); break;
          }
          case "vaultAdd": {
            const { data: u } = await supabase.auth.getUser();
            if (!u.user) throw new Error("Sign in again");
            const kindLabel = String(m.kind || "Contact info");
            const kind = /login/i.test(kindLabel) ? "login" : /pay|card/i.test(kindLabel) ? "card" : "contact";
            const { validateVaultDetail } = await import("@/lib/ceyo/content");
            const detail = validateVaultDetail(kind, String(m.detail || "").slice(0, 160));
            if (/\d{12,}/.test(detail.replace(/[\s-]/g, ""))) throw new Error("Never store a full card number — last 4 digits only");
            const { error } = await (supabase as any).from("vault_items").insert({ user_id: u.user.id, kind, title: String(m.name).slice(0, 100), detail });
            if (error) throw error;
            await loadData();
            toast("Saved to vault"); break;
          }
          case "memoryImport": {
            const u = await requireUser();
            const { error } = await (supabase as any).from("agent_memories").insert({ user_id: u.id, content: String(m.text).slice(0, 8000) });
            if (error) throw error;
            await loadData(); toast("Memory imported"); break;
          }
          case "feedback": {
            const u = await requireUser();
            const { error } = await (supabase as any).from("agent_documents").insert({ user_id: u.id, name: "Feedback", mime: "text/plain", content: String(m.text).slice(0, 4000) });
            if (error) throw error;
            toast("Feedback saved. Thank you"); break;
          }
          case "referralLink": {
            // Real owner-bound code (same RPC as CeyoSettings Referrals);
            // the old ceyo.si/r/<uid8> link matched no route and no code.
            const { data: summary, error } = await (supabase as any).rpc("my_referral_summary");
            if (error || !summary?.code) throw new Error("Referral link is not available yet");
            const link = `${window.location.origin}/auth?mode=signup&ref=${summary.code}`;
            try { await navigator.clipboard.writeText(link); toast("Referral link copied"); }
            catch { toast(`Copy your referral link: ${link}`); }
            break;
          }
          case "deleteAccount": navigateRef.current("/settings/delete-account?real=1"); break;
          case "deviceSignOutOthers": {
            const { revokeOtherDeviceSessions } = await import("@/pages/ceyo/deviceSessions");
            await revokeOtherDeviceSessions(); await loadData(); toast("Other devices signed out"); break;
          }
          case "deviceSignOut": {
            if (m.current) { const { signOutEverywhere } = await import("@/lib/signOutEverywhere"); await signOutEverywhere("/auth?mode=signup"); }
            else {
              const { revokeOtherDeviceSessions } = await import("@/pages/ceyo/deviceSessions");
              await revokeOtherDeviceSessions(); await loadData();
              toast("Signed out other devices (per-device sign-out is not available)");
            }
            break;
          }
          case "passkeyAdd": {
            const { data: u } = await supabase.auth.getUser();
            if (!u.user || !window.PublicKeyCredential) throw new Error("Passkeys are not available on this device");
            const cred = (await navigator.credentials.create({ publicKey: {
              challenge: crypto.getRandomValues(new Uint8Array(32)),
              rp: { name: "Ceyo", id: location.hostname },
              user: { id: new TextEncoder().encode(u.user.id), name: u.user.email || "ceyo", displayName: u.user.email || "Ceyo" },
              pubKeyCredParams: [{ type: "public-key", alg: -7 }, { type: "public-key", alg: -257 }],
              authenticatorSelection: { residentKey: "preferred", userVerification: "preferred" },
              attestation: "none", timeout: 60_000,
            } })) as PublicKeyCredential | null;
            if (!cred) throw new Error("Passkey creation was cancelled");
            const { preview } = await loadPreviewSettings(u.user.id);
            const entry = { id: b64url(cred.rawId), name: navigator.userAgent.includes("Android") ? "Android device" : "This device",
              added: new Date().toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }),
              transports: (cred.response as AuthenticatorAttestationResponse).getTransports?.() || [] };
            await savePreviewSettings(u.user.id, { passkeys: [...(preview.passkeys || []).filter((k) => k.id !== entry.id), entry] });
            await loadData(); toast("Passkey added"); break;
          }
          case "passkeyDelete": {
            const { data: u } = await supabase.auth.getUser();
            if (!u.user) throw new Error("Sign in again");
            const { preview } = await loadPreviewSettings(u.user.id);
            await savePreviewSettings(u.user.id, { passkeys: (preview.passkeys || []).filter((k) => k.id !== String(m.id)) });
            await loadData(); toast("Passkey removed from Ceyo"); break;
          }
          case "textingLink": {
            const { normalizeE164 } = await import("@/lib/phone/phoneRules");
            const value = normalizeE164(String(m.phone));
            if (!value) throw new Error("Use international format, e.g. +20 101 234 5678");
            const u = await requireUser();
            const { error } = await supabase.from("profiles").update({ phone_e164: value } as never).eq("id", u.id);
            if (error) throw error;
            await loadData(); toast("Phone number saved — your Bots can call you"); break;
          }
          case "textingUnlink": {
            const u = await requireUser();
            const { error } = await supabase.from("profiles").update({ phone_e164: null } as never).eq("id", u.id);
            if (error) throw error;
            await loadData(); toast("Phone number removed"); break;
          }
          case "permMode": {
            const { data: u } = await supabase.auth.getUser();
            if (!u.user) throw new Error("Sign in again");
            await savePreviewSettings(u.user.id, { autoReview: String(m.mode) });
            toast(m.mode === "on" ? "Auto-review on — sensitive actions still ask you" : "Saved — sensitive actions still ask you");
            break;
          }
          case "permRuleAdd": case "permRuleRemove": {
            const { data: u } = await supabase.auth.getUser();
            if (!u.user) throw new Error("Sign in again");
            const { preview } = await loadPreviewSettings(u.user.id);
            const rules = preview.permRules || { alwaysAsk: [], allow: [] };
            const kind = m.kind === "allow" ? "allow" : m.kind === "never" ? "never" : "alwaysAsk";
            const text = String(m.text || "").trim();
            rules[kind] = m.action === "permRuleAdd"
              ? [...new Set([...(rules[kind] || []), text])].filter(Boolean)
              : (rules[kind] || []).filter((r) => r !== text);
            await savePreviewSettings(u.user.id, { permRules: rules });
            await loadData(); toast("Rule saved"); break;
          }
          case "autoTopup": {
            const { data: u } = await supabase.auth.getUser();
            if (!u.user) throw new Error("Sign in again");
            await savePreviewSettings(u.user.id, { autoTopup: !!m.on, autoTopupAmt: String(m.amt || "$10"), ...(m.below == null ? {} : { autoTopupBelow: Number(m.below) || 0 }) });
            toast(m.on ? "Auto top-up preference saved — no charge until credits launch" : "Auto top-up off");
            break;
          }
          case "computerReset": {
            const { data: u } = await supabase.auth.getUser();
            if (!u.user) throw new Error("Sign in again");
            const { error } = await (supabase as any).from("agent_browser_contexts")
              .update({ session_id: null, session_key_id: null, session_provider: null, session_connect_url: null, session_live_url: null, session_expires_at: null, lease_until: null })
              .eq("user_id", u.user.id);
            if (error) throw error;
            await savePreviewSettings(u.user.id, { computerResetAt: new Date().toLocaleDateString("en-US", { month: "short", day: "numeric" }) });
            await loadData(); toast("Computer reset — files and sign-ins kept"); break;
          }
          case "computerErase": {
            const { data: u } = await supabase.auth.getUser();
            if (!u.user) throw new Error("Sign in again");
            // Step-up: if a passkey is registered, erasing requires it.
            const { preview } = await loadPreviewSettings(u.user.id);
            if (preview.passkeys?.length && window.PublicKeyCredential) {
              const assertion = await navigator.credentials.get({ publicKey: {
                challenge: crypto.getRandomValues(new Uint8Array(32)), rpId: location.hostname,
                allowCredentials: preview.passkeys.map((k) => ({ type: "public-key" as const, id: fromB64url(k.id) })),
                userVerification: "preferred", timeout: 60_000,
              } });
              if (!assertion) throw new Error("Passkey confirmation cancelled — nothing erased");
            }
            const db = supabase as any;
            const contexts = await db.from("agent_browser_contexts").delete().eq("user_id", u.user.id).select("id");
            if (contexts.error) throw contexts.error;
            const docs = await db.from("agent_documents").delete().eq("user_id", u.user.id).select("id");
            if (docs.error) throw docs.error;
            let revoked = 0;
            try {
              const { desktopListDevices, desktopRevokeDevice } = await import("@/lib/ceyo/desktop.functions");
              for (const d of (await desktopListDevices()).devices as Array<{ id: string }>) {
                await desktopRevokeDevice({ data: { deviceId: d.id } }); revoked++;
              }
            } catch { /* no paired computers / desktop tables pending */ }
            await loadData();
            toast(`Computer erased: ${contexts.data?.length || 0} browser profile(s), ${docs.data?.length || 0} file(s), ${revoked} paired computer(s)`);
            break;
          }
          case "voicesLoad": {
            const { getVoices } = await import("@/lib/audio/voiceClient");
            const voices: any[] = await getVoices().catch(() => []);
            send("voices", voices.map((v) => String(v.name || v.id)).filter(Boolean).slice(0, 30));
            break;
          }
          case "searchReady": {
            // Search only saw already-opened threads; load the rest once.
            const missing = botsRef.current.filter((b) => !sessionByBot.current.has(b.id)).slice(0, 20);
            for (let i = 0; i < missing.length; i += 4) {
              await Promise.all(missing.slice(i, i + 4).map((b) => loadThread(b.id).catch(() => {})));
            }
            break;
          }
          case "botMenu": {
            // Home long-press menu: persist immediately in user_settings
            // prefs (DB), toast only after the write lands. Failure throws
            // -> error toast + resync below, never fake success.
            const u = await requireUser();
            const botId = String(m.botId || "");
            if (!botsRef.current.some((b) => b.id === botId)) { toast("That Bot is not available"); break; }
            const { preview } = await loadPreviewSettings(u.id);
            const prefs: Record<string, any> = { ...((preview.prefs as Record<string, any>) || {}) };
            const map = (k: string) => (prefs[k] = { ...(prefs[k] || {}) });
            const op = String(m.op || "");
            let done = "";
            if (op === "pin") { map("pinned")[botId] = !!m.on; done = m.on ? "Pinned" : "Unpinned"; }
            else if (op === "hide") { map("hidden")[botId] = !!m.on; done = m.on ? "Hidden" : "Unhidden"; }
            else if (op === "unread") { map("unread")[botId] = 1; done = "Marked as unread"; }
            else if (op === "read") { delete map("unread")[botId]; done = ""; }
            else if (op === "mute") { map("profileNotif")[botId] = !!m.on; done = m.on ? "Notifications on for this Bot" : "Notifications off for this Bot"; }
            else { toast("That action is not available here"); break; }
            try {
              await savePreviewSettings(u.id, { prefs });
            } catch (err) {
              await loadData().catch(() => {}); // resync UI to server truth
              throw err;
            }
            // Keep instant-open cache in step with the saved menu state.
            if (shellDataCache?.ownerId === u.id) shellDataCache.data = { ...shellDataCache.data, prefs };
            writeCache("shellHome", { bots: botsRef.current, prefs }, u.id);
            toast(done);
            break;
          }
          case "groupRename": {
            const g = botsRef.current.find((b) => b.id === m.botId && b.group);
            if (!g) { toast("That group is not available"); break; }
            if (!isValidBotName(m.name)) { toast(GROUP_NAME_TOO_LONG); break; }
            const members = (g.members || []).filter((id) => botsRef.current.some((b) => b.id === id && !b.group));
            if (members.length < 2) { toast("Pick at least two Bots"); break; }
            await agentApi.saveGroup({ id: g.id, name: String(m.name).trim(), coordinatorId: members[0], memberIds: members, category: "" });
            await loadData(); toast("Saved"); break;
          }
          case "prefsSave": {
            const u = await requireUser();
            const prefs = (m.prefs && typeof m.prefs === "object") ? m.prefs as Record<string, unknown> : {};
            if (JSON.stringify(prefs).length > 60000) { toast("Could not save that setting"); break; }
            await savePreviewSettings(u.id, { prefs });
            break;
          }
          case "routineToggle": {
            const u = await requireUser();
            await checked(supabase.from("agent_routines").update({ active: !!m.on }).eq("id", String(m.id)).eq("user_id", u.id).select("id"), "updated");
            await loadData(); toast(m.on ? "Routine on" : "Routine paused"); break;
          }
          case "routineWhen": {
            const u = await requireUser();
            const sched = routineSchedule(String(m.when || ""));
            await checked(supabase.from("agent_routines").update({ interval_hours: sched.intervalHours, next_run_at: sched.nextRunAt }).eq("id", String(m.id)).eq("user_id", u.id).select("id"), "rescheduled");
            await loadData(); toast("Schedule saved"); break;
          }
          case "routineInstr": {
            const u = await requireUser();
            const text = String(m.text || "").trim();
            if (!text) { toast("Instructions cannot be empty"); break; }
            await checked(supabase.from("agent_routines").update({ goal: text.slice(0, 2000) }).eq("id", String(m.id)).eq("user_id", u.id).select("id"), "saved");
            await loadData(); toast("Instructions saved"); break;
          }
          case "coreSkillToggle": {
            const u = await requireUser();
            const { preview } = await loadPreviewSettings(u.id);
            const core = { ...(preview.coreSkills || {}) };
            const botId = String(m.botId);
            core[botId] = { ...(core[botId] || {}), [String(m.key)]: !!m.on };
            await savePreviewSettings(u.id, { coreSkills: core });
            toast(`${String(m.key)} ${m.on ? "on" : "off"} for this Bot`);
            break;
          }
          case "notifToggle": {
            const u = await requireUser();
            if (m.on) {
              const { ensureNotificationPermission } = await import("@/lib/notifyJobComplete");
              const granted = await ensureNotificationPermission().catch(() => false);
              await savePreviewSettings(u.id, { notif: granted });
              await loadData();
              toast(granted ? "Notifications on" : "Notifications are blocked in this browser — allow them in site settings");
            } else {
              await savePreviewSettings(u.id, { notif: false });
              toast("Notifications off");
            }
            break;
          }
          case "templateShare": {
            const botId = String(m.botId || "");
            const bot = botsRef.current.find((b) => b.id === botId && !b.group);
            if (!bot) { toast("That Bot is not available"); break; }
            if (!sessionByBot.current.has(botId)) await loadThread(botId).catch(() => {});
            const sid = sessionByBot.current.get(botId);
            if (!sid) { toast("Couldn't open this chat"); break; }
            await agentApi.send(sid, "Build a shareable template from your instructions, memories, skills and routines so someone else can add a copy of you. Show me the template here first.");
            toast("Building template in chat…");
            break;
          }
          case "skillEdit": {
            const u = await requireUser();
            await checked(supabase.from("bot_skills").update({ name: String(m.name).trim().slice(0, 80), description: String(m.when || ""), instructions: String(m.body || "") }).eq("id", String(m.id)).eq("user_id", u.id).select("id"), "saved");
            await loadData(); toast("Skill saved"); break;
          }
          case "memoryDelete": {
            const u = await requireUser();
            await checked(supabase.from("agent_memories").delete().eq("id", String(m.id)).eq("user_id", u.id).select("id"), "deleted");
            await loadData(); toast("Memory removed"); break;
          }
          case "langSave": {
            const u = await requireUser();
            const lang = String(m.lang || "System");
            const code = lang === "العربية" ? "ar" : lang === "English" ? "en" : lang === "System" ? "system" : lang.toLowerCase().slice(0, 8);
            try { localStorage.setItem("ceyo_language", code); } catch { /* device storage optional */ }
            if (code === "ar" || code === "en") {
              const { error } = await supabase.from("profiles").update({ language: code } as never).eq("id", u.id);
              if (error) throw error;
            }
            toast(lang === "العربية" || lang === "English" || lang === "System" ? `Language: ${lang}` : `${lang} saved — the interface is in English/Arabic for now`);
            break;
          }
          case "tzSave": {
            const tz = String(m.tz || "");
            try { if (tz) localStorage.setItem("ceyo_timezone", tz); else localStorage.removeItem("ceyo_timezone"); } catch { /* optional */ }
            toast(tz ? `Time zone: ${tz}` : "Time zone set automatically");
            break;
          }
          case "dataSharing": {
            const u = await requireUser();
            await savePreviewSettings(u.id, { dataSharing: !!m.on });
            try { localStorage.setItem("ceyo_data_sharing", m.on ? "on" : "off"); } catch { /* optional */ }
            toast(m.on ? "Improvement signals on" : "Improvement signals off");
            break;
          }
          case "usageAlerts": {
            const u = await requireUser();
            await savePreviewSettings(u.id, { usageAlerts: !!m.on });
            toast(m.on ? "Usage alerts on" : "Usage alerts off");
            break;
          }
          case "payoutMethod": {
            const u = await requireUser();
            await savePreviewSettings(u.id, { payoutMethod: String(m.method || "").slice(0, 60) });
            toast("Payout method saved");
            break;
          }
          case "payoutRequest": {
            const u = await requireUser();
            const { data: summary, error: sumErr } = await (supabase as any).rpc("my_referral_summary");
            if (sumErr) throw new Error("Payout balance is not available yet");
            const earned = Number(summary?.earned ?? summary?.balance ?? 0) || 0;
            await savePreviewSettings(u.id, { payoutDest: String(m.dest || "").slice(0, 120), payoutMethod: String(m.method || "") });
            if (earned <= 0) { toast("Payouts open after your first referral earning"); break; }
            window.open("https://t.me/Ceyois", "_blank", "noopener");
            toast("Payout details saved — send your request in the Ceyo Telegram");
            break;
          }
          case "fileOpen": {
            const u = await requireUser();
            let q = supabase.from("agent_documents").select("id,name,mime,content").eq("user_id", u.id);
            q = m.id ? q.eq("id", String(m.id)) : q.eq("name", String(m.name || "")).order("created_at", { ascending: false }).limit(1);
            const { data, error } = await q.maybeSingle();
            if (error) throw error;
            if (!data) { toast("That file is not available"); break; }
            send("file", { name: (data as any).name, mime: (data as any).mime, content: String((data as any).content || "").slice(0, 4_000_000) });
            break;
          }
          case "fileUpload": {
            const u = await requireUser();
            const botId = String(m.botId || "");
            const data = String(m.data || "");
            if (data.length > 14_000_000) throw new Error("File is too large — 10 MB maximum");
            if (!/^data:[\w.+-]+\/[\w.+-]+;base64,/.test(data)) throw new Error("That file could not be read");
            const { error } = await supabase.from("agent_documents").insert({ user_id: u.id, bot_id: botsRef.current.some((b) => b.id === botId && !b.group) ? botId : null, name: String(m.name || "file").slice(0, 200), mime: String(m.mime || "application/octet-stream").slice(0, 100), content: data });
            if (error) throw error;
            await loadData(); toast("File uploaded"); break;
          }
          case "report": {
            const { submitContentReport } = await import("@/lib/chat/contentReports");
            await submitContentReport(
              { messageId: m.messageId ? String(m.messageId) : undefined, botId: m.botId && botsRef.current.some((b) => b.id === m.botId && !b.group) ? String(m.botId) : undefined, excerpt: String(m.excerpt || "") },
              "other", String(m.details || ""),
            );
            toast("Thanks — report sent"); break;
          }
          case "clearCache": {
            let cleared = 0;
            try {
              if ("caches" in window) { for (const k of await caches.keys()) { if (await caches.delete(k)) cleared++; } }
            } catch { /* cache API unavailable */ }
            toast(cleared ? "Cache cleared" : "No cache to clear on this device");
            break;
          }
          case "voiceSample": {
            const bot = botsRef.current.find((b) => b.id === m.botId);
            const { getSpeech, getVoices } = await import("@/lib/audio/voiceClient");
            const voices: any[] = await getVoices().catch(() => []);
            const wanted = bot?.voiceSettings?.autoVoiceId || bot?.voice || "";
            const voice = voices.find((v) => v.id === wanted || v.name === wanted) || voices[0];
            if (!voice) throw new Error("Voice sample is not available right now");
            const blob = await getSpeech(`Hi, I'm ${bot?.name || "your Bot"}. This is my voice.`, voice.id, bot?.language === "العربية" ? "ar" : "en");
            const url = URL.createObjectURL(blob);
            const audio = new Audio(url);
            audio.onended = () => URL.revokeObjectURL(url);
            await audio.play();
            break;
          }
          case "stopTask": {
            const botId = String(m.botId || "");
            if (!sessionByBot.current.has(botId)) await loadThread(botId).catch(() => {});
            const sid = sessionByBot.current.get(botId);
            if (!sid) { toast("No running task found"); break; }
            await agentApi.interrupt(sid);
            toast("Task stopped"); break;
          }
          case "phonePerm": {
            const perm = String(m.perm || "");
            const kind = /contact/i.test(perm) ? "contacts" : /location/i.test(perm) ? "location" : /notif/i.test(perm) ? "notifications" : null;
            if (!kind) { send("phonePerm", { perm, granted: false }); toast(`${perm} access is managed in your phone settings`); break; }
            const { phoneRequestPermission } = await import("@/lib/native/assistantBridge");
            const granted = await phoneRequestPermission(kind as never).catch(() => false);
            send("phonePerm", { perm, granted });
            toast(granted ? `${perm} allowed` : `${perm} permission was not granted`);
            break;
          }
          case "toolPermSet": {
            const { integrationPermissionSet } = await import("@/lib/ceyo/integrations.functions");
            const mode = m.mode === "Always allow" ? "allow" : m.mode === "Never" ? "deny" : "ask";
            const kind = ["read", "write", "background"].includes(String(m.kind)) ? String(m.kind) : "write";
            await (integrationPermissionSet as any)({ data: { app: String(m.app), kind, mode } });
            await loadData(); toast("Approval rule saved"); break;
          }
          case "toolPermList": {
            const { integrationPermissions } = await import("@/lib/ceyo/integrations.functions");
            const perms: any = await (integrationPermissions as any)({ data: {} });
            const entry = (perms?.permissions || {})[String(m.app)] || {};
            const label = (v?: string) => v === "allow" ? "Always allow" : v === "deny" ? "Never" : "Ask first";
            toast(`Reads: ${label(entry.read || "allow")} · Writes: ${label(entry.write)} · Background: ${label(entry.background || "allow")}`);
            break;
          }
          case "translate": {
            const botId = String(m.botId || botsRef.current.find((b) => b.primary)?.id || "");
            if (!sessionByBot.current.has(botId)) await loadThread(botId).catch(() => {});
            const sid = sessionByBot.current.get(botId);
            if (!sid) { toast("Couldn't open this chat"); break; }
            await agentApi.send(sid, `Translate this to ${/[\u0600-\u06FF]/.test(String(m.text || "")) ? "English" : "Arabic"}:\n\n${String(m.text || "").slice(0, 2000)}`);
            toast("Translation requested in chat"); break;
          }
          case "share": {
            const url = String(m.url || "");
            if (!/^https:\/\//.test(url)) { toast("Nothing to share yet"); break; }
            try {
              if (navigator.share) await navigator.share({ title: String(m.title || "Ceyo"), url });
              else { await navigator.clipboard.writeText(url); toast("Link copied"); }
            } catch (err) {
              if ((err as Error)?.name !== "AbortError") {
                try { await navigator.clipboard.writeText(url); toast("Link copied"); }
                catch { toast(`Copy your link: ${url}`); }
              }
            }
            break;
          }
          case "copy": {
            const text = String(m.text || "");
            if (!text) { toast("Nothing to copy yet"); break; }
            try { await navigator.clipboard.writeText(text); toast(String(m.msg || "Copied")); }
            catch { toast("Copy is not available here"); }
            break;
          }
          case "openReal": if (isAllowedRealPath(m.path)) navigateRef.current(m.path); else toast("That page is not available here"); break;
          case "signOut": { const { signOutEverywhere } = await import("@/lib/signOutEverywhere"); await signOutEverywhere("/auth?mode=signup"); break; }
          default: toast("That action is not available here"); break;
        }
      } catch (err) {
        toast(err instanceof Error ? err.message : "Something went wrong");
        // Switch rollback: optimistic flips must not stay flipped when
        // the write failed — resync from server truth.
        if (["routineToggle","coreSkillToggle","notifToggle","dataSharing","usageAlerts","prefsSave","botMenu","toolPermSet"].includes(String(m.action))) void loadData().catch(() => {});
        if (m.action === "send") send("draft", { botId: String(m.botId || ""), text: String(m.text || "") });
        if (m.action === "createBot" || m.action === "editBot") send("botSubmitFailed", {});
      }
    };
    window.addEventListener("message", onMessage);
    // Phone viewport: keyboard height + safe-area insets are measured
    // in the top document (reliable) and posted into the bridge, which
    // updates CSS vars only — re-rendering srcDoc would reload the app.
    // Overscroll containment stops pull-to-refresh reloading the shell.
    const rootEl = document.documentElement;
    const prevOverscroll = rootEl.style.overscrollBehaviorY;
    rootEl.style.overscrollBehaviorY = "none";
    const postViewport = () => {
      const vv = window.visualViewport;
      const kb = vv ? Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop)) : 0;
      send("viewport", { kb, ...measureSafeInsets() });
    };
    postViewport();
    window.visualViewport?.addEventListener("resize", postViewport);
    window.visualViewport?.addEventListener("scroll", postViewport);
    window.addEventListener("resize", postViewport);
    window.addEventListener("orientationchange", postViewport);
    return () => {
      alive = false; clearTimeout(revealBackstop); clearInterval(approvalsTimer); unregisterBack(); window.removeEventListener("message", onMessage);
      rootEl.style.overscrollBehaviorY = prevOverscroll;
      window.visualViewport?.removeEventListener("resize", postViewport);
      window.visualViewport?.removeEventListener("scroll", postViewport);
      window.removeEventListener("resize", postViewport);
      window.removeEventListener("orientationchange", postViewport);
    };
  }, []);

  const insets = measureSafeInsets();
  const deep = typeof window !== "undefined"
    ? initialParamsFromLocation(window.location.pathname, window.location.search)
    : { params: {} as Record<string, string> };
  try{document.documentElement.setAttribute("data-ceyo-build", CEYO_BUILD_ID)}catch{}
  const bridge = previewBridge(deep.screen || initialScreen, insets.top, insets.bottom, deep.params, insets.left, insets.right);
  const html = fullPreviewHtml ? injectPreviewBridge(fullPreviewHtml, bridge) : "";
  return (
    <>
      {/* 100vh first: WebView/Chrome <108 ignores 100dvh and the frame
          would collapse to a ~150px strip. */}
      <style>{".ceyo-shell-frame{display:block;width:100%;height:calc(100vh - var(--ceyo-cookie-banner-h,0px));height:calc(100dvh - var(--ceyo-cookie-banner-h,0px));border:0;background:transparent;overscroll-behavior:none}"}</style>
      {fullPreviewHtml === "" && <div role="alert" style={{ position: "fixed", inset: 0, display: "grid", placeItems: "center", background: "#000", color: "#fff", fontFamily: "system-ui, sans-serif", zIndex: 10 }}><div style={{ textAlign: "center" }}><p>Ceyo could not load.</p><button type="button" onClick={() => window.location.reload()} style={{ background: "#fff", color: "#000", border: 0, borderRadius: 999, padding: "10px 22px", fontWeight: 600 }}>Retry</button></div></div>}
      {!revealed && <div aria-label="Loading Ceyo" role="status" style={{ position: "fixed", inset: 0, display: "grid", placeItems: "center", background: (typeof document !== "undefined" && document.documentElement.getAttribute("data-theme") === "light") ? "#fcfcfc" : "#000", color: (typeof document !== "undefined" && document.documentElement.getAttribute("data-theme") === "light") ? "#111" : "#fff", fontFamily: "system-ui, sans-serif", fontSize: 28, fontWeight: 700 }}>Ceyo</div>}
      <iframe ref={frameRef} title="Ceyo" srcDoc={html} className="ceyo-shell-frame" style={{ visibility: revealed ? "visible" : "hidden" }}
        allow="microphone; camera; clipboard-write; clipboard-read; autoplay; web-share; fullscreen" />
    </>
  );
}
