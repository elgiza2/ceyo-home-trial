import { memo, useCallback, useDeferredValue, useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Braces, Check, ChevronLeft, ChevronRight, ChevronsUpDown, ContactRound, Flower2, HeartPulse, Image as ImageIcon, Mail, Navigation, Plus, Search, X } from "lucide-react";
import { toast } from "sonner";
import { integrations as CATALOG, type Integration } from "@/lib/integrationsData";
import { disconnectIntegration, loadIntegrationConnections, loadIntegrationPermissions, loadToolkitCatalog, resolvePermissions, setIntegrationPermission, startIntegrationConnection, startOAuthAppConnection, waitForConnectionRefresh, integrationSlug, canonicalAppSlug, sameApp, type AppPermissions, type IntegrationAccount, type IntegrationPermissions, type NeedsOAuthApp, type PermissionMode } from "@/lib/integrationBackend";
import { IntegrationLogo } from "@/components/chat/integrations/IntegrationRow";
import { brandColorFor, brandIconFor } from "@/components/chat/integrations/brandIcons";
import ceyoIconOfficial from "@/assets/ceyo-icon-official.png";
import { CONNECTOR_SECTIONS, FEATURED_SLUGS, sectionBySlug, sectionOf, sortConnectors } from "@/lib/ceyo/connectorCategories";
import { getAuthState, subscribeAuthState } from "@/lib/authStore";
import { backToPrevious } from "@/hooks/useSmartBack";
import "@/styles/connectors.css";
import "@/styles/wabi-reference.css"; // TRIAL ONLY Jan 2: Wabi-reference Connectors rebuild in demo preview

type Nav = (to: string, opts?: { replace?: boolean }) => void;
/** Live catalogue cached for the session: reopening Connectors must not
 *  refetch/rebuild 2,259 rows (owner lag report Dec 12 02:29). */
let catalogCache: Integration[] | null = null;
/** Public catalogue persisted across visits (owner Dec 29, 2026:
 * Connectors opened blank). The live Composio list is public data, not
 * account data; a cached copy renders instantly while a fresh copy
 * loads behind it, and a failed refresh never blanks the page. */
const CATALOG_STORE_KEY = "ceyo_connectors_catalog_v1";
function readStoredCatalog(): Integration[] | null {
  try {
    const raw = localStorage.getItem(CATALOG_STORE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { at?: number; items?: Integration[] };
    if (!Array.isArray(parsed.items) || !parsed.items.length) return null;
    return parsed.items;
  } catch { return null; }
}
function storeCatalog(items: Integration[]) {
  try { localStorage.setItem(CATALOG_STORE_KEY, JSON.stringify({ at: Date.now(), items })); } catch { /* quota: session cache still works */ }
}
/** TRIAL ONLY (ceyo-home-trial, do not port to production): on the signed-out
 *  ?demo=1 preview the backend catalog cannot load, so seed the page with the
 *  bundled static catalog purely so Hamza can see the list/sheet on his phone.
 *  Production hosts guard this route and never take this branch. */
const isTrialDemoPreview = () => {
  if (typeof window === "undefined") return false;
  try {
    if (new URLSearchParams(window.location.search).get("demo") === "1") return true;
    return sessionStorage.getItem("ceyo_trial_demo") === "1";
  } catch {
    return new URLSearchParams(window.location.search).get("demo") === "1";
  }
};
const PAGE_SIZE = 30;
const HOME_PER_SECTION = 5;

const Logo = memo(function Logo({ item, size, large, priority }: { item: Integration; size: number; large?: boolean; priority?: boolean }) {
  return <span className={large ? "cn-logo cn-logo-lg" : "cn-logo"}><IntegrationLogo item={item} size={size} priority={priority} /></span>;
});

/** Bottom-sheet hero (Hamza Jan 2 reference): the Ceyo app icon behind-left
 *  and the external app's icon in a dark liquid-glass tile top-right. The
 *  glass tile follows the finger while pressed (transform only, clamped,
 *  slight tilt), then springs back to its rest pose on release. */
function SheetHeroIcons({ item }: { item: Integration }) {
  const dragRef = useRef<{ id: number; x: number; y: number } | null>(null);
  const reduced = () => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
  const onDown = (e: ReactPointerEvent<HTMLSpanElement>) => {
    if (reduced()) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    dragRef.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
    e.currentTarget.style.transition = "none";
    e.currentTarget.style.zIndex = "3";
  };
  const onMove = (e: ReactPointerEvent<HTMLSpanElement>) => {
    const d = dragRef.current;
    if (!d || d.id !== e.pointerId) return;
    const dx = clamp(e.clientX - d.x, -84, 84);
    const dy = clamp(e.clientY - d.y, -48, 64);
    e.currentTarget.style.transform = `translate3d(${dx}px, ${dy}px, 0) rotate(${clamp(dx * 0.16, -15, 15)}deg) scale(1.07)`;
  };
  const onUp = (e: ReactPointerEvent<HTMLSpanElement>) => {
    if (!dragRef.current || dragRef.current.id !== e.pointerId) return;
    dragRef.current = null;
    const el = e.currentTarget;
    el.style.transition = reduced() ? "none" : "transform .55s cubic-bezier(.34,1.56,.64,1)";
    el.style.transform = "";
    el.style.zIndex = "";
  };
  const Glyph = brandIconFor(item.app || item.id);
  // Brand glyphs are coloured for white tiles; on the dark glass tile a
  // near-black brand colour (GitHub) would vanish, so lift it to near-white.
  const rawGlyphColor = brandColorFor(item.app || item.id) || "#fff";
  const glyphColor = (() => {
    const m = /^#?([0-9a-f]{6})$/i.exec(rawGlyphColor.trim());
    if (!m) return rawGlyphColor;
    const n = parseInt(m[1], 16);
    const lum = (0.2126 * ((n >> 16) & 255) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255)) / 255;
    return lum < 0.38 ? "#f5f5f7" : rawGlyphColor;
  })();
  return (
    <div className="cn-sheet-icons">
      <span className="cn-ceyo-icon" aria-hidden="true"><img src={ceyoIconOfficial} alt="" /></span>
      <span className="cn-drag-icon" data-cn-drag-icon aria-label={`Drag ${item.name} icon`}
        onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}>
        {Glyph ? <Glyph size={54} color={glyphColor} aria-hidden="true" /> : <Logo item={item} size={68} large />}
      </span>
      <span className="cn-sheet-icons-hint" aria-hidden="true">Drag the glass icon</span>
    </div>
  );
}

