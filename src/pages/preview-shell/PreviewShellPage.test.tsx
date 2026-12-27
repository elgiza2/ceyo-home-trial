import { describe, expect, it } from "vitest";
import { isAllowedRealPath, previewBridge, routineSchedule } from "./PreviewShellPage";

describe("preview shell bridge (Hamza's file itself as UI)", () => {
  it("opens the file's inner app and wires real actions, no mock money/auth", () => {
    const b = previewBridge("home");
    expect(b).toContain("appOpen");
    expect(b).toContain("action:'send'");
    expect(b).toContain("app.pay26=app.payNow");
    expect(b).toContain("/settings/plans?real=1");
    expect(b).toContain("action:'signOut'");
    expect(b).not.toContain("authCode");
  });
  it("wires the remaining 15% for real and never simulates a provider", () => {
    const b = previewBridge("home", 28);
    for (const a of ["passkeyAdd","passkeyDelete","textingLink","textingUnlink","permMode","permRuleAdd","autoTopup","computerReset","computerErase","deviceSignOut","deviceSignOutOthers","voiceMute","connectApp","disconnectApp","vaultAdd","memoryImport"])
      expect(b).toContain(`action:'${a}'`);
    expect(b).toContain("Texting by SMS/RCS is not available yet");
    expect(b).toContain("Bot email is not available yet");
    expect(b).not.toContain("Preview: passkey added");
    expect(b).not.toContain("Preview: phone linked");
    // no old-page fallbacks except payment plans/gift + delete-account safety
    expect(b).not.toContain("/settings/apps?real=1");
    expect(b).not.toContain("/settings/vault?real=1");
    expect(b).not.toContain("/settings/devices?real=1");
    expect(b).not.toContain("/settings/permissions?real=1");
    expect(b).not.toContain("/settings/computer?real=1");
  });
  it("pushes phone UI below the status bar (safe-area top inset)", () => {
    const b = previewBridge("home", 28);
    expect(b).toContain("TOP_INSET=28");
    expect(b).toContain("--ceyo-top:");
    expect(b).toContain("padding-top:calc(14px + var(--ceyo-top))!important");
  });
  it("overrides every mock 26-control and zeroes mock earn/plan/usage", () => {
    const b = previewBridge("home");
    for (const fn of ["addPasskey26","linkPhone26","finishLinkPhone26","botEmail26","finishAddVault","saveEditBot","signOutDevice26","deleteFile26","finishDeleteFile26","deleteVaultItem"])
      expect(b).toContain(`app.${fn}=`);
    expect(b).toContain("S.earn={earned:0,signups:0,paid:0}");
    expect(b).toContain('S.plan="free"');
    expect(b).toContain('S.subPlan="Free"');
    expect(b).not.toContain("msgs[msgs.length-1]");
    expect(b).toContain("__tappedMsg");
    expect(b).toContain("signOutDevice|signOutOthers");
    expect(b).toContain("e.source!==parent");
    // Bridge must be syntactically valid JS (parse only, never run here).
    expect(() => new Function(b.replace(/^<script>/, "").replace(/<\/script>$/, ""))).not.toThrow();
  });
  it("openReal allowlist only permits internal real pages", () => {
    expect(isAllowedRealPath("/settings/plans?real=1")).toBe(true);
    expect(isAllowedRealPath("/settings/gift-cards?real=1")).toBe(true);
    expect(isAllowedRealPath("https://evil.example/settings/plans")).toBe(false);
    expect(isAllowedRealPath("//evil.example")).toBe(false);
    expect(isAllowedRealPath("/settings/plans/../../auth")).toBe(false);
    expect(isAllowedRealPath("/admin")).toBe(false);
    expect(isAllowedRealPath(undefined)).toBe(false);
  });
  it("routine schedule honours the chosen when", () => {
    const now = new Date("2026-12-26T10:00:00"); // Saturday
    expect(routineSchedule("Every hour", now).intervalHours).toBe(1);
    const mon = routineSchedule("Every Monday · 9:00 AM", now);
    expect(mon.intervalHours).toBe(168);
    expect(new Date(mon.nextRunAt).getDay()).toBe(1);
    const wd = routineSchedule("Weekdays · 9:00 AM", now);
    expect([0, 6]).not.toContain(new Date(wd.nextRunAt).getDay());
    expect(new Date(routineSchedule("Every day · 6:00 PM", now).nextRunAt).getHours()).toBe(18);
  });
});

