import { useEffect, useMemo, useRef, useState } from "react";
import { buildLandingHtml } from "./buildLanding";
import { detectLandingLang, type LandingLang } from "./landingContent";
import { webAppUrl } from "@/config/domains";
import { marketerCodeForHost, cleanRefCode } from "@/lib/referrals/rules";
import { attributionQueryString } from "@/lib/analytics/attribution";

const LANG_KEY = "ceyo-landing-lang";

// In the isolated srcdoc frame a plain link would navigate the frame itself,
// and target="_top" is blocked by the Lovable preview sandbox. Route
// same-origin app links to the top frame instead; in-page anchors (#...) and
// external links keep their default behaviour.
const TOP_LINK_SCRIPT = `<script>
document.addEventListener("click", function (e) {
  var a = e.target && e.target.closest ? e.target.closest("a[href]") : null;
  if (!a) return;
  var raw = a.getAttribute("href") || "";
  if (!raw) return;
  if (raw.charAt(0) === "#") {
    // In-page anchors (Pricing/Bots/...) must scroll this document even
    // though it lives in the srcdoc frame; the browser default is lost
    // when the top URL carries a different hash.
    var target = document.getElementById(raw.slice(1));
    if (target) { e.preventDefault(); var y = target.getBoundingClientRect().top + window.scrollY; window.scrollTo({ top: y, behavior: "smooth" }); }
    return;
  }
  var u;
  try { u = new URL(a.href); } catch (err) { return; }
  // App links point at web.ceyo.si while the landing is ceyo.si: navigating
  // only the frame loads the app inside a blocked/embedded frame and loses
  // campaign params. Route every Ceyo-host link to the top window instead.
  var ceyoHost = u.hostname === "ceyo.si" || u.hostname.endsWith(".ceyo.si");
  var sameOrigin = false;
  try { sameOrigin = (u.origin === window.top.location.origin); } catch (err) { sameOrigin = false; }
  if (!ceyoHost && !sameOrigin) return;
  e.preventDefault();
  try {
    var topParams = new URLSearchParams(window.top.location.search);
    ["utm_source","utm_medium","utm_campaign","utm_term","utm_content","ref","gclid","fbclid"].forEach(function (k) {
      var v = topParams.get(k);
      if (v && !u.searchParams.has(k)) u.searchParams.set(k, v);
    });
  } catch (err) { /* keep the link as-is */ }
  try { window.top.location.href = u.href; } catch (err) { location.href = u.href; }
});
</script>`;

/** Main landing page. Rendered inside an isolated frame so the app's dark theme never touches it. */
export default function CeyoLanding() {
  const frame = useRef<HTMLIFrameElement>(null);
  const [lang, setLang] = useState<LandingLang>(() =>
    detectLandingLang(localStorage.getItem(LANG_KEY), new URLSearchParams(location.search).get("lang"), navigator.language),
  );

  const html = useMemo(() => {
    // Campaign params ride the Start href itself (not only the click
    // handler), so UTM/fbclid survive ceyo.si -> web.ceyo.si signup.
    const attributionQs = attributionQueryString(location.search);
    const ref = cleanRefCode(new URLSearchParams(location.search).get("ref"));
    const built = buildLandingHtml({ lang, appLink: (p) => {
      let path = ref ? `${p}${p.includes("?") ? "&" : "?"}ref=${ref}` : p;
      if (attributionQs) path = `${path}${path.includes("?") ? "&" : "?"}${attributionQs}`;
      return webAppUrl(location.host, location.origin, path);
    } });
    return built.includes("</body>") ? built.replace("</body>", `${TOP_LINK_SCRIPT}</body>`) : built + TOP_LINK_SCRIPT;
  }, [lang]);

  useEffect(() => {
    // Count one visit per browser session on a marketer page.
    const code = marketerCodeForHost(location.host) ?? cleanRefCode(new URLSearchParams(location.search).get("ref"));
    if (!code || sessionStorage.getItem("ceyo_ref_visit")) return;
    sessionStorage.setItem("ceyo_ref_visit", "1");
    void fetch("/api/public/ref-visit", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code }), keepalive: true }).catch(() => undefined);
  }, []);

  // The frame is exactly 100dvh; any outer scroll (cookie-banner body
  // padding, anchor scrollIntoView) slides the header off-screen leaving
  // a dark band. Lock the outer document while the landing is mounted.
  useEffect(() => {
    const de = document.documentElement, b = document.body;
    const prev = [de.style.overflow, b.style.overflow, b.style.paddingBottom];
    de.style.overflow = "hidden"; b.style.overflow = "hidden";
    window.scrollTo(0, 0);
    return () => { de.style.overflow = prev[0]; b.style.overflow = prev[1]; b.style.paddingBottom = prev[2]; };
  }, []);

  useEffect(() => {
    document.title = lang === "ar" ? "Ceyo — روبوتاتك الشخصية ومجموعاتك" : "Ceyo — Personal AI Bots That Do Whole Projects";
    const onMessage = (e: MessageEvent) => {
      if (e.source !== frame.current?.contentWindow) return;
      if (e.data?.type !== "ceyo-landing-language") return;
      const next: LandingLang = lang === "ar" ? "en" : "ar";
      localStorage.setItem(LANG_KEY, next);
      setLang(next);
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [lang]);

  return <iframe key={lang} ref={frame} title="Ceyo" srcDoc={html} style={{ display: "block", width: "100%", height: "100dvh", border: 0 }} onLoad={() => {
    const id = location.hash.slice(1);
    if (!id) return;
    try { const d = frame.current?.contentDocument; const el = d?.getElementById(id); if (d && el) d.defaultView?.scrollTo(0, el.getBoundingClientRect().top + (d.defaultView?.scrollY ?? 0)); } catch { /* frame not ready */ }
  }} />;
}