/** Memoised row: defined outside the page so rows (and their logos) do not
 *  remount on every render/keystroke. */
const ConnectorRow = memo(function ConnectorRow({ item, connected, featured, onOpen }: {
  item: Integration; connected?: boolean; featured?: boolean; onOpen: (app: string) => void;
}) {
  // Whole row is the tap target — no Connect/View button clutter (owner
  // Dec 12 02:46). Connected state is a subtle check only.
  return (
    <button type="button" className={featured ? "cn-row cn-row-featured" : "cn-row"}
      aria-label={connected ? `${item.name}, connected` : item.name}
      onClick={() => onOpen(item.app)}>
      <Logo item={item} size={42} priority={featured} />
      <span className="cn-row-copy"><strong>{item.name}</strong>{featured && <small>{item.description}</small>}</span>
      {item.available === false
        ? <span className="cn-row-state">Unavailable</span>
        : connected
          ? <span className="cn-connected-check" aria-hidden="true"><Check size={13} strokeWidth={3} /></span>
          : !featured && <span className="cn-row-connect" aria-hidden="true">Connect</span>}
    </button>
  );
});
/** Allow / Ask / Deny selector opening an options menu (reference UI). */
function PermSelector({ label, value, onChange }: { label: string; value: PermissionMode; onChange: (mode: PermissionMode) => void }) {
  const [open, setOpen] = useState(false);
  const text = value === "allow" ? "Allow" : value === "ask" ? "Ask" : "Deny";
  return (
    <span className="cn-menu-wrap">
      <button type="button" className="cn-select-btn" aria-label={label} aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        {text}<ChevronsUpDown size={15} />
      </button>
      {open && <>
        <button type="button" className="cn-menu-backdrop" aria-label="Close menu" onClick={() => setOpen(false)} />
        <span className="cn-menu" role="menu" aria-label={`${label} options`}>
          {(["allow", "ask", "deny"] as PermissionMode[]).map((mode) => (
            <button key={mode} type="button" role="menuitemradio" aria-checked={value === mode}
              onClick={() => { setOpen(false); onChange(mode); }}>
              <span>{mode === "allow" ? "Allow" : mode === "ask" ? "Ask" : "Deny"}</span>
              {value === mode && <Check size={16} />}
            </button>
          ))}
        </span>
      </>}
    </span>
  );
}
let appsCache: { ownerId: string | null; updatedAt: number; connected: Record<string, boolean>; accounts: IntegrationAccount[] } | null = null;