describe("shell audit fixes dec26", () => {
  it("bottom safe-area + scoped copy + deferred initial stack", async () => {
    const { agentColorForPreviewHex, initialParamsFromLocation } = await import("./PreviewShellPage");
    const b = previewBridge("library", 28, 18, { id: "bot1" });
    expect(b).toContain("BOTTOM_INSET=18");
    expect(b).toContain("--ceyo-bottom:");
    expect(b).toContain(".composerWrap{padding-bottom:calc(12px + var(--ceyo-bottom))!important;bottom:var(--ceyo-kb,0px)!important}");
    expect(b).toContain("app.ceyo.si");
    expect(b).toContain("[contenteditable]");
    expect(b).toContain("__ceyoInitialApplied");
    expect(b).not.toContain("S.bots.find(function(b){return b.primary})");
    expect(() => new Function(b.replace(/^<script>/, "").replace(/<\/script>$/, ""))).not.toThrow();
    expect(agentColorForPreviewHex("#9159fe")).toBe("aurora");
    expect(agentColorForPreviewHex("#00bca6")).toBe("mint");
    expect(agentColorForPreviewHex("#15100e")).toBe("mono");
    expect(initialParamsFromLocation("/settings/apps/gmail", "")).toEqual({ params: { id: "gmail" } });
    expect(initialParamsFromLocation("/", "?chat=bot:abc")).toEqual({ screen: "chat", params: { id: "abc" } });
  });
});

describe("QA dec26: session / onboarding / work persistence", () => {
  it("bridge never clears shared localStorage (session + welcome-seen + drafts live there)", () => {
    const b = previewBridge("home");
    expect(b).not.toContain(".localStorage.clear");
    expect(b).toContain("__ceyoOwner");
    expect(b).toContain("S.drafts={};S.threads={}");
    // optimistic user bubbles survive a server thread refresh
    expect(b).toContain("incoming.concat(local)");
    // failed send restores the draft
    expect(b).toContain("m.kind==='draft'");
    expect(() => new Function(b.replace(/^<script>/, "").replace(/<\/script>$/, ""))).not.toThrow();
  });
  it("one Settings only: deep-linked subs stack home->settings->sub, search-opened subs get Settings under them", () => {
    const b = previewBridge("accountSettings");
    expect(b).toContain("SETTINGS_SUBS_TOP");
    expect(b).toContain("initialStackCode");
    expect(b).toContain("mid=SETTINGS_SUBS_TOP[screen]");
    expect(b).toContain("needSettingsUnder");
    expect(b).toContain("__st2.splice(__st2.length-1,0,{screen:'settings',params:{}})");
  });
});

describe("QA dec26: canned replies / mock data / fake computer / timestamps", () => {
  it("wires only after the inner app finished parsing (later preview scripts re-define sendMsg with canned replies)", () => {
    const b = previewBridge("home");
    expect(b).toContain("app.document.readyState==='loading'");
    expect(b).not.toContain("setTimeout(function(){clearInterval(iv)}");
    // canned generators + seeded thread/timestamp fabrication neutralised
    expect(b).toContain("botReply=function()");
    expect(b).toContain("reply26=function()");
    expect(b).toContain("thread=function(id){if(!S.threads[id])S.threads[id]=[];return S.threads[id]}");
    // mock UI hidden until wired; optimistic bubble carries a real ts
    expect(b).toContain("el.style.visibility='hidden'");
    // Demo flash: reveal waits for real data, never wire().
    expect(b).toContain("action:'dataApplied'");
    expect(b).toContain("__su.style.visibility='visible'"); // unhide inner app on dataApplied
    expect(b).toContain("su.style.visibility='visible'"); // 10s backstop unhide
    expect(b).not.toContain("pressStart=0;");
    expect(b).not.toContain("ev('page26')");
    expect(b).toContain("ts:Date.now()");
    expect(() => new Function(b.replace(/^<script>/, "").replace(/<\/script>$/, ""))).not.toThrow();
  });
  it("mock state cannot survive a failed/absent parent read", () => {
    const b = previewBridge("home");
    expect(b).toContain("S.passkeys='+JSON.stringify(d.passkeys||[])");
    expect(b).toContain("S.usagePct='+JSON.stringify");
    expect(b).toContain("__realRefCode");
    expect(b).toContain("S.toolPerm={}");
    expect(b).toContain("S.usagePct=0;S.refCode=null");
  });
  it("computer screen is the verified real session, never a timer fake", () => {
    const b = previewBridge("home");
    expect(b).toContain("action:'computer'");
    expect(b).toContain("screens.computer=computerScreen");
    expect(b).toContain("Bot computer live view");
    expect(b).toContain("No computer session is running");
    expect(b).not.toContain("compSet(\"starting\"");
    expect(b).not.toContain("compDesk");
  });
  it("thread messages keep their persisted timestamps", async () => {
    const { shellMessagesFromEvents } = await import("./PreviewShellPage");
    const msgs = shellMessagesFromEvents([
      { id: "1", type: "user.message", at: "2026-12-20T09:15:00.000Z", content: [{ text: "hi" }] },
      { id: "2", type: "agent.message", at: "2026-12-20T09:16:30.000Z", parts: [{ type: "text", text: "hello" }, { type: "tool", text: "x" }] },
      { id: "3", type: "agent.message", parts: [{ type: "text", text: "no time" }] },
      { id: "4", type: "session.status_idle" },
    ]);
    expect(msgs).toEqual([
      { id: "1", from: "user", text: "hi", ts: Date.parse("2026-12-20T09:15:00.000Z") },
      { id: "2", from: "bot", text: "hello", ts: Date.parse("2026-12-20T09:16:30.000Z") },
      { id: "3", from: "bot", text: "no time" },
    ]);
  });
});

