/** Referral invite page: the main landing page design (owner Dec 31),
 * with the inviter's name and the $1 first-month offer. Every app link
 * carries the referral code so signup/checkout attribute the invite. */
import { useEffect, useMemo, useState } from "react";
import { useParams } from "react-router-dom";
import { buildLandingHtml } from "@/components/landing/buildLanding";
import { detectLandingLang } from "@/components/landing/landingContent";
import { cleanRefCode, REF_STORAGE_KEY } from "@/lib/referrals/rules";

// Links inside the isolated landing frame must navigate the top page,
// not the frame itself; in-page anchors keep scrolling the frame.
const TOP_LINK_SCRIPT = `<script>
document.addEventListener("click", function (e) {
  var a = e.target && e.target.closest ? e.target.closest("a[href]") : null;
  if (!a) return;
  var raw = a.getAttribute("href") || "";
  if (!raw || raw.charAt(0) === "#") {
    if (raw.charAt(0) === "#") {
      var target = document.getElementById(raw.slice(1));
      if (target) { e.preventDefault(); window.scrollTo({ top: target.getBoundingClientRect().top + window.scrollY, behavior: "smooth" }); }
    }
    return;
  }
  var u;
  try { u = new URL(a.href, window.top.location.href); } catch (err) { return; }
  if (u.origin !== window.top.location.origin && !u.hostname.endsWith(".ceyo.si") && u.hostname !== "ceyo.si") return;
  e.preventDefault();
  try { window.top.location.href = u.href; } catch (err) { location.href = u.href; }
});
</script>`;

export default function InvitePage() {
  const { code: raw } = useParams();
  const code = cleanRefCode(raw);
  const [inviter, setInviter] = useState<string | null>(null);
  const lang = detectLandingLang(localStorage.getItem("ceyo-landing-lang"), new URLSearchParams(location.search).get("lang"), navigator.language);

  useEffect(() => {
    document.title = lang === "ar" ? "أنت مدعو إلى Ceyo — ابدأ بدولار" : "You're invited to Ceyo — Start for $1";
    if (!code) return;
    try { localStorage.setItem(REF_STORAGE_KEY, code); } catch { /* private mode */ }
    let live = true;
    fetch("/api/public/ref-visit", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code }) })
      .then((r) => r.json().catch(() => null))
      .then((j) => { if (live && typeof j?.inviterName === "string" && j.inviterName) setInviter(j.inviterName); })
      .catch(() => { /* generic invite still works */ });
    return () => { live = false; };
  }, [code, lang]);

  const html = useMemo(() => {
    const built = buildLandingHtml({
      lang,
      invite: { inviter },
      appLink: (p) => (code ? `${p}${p.includes("?") ? "&" : "?"}ref=${code}` : p),
    });
    return built.includes("</body>") ? built.replace("</body>", `${TOP_LINK_SCRIPT}</body>`) : built + TOP_LINK_SCRIPT;
  }, [lang, inviter, code]);

  return (
    <iframe
      title="Ceyo"
      srcDoc={html}
      style={{ display: "block", width: "100%", height: "100dvh", border: 0 }}
    />
  );
}