function Apps({ nav, appId, sub, categorySlug }: { nav: Nav; appId?: string; sub?: string; categorySlug?: string }) {
  const ownerId = getAuthState().userId;
  if (appsCache?.ownerId !== ownerId) appsCache = null;
  const [connected, setConnectedState] = useState<Record<string, boolean>>(appsCache?.connected || {});
  const [accounts, setAccountsState] = useState<IntegrationAccount[]>(appsCache?.accounts || []);
  const setConnected = (v: Record<string, boolean>) => { appsCache = { ownerId, updatedAt: Date.now(), connected: v, accounts: appsCache?.accounts || [] }; setConnectedState(v); };
  const setAccounts = (v: IntegrationAccount[]) => { appsCache = { ownerId, updatedAt: Date.now(), connected: appsCache?.connected || {}, accounts: v }; setAccountsState(v); };
  const [error, setError] = useState("");
  const [tab, setTab] = useState<"available" | "connected">("available");
  const [busy, setBusy] = useState("");
  const [query, setQuery] = useState("");
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [oauthNeeds, setOauthNeeds] = useState<NeedsOAuthApp | null>(null);
  const [clientId, setClientId] = useState("");
  const [clientSecret, setClientSecret] = useState("");
  const [perms, setPerms] = useState<IntegrationPermissions>({});
  const [autoApprove, setAutoApprove] = useState<string[]>([]);
  const [menuFor, setMenuFor] = useState("");
  // TRIAL ONLY: Wabi-reference sheet selection (Jan 2) — ?sheet=<row key>
  // deep-links straight to a sheet for screenshots; row taps set it too.
  const [wrSheetKey, setWrSheetKey] = useState<string>(() => {
    try { return new URLSearchParams(window.location.search).get("sheet") || ""; } catch { return ""; }
  });
  const moreRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const homeScrollRef = useRef(0);
  // Home/detail/category share one .cn-scroll node, so its scrollTop used
  // to carry over: opening an app after scrolling the list landed mid-page
  // with the hero off-screen and the Connect button clipped at the top
  // (owner screenshot Dec 12 03:46). Detail/category always start at the
  // top; returning home restores where the list was.
  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = appId || categorySlug ? 0 : homeScrollRef.current;
  }, [appId, categorySlug]);
  const [catalog, setCatalog] = useState<Integration[]>(() => catalogCache || readStoredCatalog() || (isTrialDemoPreview() ? CATALOG : []));
  const [catalogAttempt, setCatalogAttempt] = useState(0);
  // Catalogue failure is its own state: the accounts refresh used to
  // overwrite it with "" and leave a blank black page with no error
  // and no Retry (owner screenshot Dec 29, 2026).
  const [catalogError, setCatalogError] = useState("");
  const [catalogLoading, setCatalogLoading] = useState(!catalogCache && !isTrialDemoPreview());
  const catalogRef = useRef(catalog);
  catalogRef.current = catalog;
  useEffect(() => {
    let live = true;
    // Only real Composio toolkits render (owner Dec 29 2026: no extra
    // apps that do not exist there). The static catalogue only enriches
    // matching live rows; if the live catalogue cannot load, show the
    // honest error instead of fake/extra apps.
    if (!catalogCache && !isTrialDemoPreview()) {
      setCatalogLoading(true);
      // Two automatic retries with backoff: a transient provider/network
      // failure used to dead-end the whole page blank.
      const load = (triesLeft: number): Promise<void> => loadToolkitCatalog(CATALOG)
        .then((items) => {
          if (!live) return;
          if (items.length) { catalogCache = items; storeCatalog(items); setCatalog(items); setCatalogError(""); }
          else if (!readStoredCatalog()) setCatalogError("App connections are not available right now.");
          setCatalogLoading(false);
        })
        .catch(() => triesLeft > 0
          ? new Promise<void>((r) => setTimeout(r, 1200)).then(() => load(triesLeft - 1))
          : (() => { if (live) { setCatalogLoading(false); if (!catalogRef.current.length) setCatalogError("App connections are not available right now."); } })());
      void load(2);
    }
    loadIntegrationPermissions().then((r) => { if (live) { setPerms(r.permissions as IntegrationPermissions); setAutoApprove(r.autoApproveApps); } }).catch(() => { /* defaults apply */ });
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [catalogAttempt]);
  const refresh = async (): Promise<boolean> => {
    try { const state = await loadIntegrationConnections(catalogRef.current); setConnected(state.connectedApps); setAccounts(state.accounts); setError(isTrialDemoPreview() ? "" : state.providerWarning || ""); return !state.providerWarning; } catch (e) { /* TRIAL ONLY: signed-out demo has no backend session — never surface its raw error (e.g. "Invariant failed") over the seeded preview. */ if (!isTrialDemoPreview()) setError(e instanceof Error ? e.message : "Could not load accounts"); return false; }
  };
  useEffect(() => {
    // Detail page always re-checks real connection state; home may use the
    // 30s cache. Never show a stale/fake connected account.
    if (appId || !appsCache || Date.now() - appsCache.updatedAt > 30_000) void refresh();
    const unsubscribe = subscribeAuthState((state) => { if (state.userId !== ownerId) appsCache = null; });
    return () => { unsubscribe(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ownerId, appId]);

  useEffect(() => {
    const el = moreRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) setVisibleCount((c) => c + PAGE_SIZE);
    }, { rootMargin: "600px" });
    io.observe(el);
    return () => io.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visibleCount, query, tab, categorySlug]);
  const finishConnect = async (item: Integration, popup: Window | null, before: number) => {
    // Also wait when popup is null: on Android the connect page opened in
    // the external browser, so polling is how we learn it finished.
    await waitForConnectionRefresh(async () => {
      const state = await loadIntegrationConnections(catalogRef.current);
      setConnected(state.connectedApps); setAccounts(state.accounts);
      return state.accounts.filter((a) => sameApp(a.app, item.app) && a.status === "ACTIVE").length > before;
    }, popup);
    toast.success(`${item.name} connected`);
    await refresh();
  };
  const toggle = async (item: Integration) => { if (accounts.length >= 10) { toast.error("You can connect up to 10 accounts."); return; }
    setBusy(item.app);
    try {
      const before = accounts.filter((a) => sameApp(a.app, item.app) && a.status === "ACTIVE").length;
      const result = await startIntegrationConnection(item);
      if (result.mode === "needs_oauth_app") { setOauthNeeds(result.needsOAuthApp); return; }
      if (result.mode === "redirect") return; // navigating to the provider in this tab
      await finishConnect(item, result.popup, before);
    } catch (error) { toast.error(error instanceof Error ? error.message : "Could not connect"); } finally { setBusy(""); }
  };
  const submitOAuthApp = async (item: Integration) => {
    if (!clientId.trim() || !clientSecret.trim()) { toast.error("Enter both the Client ID and Client Secret"); return; }
    setBusy(item.app);
    try {
      const before = accounts.filter((a) => sameApp(a.app, item.app) && a.status === "ACTIVE").length;
      const result = await startOAuthAppConnection(item, clientId.trim(), clientSecret.trim());
      setClientSecret(""); setOauthNeeds(null);
      if (result.mode === "redirect") return;
      await finishConnect(item, result.popup, before);
    } catch (error) { toast.error(error instanceof Error ? error.message : "Could not connect"); } finally { setBusy(""); }
  };
  const disconnect = (item: Integration, account: IntegrationAccount) => {
    setMenuFor(""); setBusy(item.app);
    // Optimistic: the row disappears at once; refresh reconciles.
    setAccounts(accounts.filter((a) => a.id !== account.id));
    void disconnectIntegration(item, account.id)
      .then(async () => { toast.success(`${item.name} disconnected`); await refresh(); })
      .catch(async (e) => { toast.error(e instanceof Error ? e.message : "Could not disconnect"); await refresh(); })
      .finally(() => setBusy(""));
  };
  const changePermission = async (item: Integration, kind: keyof AppPermissions, mode: PermissionMode) => {
    const slug = integrationSlug(item.app);
    setPerms((prev) => ({ ...prev, [slug]: { ...(prev[slug] || {}), [kind]: mode } }));
    try { await setIntegrationPermission(item.app, kind, mode); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Could not save permission"); }
  };

  // Match by canonical identity too: the URL may carry the static slug
  // (google_sheets / vercel) while the live catalogue row is googlesheets /
  // vercel_mcp — exact match dropped the user back to the list mid-open.
  const detailIndex = useMemo(() => {
    const map = new Map<string, Integration>();
    for (const item of catalog) { map.set(item.app, item); map.set(item.id, item); if (!map.has(canonicalAppSlug(item.app))) map.set(canonicalAppSlug(item.app), item); }
    return map;
  }, [catalog]);
  const detail = appId ? detailIndex.get(appId) || detailIndex.get(canonicalAppSlug(appId)) : undefined;
  // Only a real ACTIVE Composio account counts as connected. INITIATED /
  // EXPIRED leftovers from abandoned connect attempts must never render as
  // a connected account (owner bug Dec 12 02:31).
  const detailAccounts = detail ? accounts.filter((a) => sameApp(a.app, detail.app) && a.status === "ACTIVE") : [];
  const accountLabel = (account: IntegrationAccount) =>
    account.label && !/^[a-z0-9_]+-[a-z0-9]{6,}$/i.test(account.label) ? account.label : detail?.name || account.label;
  const isConnected = (item: Integration) => !!(connected[item.app] || connected[canonicalAppSlug(item.app)]);
  // One source of truth: counter and Connected tab both derive from the
  // catalogue rows that are really connected (ACTIVE account). Counting
  // raw accounts showed 7/10 while the tab was empty (INITIATED/EXPIRED
  // leftovers and non-catalogue apps are not connected apps).
  const connectedAppsList = catalog.filter((item) => isConnected(item));

  const head = (title: string, back: () => void) => (
    <div className="cn-head">
      <button type="button" className="cn-round" aria-label="Back" onClick={back}><ChevronLeft size={22} /></button>
      <h1>{title}</h1><span style={{ width: 40 }} />
    </div>
  );

  const deferredQuery = useDeferredValue(query);
  const openApp = useCallback((app: string) => nav(`/settings/apps/${encodeURIComponent(app)}`), [nav]);
  const searchText = useMemo(() => new Map<string, string>(catalog.map((i) => [i.id,
    [i.name, i.description, i.app, i.id, i.category, ...(i.categories || []), i.domain || ""].join(" ").toLowerCase().replace(/[\s_-]+/g, "")])), [catalog]);
  const sectionSlugOf = useMemo(() => {
    const map = new Map<string, string>();
    for (const item of catalog) map.set(item.id, sectionOf(item).slug);
    return map;
  }, [catalog]);
  const q = deferredQuery.trim().toLowerCase();
  const connectedKey = useMemo(() => Object.keys(connected).filter((k) => connected[k]).sort().join(","), [connected]);
  // Sort once per catalogue/connected-set; searching only filters the
  // pre-sorted list (no 2,259-row localeCompare sort per keystroke).
  const sortedCatalog = useMemo(() => sortConnectors(catalog, (item) => !!(connected[item.app] || connected[canonicalAppSlug(item.app)])),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [catalog, connectedKey]);
  const qWords = q.split(/[\s_-]+/).filter(Boolean);
  const pool = useMemo(() => sortedCatalog.filter((item) =>
    (!q || qWords.every((w) => (searchText.get(item.id) || "").includes(w))) && (tab === "available" || connectedAppsList.some((c) => c.id === item.id))),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [sortedCatalog, q, tab, connectedKey, searchText]);
  const featured = useMemo(() => FEATURED_SLUGS
    .map((slug) => catalog.find((i) => integrationSlug(i.app) === slug))
    .filter((i): i is Integration => !!i), [catalog]);
  const sectionsWithItems = useMemo(() => {
    const bySlug = new Map<string, Integration[]>();
    for (const item of pool) {
      const slug = sectionSlugOf.get(item.id) || "";
      const list = bySlug.get(slug); if (list) list.push(item); else bySlug.set(slug, [item]);
    }
    return CONNECTOR_SECTIONS
      .map((section) => ({ section, items: bySlug.get(section.slug) || [] }))
      .filter(({ items }) => items.length > 0);
  }, [pool, sectionSlugOf]);


  // ── TRIAL ONLY (ceyo-home-trial, do not port as-is): Jan 2 2027 rebuild of
  // Connectors to match Hamza's real Wabi screenshots — Connected card,
  // Available card (device rows first, then A–Z apps, outline Connect
  // pills), and the Health Connect-style bottom sheet. Demo preview only;
  // signed-in Ceyo keeps the search/tabs/Featured home below. Connected
  // demo rows are seeded from Hamza's screenshots with the WhatsApp number
  // masked (public GitHub Pages bundle — no full private identifiers).
  if (isTrialDemoPreview()) {
    type WrRow = {
      key: string; name: string; desc?: string; icon: React.ReactNode;
      item?: Integration; device?: string; connectedLabel?: string; addLabel?: string;
    };
    const wrSlugOf = (item: Integration) => integrationSlug(item.app || item.id);
    const wrFind = (slug: string) => catalog.find((i) => wrSlugOf(i) === slug || i.id === slug);
    const wrNameOf = (item: Integration) => {
      const slug = wrSlugOf(item);
      if (slug === "googlecalendar") return "Calendar";
      if (slug === "whatsapp_business") return "WhatsApp";
      return item.name;
    };
    const wrDescOverrides: Record<string, string> = {
      asana: "Find, create and update tasks, projects and comments",
      dropbox: "Search, read, organize and share your files",
      calendly: "See meetings and availability, share scheduling links and book meetings",
    };
    const wrDescOf = (item: Integration) => {
      const slug = wrSlugOf(item);
      if (slug === "googlecalendar") return undefined;
      return wrDescOverrides[slug] || item.description;
    };
    const wrDeviceIcon = (kind: string, size = 46) => {
      const box = (bg: string, children: React.ReactNode) => (
        <span className="wr-device-icon" style={{ background: bg, width: size, height: size, borderRadius: Math.round(size * 0.28) }} aria-hidden="true">{children}</span>
      );
      switch (kind) {
        case "contacts": return box("linear-gradient(135deg,#7b5cff,#3b82f6)", <ContactRound size={Math.round(size * 0.52)} />);
        case "health": return box("#f4f4f4", <HeartPulse size={Math.round(size * 0.52)} color="#ff2d55" />);
        case "location": return box("#0a84ff", <Navigation size={Math.round(size * 0.5)} />);
        case "photos": return box("#ffffff", <Flower2 size={Math.round(size * 0.54)} color="#ec4899" />);
        case "custommcp": return box("#1a1a1a", <Braces size={Math.round(size * 0.52)} color="#fff" />);
        case "email": return box("#ffffff", <Mail size={Math.round(size * 0.52)} color="#111111" />);
        default: return box("#262626", <ImageIcon size={Math.round(size * 0.5)} />);
      }
    };
    const wrCatalogBySlug = (slug: string) => wrFind(slug);
    const wrRowFromItem = (item: Integration): WrRow => ({
      key: `app:${wrSlugOf(item)}`, name: wrNameOf(item), desc: wrDescOf(item),
      icon: <Logo item={item} size={46} />, item,
    });
    const wrConnectedRows: WrRow[] = [
      { key: "conn:github", name: "GitHub", desc: "elgiza2", icon: wrCatalogBySlug("github") ? <Logo item={wrCatalogBySlug("github")!} size={46} /> : wrDeviceIcon("custommcp"), item: wrCatalogBySlug("github"), connectedLabel: "Connected as elgiza2" },
      { key: "conn:gmail", name: "Gmail", desc: "5 accounts", icon: wrCatalogBySlug("gmail") ? <Logo item={wrCatalogBySlug("gmail")!} size={46} /> : wrDeviceIcon("email"), item: wrCatalogBySlug("gmail"), connectedLabel: "5 accounts connected", addLabel: "Connect another account" },
      { key: "conn:telegram", name: "Telegram", desc: "M", icon: wrCatalogBySlug("telegram") ? <Logo item={wrCatalogBySlug("telegram")!} size={46} /> : wrDeviceIcon("location"), item: wrCatalogBySlug("telegram"), connectedLabel: "Connected" },
      { key: "conn:whatsapp", name: "WhatsApp", desc: "+20 ••• ••• 5727", icon: wrCatalogBySlug("whatsapp_business") ? <Logo item={wrCatalogBySlug("whatsapp_business")!} size={46} /> : wrDeviceIcon("health"), item: wrCatalogBySlug("whatsapp_business"), connectedLabel: "Connected" },
    ];
    const wrDeviceRows: WrRow[] = [
      { key: "dev:contacts", name: "Contacts", icon: wrDeviceIcon("contacts"), device: "contacts" },
      { key: "dev:health", name: "Health Connect", icon: wrDeviceIcon("health"), device: "health" },
      { key: "dev:location", name: "Location", icon: wrDeviceIcon("location"), device: "location" },
      { key: "dev:photos", name: "Photos", icon: wrDeviceIcon("photos"), device: "photos" },
    ];
    const wrExcludedSlugs = new Set(["github", "gmail", "telegram", "whatsapp_business", "email"]);
    const wrCatalogRows: WrRow[] = catalog
      .filter((item) => !wrExcludedSlugs.has(wrSlugOf(item)))
      .map(wrRowFromItem);
    const wrCustomRows: WrRow[] = [
      { key: "dev:custommcp", name: "Custom MCP", desc: "Add a server by URL so Wabi can use the tools it makes available.", icon: wrDeviceIcon("custommcp"), device: "custommcp" },
      { key: "dev:email", name: "Email", desc: "iCloud, Outlook", icon: wrDeviceIcon("email"), device: "email" },
    ];
    const wrSortKey = (name: string) => {
      const lower = name.toLowerCase();
      const stripped = lower.replace(/^[^a-z]+/, "") || lower;
      return `${/^[a-z]/.test(lower) ? 0 : 1}:${stripped}`;
    };
    // The real Available card opens Photos -> Asana -> Calendar -> Calendly
    // -> Custom MCP -> Dropbox -> Email (Hamza's screenshot). Seed exactly
    // those rows first (catalog-backed where the catalog has them), then
    // the rest of the catalog A-Z behind them.
    const wrHeroRows: WrRow[] = [];
    const wrHeroPush = (slug: string) => { const it = wrFind(slug); if (it) wrHeroRows.push(wrRowFromItem(it)); };
    wrHeroPush("asana");
    wrHeroPush("googlecalendar");
    wrHeroPush("calendly");
    const wrMcpRow = wrCustomRows.find((r) => r.key === "dev:custommcp");
    if (wrMcpRow) wrHeroRows.push(wrMcpRow);
    wrHeroPush("dropbox");
    const wrEmailRow = wrCustomRows.find((r) => r.key === "dev:email");
    if (wrEmailRow) wrHeroRows.push(wrEmailRow);
    const wrHeroKeys = new Set(wrHeroRows.map((r) => r.key));
    const wrRestRows: WrRow[] = wrCatalogRows
      .filter((r) => !wrHeroKeys.has(r.key))
      .sort((a, b) => wrSortKey(a.name).localeCompare(wrSortKey(b.name)));
    const wrAlphaRows: WrRow[] = [...wrHeroRows, ...wrRestRows];
    const wrSheetFor = (row: WrRow): { desc: string; sharing: string; button: string } => {
      if (row.connectedLabel) return { desc: row.desc || "", sharing: row.connectedLabel, button: "Connected" };
      switch (row.key) {
        case "dev:health": return {
          desc: "Wabi sends activity, sleep, heart, workout and weight summaries from Health Connect to its servers for its AI to use. You choose which categories to share. Disconnecting deletes the stored copy.",
          sharing: "Wabi hasn't asked for health access yet.", button: "Connect health",
        };
        case "dev:contacts": return {
          desc: "Wabi can find and organize the people you message, and suggest who to share things with.",
          sharing: "Wabi hasn't asked for contacts access yet.", button: "Connect Contacts",
        };
        case "dev:location": return {
          desc: "Wabi can use your approximate location to time reminders and local suggestions around you.",
          sharing: "Wabi hasn't asked for location access yet.", button: "Connect Location",
        };
        case "dev:photos": return {
          desc: "Wabi can use photos you pick to recognize places and moments in your chats.",
          sharing: "Wabi hasn't asked for photos access yet.", button: "Connect Photos",
        };
        case "dev:custommcp": return {
          desc: "Add a server by URL so Wabi can use the tools it makes available.",
          sharing: "Wabi hasn't asked for server access yet.", button: "Connect Custom MCP",
        };
        case "dev:email": return {
          desc: "Read and send iCloud and Outlook mail from your connected mailboxes.",
          sharing: "Wabi hasn't asked for email access yet.", button: "Connect Email",
        };
        default: return {
          desc: row.desc || `${row.name} connects to Wabi so your assistant can work with it for you.`,
          sharing: "Wabi hasn't asked for access yet.", button: `Connect ${row.name}`,
        };
      }
    };
    const wrAllRows = [...wrConnectedRows, ...wrDeviceRows, ...wrAlphaRows];
    const wrSheetRow =
      wrAllRows.find((r) => r.key === wrSheetKey) ||
      (wrSheetKey ? wrAllRows.find((r) => r.name.toLowerCase() === wrSheetKey.toLowerCase() || r.key.endsWith(`:${wrSheetKey.toLowerCase()}`)) : undefined) ||
      (appId ? (() => { const it = wrFind(appId) || wrFind(canonicalAppSlug(appId)); return it ? wrRowFromItem(it) : undefined; })() : undefined);

    const wrHead = (back: () => void) => (
      <div className="wr-head">
        <button type="button" className="wr-round" aria-label="Back" onClick={back}><ChevronLeft size={22} /></button>
        <h1>Connectors</h1><span />
      </div>
    );
    const wrBackToList = () => { setWrSheetKey(""); if (appId) nav("/settings/apps", { replace: true }); };

    if (wrSheetRow) {
      const info = wrSheetFor(wrSheetRow);
      const isHealth = wrSheetRow.key === "dev:health";
      const heroIcon = (big: boolean) => wrSheetRow.item
        ? <Logo item={wrSheetRow.item} size={big ? 72 : 66} large />
        : wrDeviceIcon(wrSheetRow.device || "photos", big ? 76 : 68);
      return <div className="wr-page">
        <div className="wr-head">
          <button type="button" className="wr-round" aria-label="Back" onClick={wrBackToList}><ChevronLeft size={22} /></button>
          <h1>Connectors</h1><span />
        </div>
        <button type="button" className="wr-sheet-backdrop" aria-label="Close" onClick={wrBackToList} />
        <div className="wr-sheet" role="dialog" aria-modal="true" aria-label={wrSheetRow.name}>
          <div className="wr-grab" aria-hidden="true" />
          <div className="wr-sheet-scroll">
            <div className="wr-sheet-icons" aria-hidden="true">
              <span className="wr-hero-tile-l">{isHealth ? <span className="wr-dots"><i /><i /><i /><i /></span> : heroIcon(false)}</span>
              <span className="wr-hero-tile-r">{isHealth ? <span className="wr-toggle-glyph" /> : heroIcon(true)}</span>
            </div>
            <h2>{wrSheetRow.name}</h2>
            <p className="wr-sheet-desc">{info.desc}</p>
            <section className="wr-sharing" aria-label="Sharing">
              <h3>Sharing</h3>
              <p>{info.sharing}</p>
              <button type="button" className="wr-sharing-row" onClick={() => toast("Sharing controls open in the real app")}>
                <span>How sharing works</span><ChevronRight size={19} />
              </button>
            </section>
            <button type="button" className="wr-connect-big" disabled={!!wrSheetRow.connectedLabel}
              onClick={() => toast("This is a preview — nothing was connected")}>{info.button}</button>
          </div>
        </div>
      </div>;
    }

    const wrConnRow = (row: WrRow, pill: boolean) => (
      <button key={row.key} type="button" className="wr-conn-row" aria-label={row.name} onClick={() => setWrSheetKey(row.key)}>
        {row.icon}
        <span className="wr-conn-copy"><strong>{row.name}</strong>{row.desc && <small>{row.desc}</small>}</span>
        {pill ? <span className="wr-connect-pill" aria-hidden="true">Connect</span> : <ChevronRight size={20} className="wr-chev" />}
      </button>
    );
    const wrVisibleAlpha = wrAlphaRows.slice(0, visibleCount);
    return <div className="wr-page">
      {wrHead(() => backToPrevious(() => nav("/settings", { replace: true })))}
      <div className="wr-inner">
        <p className="wr-sec-label">Connected</p>
        <section className="wr-card" aria-label="Connected">
          {wrConnectedRows.map((row) => (
            <div key={row.key}>
              {wrConnRow(row, false)}
              <button type="button" className="wr-add-row" onClick={() => setWrSheetKey(row.key)}>
                <Plus size={19} /><span>{row.addLabel || "Connect a second account"}</span>
              </button>
            </div>
          ))}
        </section>
        <p className="wr-sec-label">Available</p>
        <section className="wr-card" aria-label="Available">
          {[...wrDeviceRows, ...wrVisibleAlpha].map((row) => wrConnRow(row, true))}
        </section>
        {visibleCount < wrAlphaRows.length && (
          <button type="button" className="wr-loadmore" onClick={() => setVisibleCount((c) => c + PAGE_SIZE)}>Show more apps</button>
        )}
      </div>
    </div>;
  }

  // ── App detail page (one page: accounts + permissions + disconnect).
  // The old /permissions sub-route renders this same page.
  if (detail) {
    const slug = integrationSlug(detail.app);
    const p = resolvePermissions(perms, slug, autoApprove);
    const hasAccount = detailAccounts.length > 0;
    const needsOAuthForm = detail.available !== false && (detail.authType === "oauth_app" || (!!oauthNeeds && sameApp(oauthNeeds.slug, detail.app)));
    const selector = (kind: keyof AppPermissions, label: string) => (
      <PermSelector label={label} value={p[kind]} onChange={(mode) => void changePermission(detail, kind, mode)} />
    );
    const permRow = (title: string, subText: string, control: React.ReactNode, dim = false) => (
      <div className={dim ? "cn-perm-row cn-dim" : "cn-perm-row"} key={title}>
        <div className="cn-perm-copy"><strong>{title}</strong>{subText && <small>{subText}</small>}</div>{control}
      </div>
    );
    const focusOAuthForm = () => { const el = document.getElementById("cn-oauth-client-id"); el?.scrollIntoView({ behavior: "smooth", block: "center" }); window.setTimeout(() => el?.focus(), 350); };
    const addBtn = <button type="button" className="cn-link" style={{ border: 0, background: "transparent", cursor: "pointer" }} disabled={busy === detail.app} onClick={() => needsOAuthForm ? focusOAuthForm() : void toggle(detail)}>Add</button>;
    const permControl = (kind: keyof AppPermissions, label: string) => hasAccount ? selector(kind, label) : addBtn;
    const closeSheet = () => backToPrevious(() => nav("/settings/apps", { replace: true }));
    return <div className="cn-page">
      {head("Connectors", closeSheet)}
      <button type="button" className="cn-sheet-backdrop" aria-label="Close" onClick={closeSheet} />
      <div className="cn-sheet" role="dialog" aria-modal="true" aria-label={detail.name}>
        <div className="cn-sheet-grab" aria-hidden="true" />
        <div className="cn-sheet-scroll" ref={scrollRef}>
        <div className="cn-detail-hero">
          <SheetHeroIcons item={detail} /><h2>{detail.name}</h2><p>{detail.description}</p>{(detail.docsUrl || detail.domain) && <a className="cn-docs-btn" href={detail.docsUrl || `https://${detail.domain}`} target="_blank" rel="noreferrer">Official documentation</a>}
        </div>
        {!isTrialDemoPreview() && error && <p className="cn-note" role="alert">{error}</p>}
        {hasAccount ? <>
          <p className="cn-label">Accounts</p>
          <section className="cn-card" aria-label="Accounts">
            {detailAccounts.map((account) => (
              <div className="cn-perm-row" key={account.id}>
                <span className="cn-avatar" aria-hidden="true">{accountLabel(account).trim()[0]?.toUpperCase() || "?"}</span>
                <div className="cn-perm-copy"><strong dir="auto">{accountLabel(account)}</strong>
                  <small>Connected</small></div>
                {menuFor === account.id
                  ? <button type="button" className="cn-disconnect-inline" aria-label={`Disconnect ${accountLabel(account)}`} disabled={!!busy} onClick={() => disconnect(detail, account)}><X size={16} />Disconnect</button>
                  : <button type="button" className="cn-dots" aria-label={`Account options ${accountLabel(account)}`} aria-haspopup="menu" onClick={() => setMenuFor(account.id)}>•••</button>}
              </div>
            ))}
            {detail.available !== false && (
              <button type="button" className="cn-row" disabled={busy === detail.app} onClick={() => needsOAuthForm ? focusOAuthForm() : void toggle(detail)}>
                <span className="cn-row-copy"><strong className="cn-add">{busy === detail.app ? "…" : "Add new account"}</strong></span>
              </button>
            )}
          </section>
        </> : detail.available !== false && !needsOAuthForm && (
          <button type="button" className="cn-connect-big" disabled={busy === detail.app} onClick={() => void toggle(detail)}>
            {busy === detail.app ? "…" : `Connect ${detail.name}`}
          </button>
        )}
        <p className="cn-label">Read permissions</p>
        <section className="cn-card" aria-label="Read permissions">
          {permRow(`Access ${detail.name} data`, hasAccount ? "" : "Needs additional access", permControl("read", "Access data"), !hasAccount)}
          {permRow("Search and list", hasAccount ? "" : "Needs additional access", permControl("read", "Search and list"), !hasAccount)}
        </section>
        <p className="cn-label">Write and delete permissions</p>
        <section className="cn-card" aria-label="Write and delete permissions">
          {permRow("Create and edit", hasAccount ? "" : "Needs additional access", permControl("write", "Create and edit"), !hasAccount)}
          {permRow("Send on your behalf", hasAccount ? "" : "Needs additional access", permControl("write", "Send on your behalf"), !hasAccount)}
          {permRow("Delete and move to trash", "Needs additional access", addBtn, true)}
        </section>
        <p className="cn-label">Background actions</p>
        <section className="cn-card" aria-label="Background actions">
          {permRow("Background sync", "", selector("background", "Background sync"))}
        </section>
        {detail.available === false && <p className="cn-note">This app can't be connected yet.</p>}
        {detail.available !== false && detail.authType === "own_credentials" && !hasAccount && <p className="cn-note">You'll enter your own API key on the secure connect page.</p>}
        {needsOAuthForm && <>
          <p className="cn-note">{detail.name} connects through your own developer app. Create an app in {detail.name}'s developer settings, then paste its Client ID and Client Secret here. They are sent only to the connection service and never stored by Ceyo.{(oauthNeeds?.docsUrl || detail.docsUrl) && <> <a href={oauthNeeds?.docsUrl || detail.docsUrl} target="_blank" rel="noreferrer">How to create the app</a></>}</p>
          <div className="cn-oauth">
            <input id="cn-oauth-client-id" aria-label="Client ID" placeholder="Client ID" autoComplete="off" value={clientId} onChange={(e) => setClientId(e.target.value)} />
            <input aria-label="Client Secret" placeholder="Client Secret" type="password" autoComplete="off" value={clientSecret} onChange={(e) => setClientSecret(e.target.value)} />
          </div>
          <button type="button" className="cn-connect-big" disabled={busy === detail.app} onClick={() => void submitOAuthApp(detail)}>{busy === detail.app ? "…" : hasAccount ? "Add account" : "Connect"}</button>
        </>}
        {hasAccount && <div className="cn-disconnect">
          <button type="button" disabled={!!busy} onClick={() => detailAccounts.forEach((a) => disconnect(detail, a))}>Disconnect</button>
        </div>}
        </div>
      </div>
    </div>;
  }

  // ── Connectors home + category page ───────────────────────────────────
  // All heavy work (search index, section map, sort of 2,259 apps) is
  // memoised and keyed on the deferred query, so typing/scrolling never
  // re-sorts the catalogue on the main thread.
  const searchBox = (
    <div className="cn-search"><Search size={19} /><input aria-label="Search connectors" placeholder="Search" value={query} onChange={(e) => { setQuery(e.target.value); setVisibleCount(PAGE_SIZE); }} /></div>
  );
  // Paginated list (50/page) with infinite scroll; only rendered rows mount
  // logos, and logos lazy-load — the full catalogue never hits the DOM.
  const listWithMore = (items: Integration[], emptyText: string) => <>
    {items.length
      ? <section className="cn-card">{items.slice(0, visibleCount).map((item) => (
          <ConnectorRow key={item.id} item={item} connected={isConnected(item)} onOpen={openApp} />
        ))}</section>
      : <p className="cn-empty">{emptyText}</p>}
    {visibleCount < items.length && <div ref={moreRef} style={{ textAlign: "center", padding: 16 }}>
      <button type="button" className="cn-link" style={{ border: 0, background: "transparent", cursor: "pointer" }} onClick={() => setVisibleCount((c) => c + PAGE_SIZE)}>More apps</button></div>}
  </>;

  const category = categorySlug ? sectionBySlug(categorySlug) : undefined;
  if (categorySlug) {
    const items = category ? pool.filter((item) => sectionSlugOf.get(item.id) === category.slug) : [];
    return <div className="cn-page">
      {head(category?.name || "Category", () => backToPrevious(() => nav("/settings/apps", { replace: true })))}
      <div className="cn-scroll" ref={scrollRef}>
        {searchBox}
        {!isTrialDemoPreview() && error && <p className="cn-note" role="alert">{error}</p>}
        {listWithMore(items, q ? "No apps match your search" : "No apps in this category yet")}
      </div>
    </div>;
  }

  const searching = !!q || tab === "connected";
  return <div className="cn-page">
    {head("Connectors", () => backToPrevious(() => nav("/settings", { replace: true })))}
    <div className="cn-scroll" ref={scrollRef} onScroll={(e) => { homeScrollRef.current = e.currentTarget.scrollTop; }}>
      {searchBox}
      <div className="cn-segment" role="tablist" aria-label="Connector filter">
        <button type="button" role="tab" aria-selected={tab === "available"} data-active={tab === "available"} onClick={() => setTab("available")}>Available</button>
        <button type="button" role="tab" aria-selected={tab === "connected"} data-active={tab === "connected"} onClick={() => setTab("connected")}>Connected</button>
      </div>
      {!isTrialDemoPreview() && (catalogError || error) && <p className="cn-note" role="alert">{catalogError || error}{" "}
        <button type="button" className="cn-link" style={{ border: 0, background: "transparent", cursor: "pointer", padding: 0 }}
          onClick={() => { setError(""); setCatalogError(""); catalogCache = null; setCatalogAttempt((n) => n + 1); void refresh(); }}>Retry</button></p>}
      {catalogLoading && !catalog.length && !catalogError && <p className="cn-empty" role="status">Loading apps…</p>}
      {searching ? listWithMore(pool, tab === "connected" ? "No connected apps yet" : "No apps match your search") : <>
        {featured.length > 0 && <>
          <div className="cn-sec"><h2>Featured</h2></div>
          <section className="cn-card cn-featured">{featured.map((item) => (
            <ConnectorRow key={item.id} item={item} connected={isConnected(item)} featured onOpen={openApp} />
          ))}</section>
        </>}
        {sectionsWithItems.map(({ section, items }) => (
          <div key={section.slug} className="cn-sec-wrap">
            <div className="cn-sec"><h2>{section.name}</h2>
              {items.length > HOME_PER_SECTION && <button type="button" onClick={() => nav(`/settings/apps/category/${section.slug}`)}>See all <ChevronRight size={16} /></button>}
            </div>
            <section className="cn-card">{items.slice(0, HOME_PER_SECTION).map((item) => (
              <ConnectorRow key={item.id} item={item} connected={isConnected(item)} onOpen={openApp} />
            ))}</section>
          </div>
        ))}
      </>}
    </div>
  </div>;
}


export default function CeyoAppsSettings() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const nav = useCallback((to: string, opts?: { replace?: boolean }) => navigate(to, opts), [navigate]);
  // TRIAL ONLY demo preview (see CeyoSettings): static page - taps must not
  // navigate to app/category pages or fire connect actions.
  const demo = isTrialDemoPreview();
  const inertRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!demo) return;
    const el = inertRef.current;
    if (!el) return;
    const block = (event: MouseEvent) => {
      const target = event.target instanceof Element ? event.target : null;
      const interactive = target?.closest('button, a, [role="button"]');
      if (interactive && el.contains(interactive) && !interactive.closest('[role="tablist"]')) {
        event.preventDefault();
        event.stopPropagation();
      }
    };
    const blockSubmit = (event: Event) => event.preventDefault();
    el.addEventListener("click", block, true);
    el.addEventListener("submit", blockSubmit, true);
    return () => {
      el.removeEventListener("click", block, true);
      el.removeEventListener("submit", blockSubmit, true);
    };
  }, [demo]);
  const parts = pathname.split("/");
  const appId = parts[3] && parts[3] !== "category" ? decodeURIComponent(parts[3]) : undefined;
  const page = parts[3] === "category"
    ? <Apps nav={nav} categorySlug={parts[4] ? decodeURIComponent(parts[4]) : ""} />
    : <Apps nav={nav} appId={appId} sub={parts[4]} />;
  if (!demo) return page;
  return <div ref={inertRef} data-inert-preview="true">{page}</div>;
}