describe("backend-real + back/history dec26", () => {
  it("bridge injection cannot be corrupted by $' in the bridge (auto-top-up amount)", async () => {
    const { injectPreviewBridge } = await import("./PreviewShellPage");
    const b = previewBridge("home");
    expect(b).toContain("$'+m[1]");
    const html = injectPreviewBridge("<html><body>app</body></html>", b);
    // The whole bridge survives verbatim and still parses.
    expect(html).toContain(b);
    expect(html.endsWith("</body></html>")).toBe(true);
    expect(() => new Function(b.replace(/^<script>/, "").replace(/<\/script>$/, ""))).not.toThrow();
    expect(injectPreviewBridge("<p>x</p>", "<script>1</script>")).toBe("<p>x</p><script>1</script>");
  });
  it("bridge owns back/history: depth entries, dedupe, overlay-first, settings return, delete resets home", () => {
    const b = previewBridge("library", 0, 0, { id: "b1" });
    for (const token of ["ceyoDepth", "app.back=function", "action:'navState'", "screensS.settings",
      "resetHome()", "lastOverlay", "forwardStack", "backToSettings17", "swallowNextClick=false",
      "e.key!=='Escape'", "m.kind==='back'"])
      expect(b).toContain(token);
    // UI back traverses history instead of only popping the stack.
    expect(b).toContain("app.history.back()");
    expect(() => new Function(b.replace(/^<script>/, "").replace(/<\/script>$/, ""))).not.toThrow();
  });
  it("remaining mock inline handlers are intercepted to real actions", () => {
    const b = previewBridge("home");
    for (const a of ["skillDelete", "notifToggle", "langSave", "payoutMethod", "permMode", "usageAlerts"])
      expect(b).toContain(`action:'${a}'`);
    expect(b).toContain("uploadLibrary26(m[1])");
    expect(b).toContain("clearFakeDictation");
    expect(b).not.toContain('toast("Sent")');
  });
});

describe("phone audit dec26: bridge/UI fixes", () => {
  it("system back: guard entry at root, cx/emoji/sel overlays, debounce, delete collapse, null-state, appearance return", () => {
    const b = previewBridge("home", 28, 18, {}, 0, 0);
    for (const token of ["ceyoGuard", "installGuard()", "collapsingHome", "ceyoGen", "backBusyUntil",
      "'#msgMenuWrap'", "'#emojiWrap'", "'#selToolbar'", "closeCxSheet19", "emojiBack18", "closeSelToolbar18",
      "sheet:appearance", "app.openSheet=function", "overlayNow()||lastOverlay", "target==null"])
      expect(b).toContain(token);
    // Settings return is the stack, never a reopened account sheet.
    expect(b).not.toContain('openSheet("account")');
    expect(() => new Function(b.replace(/^<script>/, "").replace(/<\/script>$/, ""))).not.toThrow();
  });
  it("dialog revived, approval buttons un-collapsed, silent buttons toast", () => {
    const b = previewBridge("home");
    expect(b).toContain("app.dialog=app.v15Dialog");
    expect(b).toContain(".approveBtns button{width:100%!important");
    expect(b).toContain("min-height:48px!important");
    expect(b).toContain("b.classList.remove('v25back')");
    for (const t of ["Name your Bot first", "Write your feedback first", "Paste something to remember first",
      "Payouts open after your first referral earning", "Pick at least two Bots"])
      expect(b).toContain(t);
  });
  it("keyboard, safe-area once, 100vh, touch, copy, zoom, overscroll", () => {
    const b = previewBridge("home", 28, 18);
    for (const token of ["visualViewport", "--ceyo-kb", "html.ceyo-kb .composerWrap",
      "envInside()", "measuredInsets.top-env.top", "#phone{height:100vh!important;height:100dvh!important}",
      "min-width:44px!important;min-height:44px!important", "input,textarea,select{font-size:16px!important}",
      "overscroll-behavior:contain!important", "overscroll-behavior:none!important",
      "[contenteditable] *{user-select:text!important", "-webkit-touch-callout:default!important",
      "kind==='viewport'", "__ceyoApplyInsets"])
      expect(b).toContain(token);
    // copy restriction is no longer host/width sampled
    expect(b).not.toContain("window.innerWidth<=860");
    expect(b).not.toContain("addEventListener('copy'");
  });
  it("mock data cannot render: cards/pages/approval/routine/vault honest, invites zero", () => {
    const b = previewBridge("home");
    expect(b).toContain("chatCards=function(){return \"\"}");
    expect(b).toContain("screen==='pages'"); expect(b).not.toContain("screen==='notif'"); // notifications is a real subpage now
    expect(b).toContain("No approval is waiting");
    expect(b).toContain("app.routineDetail=function");
    expect(b).toContain("app.vaultItems26=function(){return ev('S.vaultItems')||[]}");
    expect(b).toContain("S.invitesLeft=0");
    expect(b).not.toContain("S.invitesLeft=20");
    expect(b).toContain("action:'share'");
    expect(b).toContain("action:'copy'");
    expect(b).not.toContain("navigator.share({title:'Ceyo',url:link}).catch(function(){})");
  });
});

