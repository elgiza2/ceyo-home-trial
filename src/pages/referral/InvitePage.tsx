/** Referral invite landing (owner-approved preview Dec 29, 2026):
 * Hamza's original live bots on top, inviter name from the link,
 * $1 first month ladder, no trial claim. */
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { BOT_SHAPES } from "@/pages/agent/hub/botLooks";
import { cleanRefCode, REF_STORAGE_KEY } from "@/lib/referrals/rules";
import { introLadderForTier, priceOf } from "@/lib/payments/plans";
import { getAuthState } from "@/lib/authStore";
import "@/styles/referral-invite.css";

const BOTS = ["shodi-anchor", "shodi-challenger", "shodi-wildcard", "shodi-sunbeam", "shodi-quietflame", "landing-ceyo"];
const JOBS = ["Research", "Build an app", "Write and edit", "Browse the web", "Plan a project", "Automate routines"];

export default function InvitePage() {
  const { code: raw } = useParams();
  const code = cleanRefCode(raw);
  const [inviter, setInviter] = useState<string | null>(null);
  const ladder = introLadderForTier("plus");
  const regular = priceOf("plus", "monthly") ?? 20;
  const signedIn = Boolean(getAuthState().userId);
  useEffect(() => {
    if (!code) return;
    try { localStorage.setItem(REF_STORAGE_KEY, code); } catch { /* private mode */ }
    let live = true;
    fetch("/api/public/ref-visit", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code }) })
      .then((r) => r.json().catch(() => null))
      .then((j) => { if (live && typeof j?.inviterName === "string" && j.inviterName) setInviter(j.inviterName); })
      .catch(() => { /* generic invite still works */ });
    return () => { live = false; };
  }, [code]);
  const cta = signedIn ? "/settings/plans" : `/auth?mode=signup${code ? `&ref=${code}` : ""}&redirect=${encodeURIComponent("/settings/plans")}`;
  return (
    <main className="ref-invite">
      <div className="ref-bots" aria-hidden>
        {BOTS.map((id, i) => {
          const live = BOT_SHAPES.find((b) => b.id === id)?.live;
          if (!live) return null;
          return (
            <span key={id} className="ref-bot" style={{ animationDelay: `${i * 0.35}s` }}>
              <img src={live.body} alt="" />
              <img className="ref-eyes" src={live.eyes} alt="" style={{ top: live.eyeY }} />
            </span>
          );
        })}
      </div>
      <h1>{inviter ? `${inviter} invited you to Ceyo` : "You're invited to Ceyo"}</h1>
      <p className="ref-sub">Give each Bot a job. Your own team of bots finishes whole projects for you.</p>
      <Link className="ref-cta" to={cta}>Get your first month for ${ladder[0]}</Link>
      <p className="ref-terms">
        Your <Link to="/settings/plans">Plus plan</Link> starts at ${ladder[0]} for the first month, then ${ladder[1]}, then ${ladder[2]},
        and renews at ${regular}/month after that. <Link to="/subscription-terms">Cancel anytime</Link> before renewal. <Link to="/terms">Terms apply</Link>.
      </p>
      <h2>Give each Bot a job</h2>
      <div className="ref-jobs">{JOBS.map((j) => <span key={j}>{j}</span>)}</div>
    </main>
  );
}