// Guards the approvals wiring: real pending rows in, decision by
// request id out, no fake Gmail card/detail, no optimistic clear/Undo.
describe("approvals dec26: pending agent_action_requests in the shell", () => {
  it("loads real approvals and decides by id, never by chat sentence alone", () => {
    const b = previewBridge("home");
    // applyData carries the parent's safe projection; S.approval (the
    // file's mock decision string) stays null.
    expect(b).toContain("S.approvals=");
    expect(b).toContain("S.approvalsError=");
    expect(b).toContain("S.approval=null");
    // Decision posts the exact request id; busy state, no optimistic clear.
    expect(b).toContain("approvalId:target.id");
    expect(b).toContain("app.__approvalBusy");
    expect(b).not.toContain("S.approval=null;save();render()");
    // Real card + detail replace the hardcoded Gmail mock.
    expect(b).toContain("screensA.approvalDetail=");
    expect(b).toContain("app.chatCards=function");
    expect(b).toContain("No pending approval");
    expect(b).toContain("Expires in");
    expect(b).not.toContain("send an email via Gmail to your team");
    // Refresh channel from the parent (poll / post-decision).
    expect(b).toContain("m.kind==='approvals'");
    // Load failure is honest, not "none pending".
    expect(b).toContain("Approvals unavailable");
    expect(() => new Function(b.replace(/^<script>/, "").replace(/<\/script>$/, ""))).not.toThrow();
  });
});

describe("vault + dataSharing + cookie reserve dec26", () => {
  it("saveSecret really stores the key: vaultSecretAdd, input cleared, masked toast", async () => {
    const b = previewBridge("home");
    expect(b).toContain("action:'vaultSecretAdd'");
    expect(b).toContain("if(el)el.value=''");
    expect(b).not.toContain("detail:'Saved key");
    const { readFileSync } = await import("node:fs");
    const { join } = await import("node:path");
    const src = readFileSync(join(process.cwd(), "src/pages/preview-shell/PreviewShellPage.tsx"), "utf8");
    expect(src).toContain('case "vaultSecretAdd"');
    expect(src).toContain('kind: "api_key"');
    expect(src).toContain("Key saved to vault (${saved.masked})");
    expect(src).not.toContain("the key itself is not stored in Vault");
    // dataSharing opt-out mirrored where observability/client reads it.
    expect(src).toContain('localStorage.setItem("ceyo_data_sharing", preview.dataSharing === true ? "on" : "off")');
    expect(src).toContain('localStorage.setItem("ceyo_data_sharing", m.on ? "on" : "off")');
    // Cookie banner height reserved in the shell frame (vh + dvh).
    expect(src).toContain("height:calc(100vh - var(--ceyo-cookie-banner-h,0px))");
    expect(src).toContain("height:calc(100dvh - var(--ceyo-cookie-banner-h,0px))");
  });
});

describe("real-fix dec26: dead button / 0% usage card / honest copy", () => {
  it("group instructions Save onclick is well-formed", () => {
    const b = previewBridge("home");
    expect(b).toContain('onclick="saveGroupInstructions26()">Save');
    expect(b).not.toContain('saveGroupInstructions26()\\">');
  });
  it("usage pinned card hidden below 80%, auto-topup copy honest", () => {
    const b = previewBridge("home");
    expect(b).toContain("if(__pct<80||app.__usageUnavailable)");
    expect(b).toContain(".usagePinned");
    expect(b).toContain("nothing is charged yet");
  });
});

describe("ui-fix dec26: 3-word Bot names / live Bots / small chat / declutter", () => {
  it("display truncates to 3 words + ellipsis; validation rejects >3 and the ellipsis", async () => {
    const { BOT_NAME_MAX_WORDS, botNameWords, displayBotName, isValidBotName } = await import("./PreviewShellPage");
    expect(BOT_NAME_MAX_WORDS).toBe(3);
    expect(displayBotName("Ceyo")).toBe("Ceyo");
    expect(displayBotName("  My   Best  Bot ")).toBe("My Best Bot");
    expect(displayBotName("My Very Best Bot Ever")).toBe("My Very Best…");
    expect(displayBotName("مساعد الشغل اليومي الذكي")).toBe("مساعد الشغل اليومي…");
    expect(displayBotName("")).toBe("");
    expect(botNameWords(" a  b\tc\nd ")).toEqual(["a", "b", "c", "d"]);
    expect(isValidBotName("One Two Three")).toBe(true);
    expect(isValidBotName("One Two Three Four")).toBe(false);
    expect(isValidBotName("One Two Three…")).toBe(false); // truncated legacy name must be shortened, not saved as-is
    expect(isValidBotName("")).toBe(false);
    expect(isValidBotName(undefined)).toBe(false);
  });
  it("every create/edit/group path rejects >3 words in bridge and parent; display data is truncated", async () => {
    const b = previewBridge("home");
    // Bridge: create + edit (submitBot), rename, edit page, group create + group edit.
    expect(b).toContain("function botNameOk(name)");
    expect(b).toContain("w.length<=3");
    expect(b.match(/Bot name must be 3 words or fewer/g)?.length).toBeGreaterThanOrEqual(3);
    expect(b.match(/Group name must be 3 words or fewer/g)?.length).toBeGreaterThanOrEqual(2);
    for (const fn of ["app.createGroup=function", "app.submitBot=function", "app.saveGroupEdit26=function", "app.saveEditBot=function", "app.finishRename=function"])
      expect(b).toContain(fn);
    expect(() => new Function(b.replace(/^<script>/, "").replace(/<\/script>$/, ""))).not.toThrow();
    // Parent: forged postMessage cannot save a long name; shell data carries display names.
    const { readFileSync } = await import("node:fs");
    const { join } = await import("node:path");
    const src = readFileSync(join(process.cwd(), "src/pages/preview-shell/PreviewShellPage.tsx"), "utf8");
    expect(src).toContain("name: displayBotName(a.name)");
    expect(src).toContain("name: displayBotName(g.name)");
    expect(src.match(/isValidBotName\(/g)?.length).toBeGreaterThanOrEqual(4);
    expect(src).toContain("toast(BOT_NAME_TOO_LONG)");
    expect(src).toContain("toast(GROUP_NAME_TOO_LONG)");
  });
  it("live animated Bots only: blob bob + blink forced, icons still, static img avatars replaced/hidden", () => {
    const b = previewBridge("home");
    expect(b).toContain(".blob,.homeAvatar,.ceyoLiveBot .blob{animation:ceyoAlive 2.8s ease-in-out infinite!important");
    expect(b).toContain(".blob .eyesSvg{animation:blink 4.6s infinite!important");
    expect(b).not.toContain("svg,.blob,[class*=blob],[class*=avatar]{animation:ceyoAlive");
    expect(b).toContain(".botRow .av img,.drawerRow img,.searchRow img,.chatHead img,.profileTop img,.groupStack img,.botPill img{display:none!important}");
    expect(b).toContain("ceyoLiveBot");
    expect(b).toContain("app.blob(b.shape||'circle',b.color||'#15100e',34)");
    expect(b).toContain("@media (prefers-reduced-motion:reduce){.blob,.homeAvatar,.blob .eyesSvg{animation:none!important}}");
  });
  it("chat messages are small and crowded areas decluttered via bridge CSS", () => {
    const b = previewBridge("home");
    expect(b).toContain(".msg,.bubble,.botMsg,.msgBubble{font-size:14px!important");
    expect(b).toContain(".toggle{position:relative!important;width:49.5px!important;height:30px!important");
    expect(b).not.toContain("[role=switch]{min-height:44px}");
    expect(b).not.toContain("max-width:82%!important;padding:9px 12px");
    // duplicate usage/promo clutter hidden; whitespace/row spacing up
    expect(b).toContain(".usagePinned,.cardsHide{display:none!important}");
    expect(b).toContain(".botRow{padding:13px 16px!important;gap:14px!important}");
    expect(b).toContain(".row{min-height:52px!important;padding-top:8px!important;padding-bottom:8px!important}");
    expect(b).toContain(".card{margin-bottom:18px!important}");
    expect(b).toContain(".secLabel{margin-top:26px!important;margin-bottom:8px!important}");
  });
});

describe("settings icons/colors dec27: final state before first paint", () => {
  it("CSS gate: no row icon paints unless bridge marked it final", () => {
    const b = previewBridge("home");
    expect(b).toContain("#phone .rowIcon{display:none!important}");
    expect(b).toContain("#phone .rowIcon.ceyoIcFinal{display:inline-flex!important");
    expect(b).toContain("__ceyoIconFix2");
    expect(b).toContain("ceyoIcGift");
    expect(b).toContain("ceyoIcTrash");
    expect(b).toContain("ceyoIcRocket");
    // Usage duplicate: inline rocket span removed, exactly one final icon
    expect(b).toContain(':scope > span');
    expect(b).toContain('sp.querySelector("svg"))sp.remove()');
  });
  it("approved theme-aware colors, no near-black hard-codes in dark", () => {
    const b = previewBridge("home");
    expect(b).toContain("#phone .row{color:var(--text)!important}");
    expect(b).toContain(".secLabel,.caption,.dateLabel,.footnote,.subText{color:var(--gray)!important");
    expect(b).toContain("html.dark .toggle{background:#48484a!important}");
    expect(b).toContain(".toggle.on,html.dark .toggle.on{background:#87878b!important}");
    expect(b).not.toContain(".toggle.on{background:#111!important}");
    expect(b).not.toContain("color:rgba(0,0,0,.68)!important");
    expect(b).not.toContain("outline:3px solid #111!important");
  });
});

describe("settings full pages dec26: never the account popup sheet", () => {
  it("registers SCREENS.settings as a full page reusing sheetAccount rows under a Back head", () => {
    const b = previewBridge("home");
    expect(b).toContain("screensS.settings=function()");
    expect(b).toContain("ev('sheetAccount()')");
    // sheet close-X head stripped, closeSheet(); row prefixes dropped
    expect(b).toContain('sheetHead');
    expect(b).toContain(".split('closeSheet();').join('')");
    expect(b).toContain('<div class="pageTitle">Settings</div>');
    expect(b).toContain('aria-label="Back" onclick="back()"');
    expect(b).toContain("min-height:100%;padding-bottom:38px");
    expect(b).not.toContain("account sheet");
  });
  it("intercepts openSheet('account') and every settings sub into nav(), create/edit stay sheets", () => {
    const b = previewBridge("home");
    expect(b).toContain("app.openSheet=function(name,params)");
    expect(b).toContain("if(name==='account')");
    expect(b).toContain("app.nav('settings',params||{})");
    // appearance/language (and usage/devices/...) are SETTINGS_SUBS full screens
    expect(b).toContain("appearance:1,language:1");
    expect(b).toContain("if(SETTINGS_SUBS[name]){app.nav(name,params||{});return}");
    expect(b).toContain("return origOpenSheet(name,params)");
    // settings entry refreshes real data like its subs do
    expect(b).toContain("['settings','routines','earn','usage'");
  });
  it("back returns settings then home via the stack, with no sheet reopening anywhere", () => {
    const b = previewBridge("home");
    // appearance/language Back is a plain stack back
    expect(b).toContain("app.backToSettings17=function(){app.back()};");
    expect(b).not.toContain("__openSettingsAfterBack");
    expect(b).not.toContain("__fromSettings");
    expect(b).not.toContain("__connectFromSettings");
    expect(b).not.toContain('openSheet("account")');
    expect(b).not.toContain("openSheet('account')");
    expect(() => new Function(b.replace(/^<script>/, "").replace(/<\/script>$/, ""))).not.toThrow();
  });
});

describe("broken switches/buttons audit dec26 (task C)", () => {
  it("every switch flips, persists via post/prefs, and toasts", () => {
    const b = previewBridge("home");
    // flipToggle: routine/skill/notif post to parent; profileNotif +
    // haptics persist through the prefs snapshot save() posts; unknown
    // paths refuse instead of silently clearing the visual state.
    for (const token of ["action:'routineToggle'", "action:'coreSkillToggle'", "action:'notifToggle'",
      "profileNotif:", "Notifications on for this Bot", "Haptics on", "navigator.vibrate(12)",
      'toast("This setting is not available here")'])
      expect(b).toContain(token);
    // Inline routine toggle must post the NEW value (it posted !r.on
    // after flipping r in place, so the server saved the opposite).
    expect(b).toContain("var rOn=!r.on");
    expect(b).toContain("on:rOn");
    expect(b).not.toContain("on:!r.on");
    // Custom-skill switch flips locally as well as posting.
    expect(b).toContain(".on===false;save();render()");
    // Auto top-up persists on any screen, not only scr==='autoTopup'.
    expect(b).not.toContain("scr==='autoTopup'&&oc.indexOf('S.autoTopup=!S.autoTopup')");
    expect(b).toContain("oc.indexOf('S.autoTopup=!S.autoTopup')>=0");
    // Android permission switch shows the real OS result, perm parsed
    // from the onclick (not the Allow/Allowed label).
    expect(b).toContain("m.kind==='phonePerm'");
    expect(b).toContain("S.androidPerms[");
    // Generic class-only toggle never flips without persisting.
    expect(b).toContain(`oc==="this.classList.toggle('on')"`);
    expect(() => new Function(b.replace(/^<script>/, "").replace(/<\/script>$/, ""))).not.toThrow();
  });
  it("disabled validation buttons are un-disabled so taps toast; touch44 switches", () => {
    const b = previewBridge("home");
    for (const token of ["'csSave','authContinue26'", "button.createBtn[disabled],button.ngDone[disabled]",
      "ceyo-touch44-switches", ".toggle::before{content:\"\";position:absolute;inset:-7px -2px}",
      ".allowBtn,.compRetry,.ngDone,.paywall-yearly", "width:49.5px!important;height:30px!important"])
      expect(b).toContain(token);
  });
  it("silent handlers and parent cases now give feedback", async () => {
    const b = previewBridge("home");
    for (const t of ["That routine is not available", "That skill is not available",
      "That passkey is not available", "That rule is not available", "Write the instructions first"])
      expect(b).toContain(t);
    const { readFileSync } = await import("node:fs");
    const { join } = await import("node:path");
    const src = readFileSync(join(process.cwd(), "src/pages/preview-shell/PreviewShellPage.tsx"), "utf8");
    for (const t of ['toast("Message edited")', 'toast("Message deleted")', '"Skill off" : "Skill on"',
      'toast(m.muted ? "Muted" : "Unmuted")', 'toast("Payout method saved")',
      'send("phonePerm", { perm, granted })', 'default: toast("That action is not available here")'])
      expect(src).toContain(t);
  });
});

describe("integrations approved preview dec27 (minus small dots)", () => {
  it("bridge replaces connect/appDetail with the approved compact design, no dot indicators", () => {
    const b = previewBridge("home");
    expect(b).toContain("screensI.connect=function(){return intPage('')}");
    expect(b).toContain("screensI.appDetail=");
    for (const t of ["Search apps",
      "'All','Connected','Productivity','Social','Media','Developer','Finance','Business'",
      "cxIntRow", "cxIntTile", "cxIntChip", "cxIntSheet", "intDesc(a)"])
      expect(b).toContain(t);
    // Hamza: no small dot icons anywhere in integrations.
    expect(b).not.toContain("cxIntDot");
    expect(b).not.toContain("Connect apps</div>");
    expect(b).not.toContain("Give your Bots access");
    expect(b).toContain("Email inbox access");
    expect(b).not.toContain('class="dot"');
    // Approved preview geometry: 56px rows, 36px tiles, 20px logos.
    expect(b).toContain(".cxIntRow{display:flex;align-items:center;gap:11px;width:100%;min-height:56px");
    expect(b).toContain(".cxIntTile{box-sizing:border-box;width:36px;height:36px");
    expect(b).toContain(".cxIntTile img{width:20px;height:20px");
    // Real wiring only: catalogue load, connect, disconnect, OAuth-app
    // credentials; no fake connected seed from the preview.
    for (const a of ["integrationsLoad", "connectApp", "disconnectApp", "connectOAuthApp"])
      expect(b).toContain(`action:'${a}'`);
    expect(b).not.toContain('connected=new Set');
    expect(() => new Function(b.replace(/^<script>/, "").replace(/<\/script>$/, ""))).not.toThrow();
  });
  it("parent serves the real catalogue and ACTIVE accounts only", async () => {
    const { readFileSync } = await import("node:fs");
    const { join } = await import("node:path");
    const src = readFileSync(join(process.cwd(), "src/pages/preview-shell/PreviewShellPage.tsx"), "utf8");
    for (const t of ["loadToolkitCatalog", "loadIntegrationConnections", "startIntegrationConnection",
      "startOAuthAppConnection", "disconnectIntegration", "waitForConnectionRefresh",
      'a.status !== "ACTIVE"', 'case "integrationsLoad"', 'case "connectOAuthApp"'])
      expect(src).toContain(t);
    // The old fake connect count / hard-coded catalogue path is gone
    // from the parent connect flow.
    expect(src).not.toContain("This app needs its own developer credentials — not connectable here yet");
  });
});

describe("composer/plus menu/create bot dec27", () => {
  it("composer pill restored, menu real, create uses approved sheetCreate", () => {
    const b = previewBridge("chat");
    expect(b).toContain(".composer #composerInput{flex:1!important");
    expect(b).toContain("background:transparent!important;border:0!important");
    expect(b).toContain("app.attachMenu=function");
    expect(b).toContain("pickAttach(");
    expect(b).toContain("app.plusMenu=function");
    expect(b).toContain("ev('sheetCreate(null)')");
    expect(b).not.toContain("botFormPage");
  });
});

describe("single displayed code superset3 dec27", () => {
  it("one build marker in bridge and parent, menu visible anchored to body", async () => {
    const b = previewBridge("home");
    expect(b).toContain("ceyo-2026-12-27-grok-v32");
    expect(b).toContain("window.__CEYO_BUILD__=CEYO_BUILD");
    expect(b).toContain("m.parentNode!==app.document.body");
    expect(b).toContain("transform:none!important;opacity:1!important;visibility:visible!important");
    expect(b).toContain("New section");
    const { readFileSync } = await import("node:fs");
    const { join } = await import("node:path");
    const src = readFileSync(join(process.cwd(), "src/pages/preview-shell/PreviewShellPage.tsx"), "utf8");
    expect(src).toContain('data-ceyo-build", CEYO_BUILD_ID');
    expect(src).toContain("{ sameTab: true }");
  });
  it("settings icons for every row label incl Arabic, Texting removed, integrations inline-sized", () => {
    const b = previewBridge("settings");
    for (const t of ["Haptics", "Phone settings", "Keyboard", "TON wallet", "الإحالة", "احصل على اشتراك مجاني", "/texting/i.test(label)"])
      expect(b).toContain(t);
    expect(b).toContain("width:'+sz+'px;height:'+sz+'px");
    expect(b).toContain("min-height:56px;padding:8px 14px;box-sizing:border-box");
    expect(() => new Function(b.replace(/^<script>/, "").replace(/<\/script>$/, ""))).not.toThrow();
  });
  it("superset3: no discarded CSS chunks, icon code compiles, sheet head balanced, one pricing", async () => {
    const { readFileSync } = await import("node:fs");
    const { join } = await import("node:path");
    const src = readFileSync(join(process.cwd(), "src/pages/preview-shell/PreviewShellPage.tsx"), "utf8");
    // A CSS string chunk without a leading + is a discarded expression:
    // every chunk from there to the next ; never reaches the stylesheet
    // (root cause of settings/integrations/menu/composer breakage).
    expect(src).not.toMatch(/\n {2}'\./);
    const b = previewBridge("settings");
    expect(b).toContain("createElementNS");
    expect(b).toContain("sheetHead\">(?:<button");
    expect(b).toContain("screen==='plans'");
    expect(b).toContain("scrollbar-width:none");
    expect(b).toContain(".bottomBar .circle{width:46px");
  });
});

describe("superset4 dec27", () => {
  it("bots allowlist: no cloud/snow, luminance colors", async () => {
    const m = await import("./PreviewShellPage");
    expect(m.SHAPES).not.toContain("cloud"); expect(m.SHAPES).not.toContain("snow");
    expect(m.normalizeBotShape("cloud")).toBe("circle");
    expect(m.normalizeBotColor("#ffffff")).toBe("#000000");
    expect(m.normalizeBotColor("#ff309b")).toBe("#ff309b");
    expect(m.colorLuminance("#ffffff")).toBeGreaterThan(0.85);
  });
  it("bridge: no share template, notif subpage, per-bot attach, menu toggle", () => {
    const b = previewBridge("home");
    expect(b).not.toContain("Share as template…");
    expect(b).toContain("__attachByBot"); expect(b).toContain("10 MB per file");
    expect(b).toContain("__menuAnchor"); expect(b).toContain("__intPerm");
    expect(() => new Function(b.replace(/^<script>/, "").replace(/<\/script>$/, ""))).not.toThrow();
  });
});

describe("superset5 dec27", () => {
  it("create: busy until confirm, stack replace, programmatic fill sync, parent dedupe", async () => {
    const b = previewBridge("home");
    expect(b).toContain("__submitDone");
    expect(b).toContain("botSubmitFailed");
    expect(b).toContain("app.nav('chat',{id:m.data.botId},true)");
    expect(b).not.toContain("setTimeout(function(){app.__submitBusy=0},4000)");
    expect(() => new Function(b.replace(/^<script>/, "").replace(/<\/script>$/, ""))).not.toThrow();
    const { readFileSync } = await import("node:fs");
    const { join } = await import("node:path");
    const src = readFileSync(join(process.cwd(), "src/pages/preview-shell/PreviewShellPage.tsx"), "utf8");
    expect(src).toContain("createBotInFlightRef");
    const rh = readFileSync(join(process.cwd(), "src/routes-app/routeHelpers.tsx"), "utf8");
    expect(rh).toContain("bootStyle()");
    expect(rh.slice(rh.indexOf("LazyFallback"), rh.indexOf("DeferredRoutes"))).not.toContain("#fcfcfc");
  });
});

describe("menu stability dec27 (Hamza: open menu moves suspiciously, all menus)", () => {
  it("menu placed once from anchor snapshot, never re-anchored on mutations", () => {
    const b = previewBridge("home");
    // snapshot + freeze guards
    expect(b).toContain("snapAnchor");
    expect(b).toContain("lastAnchorRect");
    expect(b).toContain("if(placedMenu===m)return");
    // no live-anchor repositioning (disconnected anchor used to centre the menu)
    expect(b).not.toContain("lastAnchor.isConnected?lastAnchor.getBoundingClientRect()");
    // pointerdown inside the menu must not make a menu item the anchor
    expect(b).toContain("closest('.menuPop'))return;var t=e.target");
    expect(b).not.toContain("closest('.mItem,.row,.botRow,button')");
    // resize only clamps, never re-anchors
    expect(b).toContain("addEventListener('resize'");
    // no entrance animation replay on any overlay after rerender
    expect(b).toContain(".menuPop,.menuPop.ourMore,.sheet,.groupSheet,.cxSheet19,.emojiSheet,.drawer,.dialog,.selToolbar,#msgMenuWrap,#emojiWrap{animation:none!important;transition:none!important}");
    expect(() => new Function(b.replace(/^<script>/, "").replace(/<\/script>$/, ""))).not.toThrow();
  });
});

describe("grok v32 dec27 (Hamza: like Grok Bot, settings icons, chat, create, theme)", () => {
  it("settings pages text-only, grok chat, no persona box in create, theme synced", () => {
    const b = previewBridge("settings");
    // settings + subpages: icons stripped, never injected
    expect(b).toContain("var SET29={settings:1,appearance:1");
    expect(b).toContain("var spec=__isSet?null:FIN29[label]");
    expect(b).toContain("#phone .rowIcon{display:none!important}");
    // Grok chat: plain assistant text, gray user bubble, no replay animation
    expect(b).toContain(".msg.bot,.bubble.bot,.botMsg{background:transparent!important");
    expect(b).toContain(".msg.user,.bubble.user,.msg.me{background:var(--chip)!important;border-radius:19px!important");
    expect(b).toContain(".msg,.bubble,.botRow,.drawerRow,.searchRow{animation:none!important");
    // create Bot: last persona box removed, our live Bots kept
    expect(b).toContain('createPersona'); expect(b).toContain('createState.persona=""');
    expect(b).toContain("ev('sheetCreate(null)')");
    // theme: prefs win, localStorage synced so Pricing cannot flip it
    expect(b).toContain("localStorage.setItem('megsy_theme',__th)");
    expect(() => new Function(b.replace(/^<script>/, "").replace(/<\/script>$/, ""))).not.toThrow();
  });
});
