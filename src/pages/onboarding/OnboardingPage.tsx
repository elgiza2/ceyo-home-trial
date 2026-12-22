/** First-run setup: name & photo → @username & group privacy. */
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Camera, User, CaretLeft, Check, X, CircleNotch, At, Users } from "@phosphor-icons/react";
import { supabase } from "@/integrations/supabase/client";
import { forceDarkTheme } from "@/lib/theme";
import { Button } from "@/components/ui/button";
import { loadPaywallFont } from "@/lib/paywallFont";
import "@/styles/onboarding.css";
import { toAvatar } from "@/lib/profile/avatar";
import { peopleApi, normalizeUsername, USERNAME_RE } from "@/lib/people/peopleApi";
import { markOnboarded } from "@/lib/onboarded";
import { withTimeout } from "@/lib/chat/chatStability";

/** Every setup request is bounded: a hung RPC/profile write must surface
 *  the inline error and re-enable Get Started, never spin forever. */
const SETUP_TIMEOUT_MS = 30_000;

const TOTAL_STEPS = 2;
/** complete_onboarding's definition is live-only (not in this repo); the
 *  generated types require p_age: number (profiles.age itself is nullable,
 *  but the RPC arg is not), so the honest value is the age the user enters
 *  here — never a fabricated default, and never null/0 sent blind into an
 *  unknown RPC. 1–120 matches the profiles age sanity bound. */
const parseAge = (v: string): number | null => {
  if (!/^\d{1,3}$/.test(v.trim())) return null;
  const n = Number(v.trim());
  return n >= 1 && n <= 120 ? n : null;
};
const INVITES = [["everyone", "Everyone"], ["contacts", "Contacts"], ["nobody", "Nobody"]] as const;
type UserStatus = "idle" | "checking" | "available" | "taken" | "unknown";

export default function OnboardingPage() {
  const nav = useNavigate();
  const [uid, setUid] = useState<string | null>(null);
  const [step, setStep] = useState(0);
  const [dir, setDir] = useState(1);
  const [name, setName] = useState("");
  const [age, setAge] = useState("");
  // onboarding_completed already true but username missing (the username
  // write after the RPC failed on a previous run): only the handle is
  // missing, so finish() must not re-run complete_onboarding.
  const [alreadyCompleted, setAlreadyCompleted] = useState(false);
  const [avatar, setAvatar] = useState<string | null>(null);
  const [username, setUsername] = useState("");
  const [hadUsername, setHadUsername] = useState(false);
  const [uStatus, setUStatus] = useState<UserStatus>("idle");
  const [invites, setInvites] = useState<"everyone" | "contacts" | "nobody">("everyone");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [retry, setRetry] = useState(0);
  const file = useRef<HTMLInputElement>(null);

  const goStep = (n: number) => { setDir(n >= step ? 1 : -1); setStep(n); };
  useEffect(() => { loadPaywallFont(); return forceDarkTheme(); }, []);
  useEffect(() => {
    let alive = true;
    setLoading(true); setLoadError("");
    void (async () => {
      // A hung session/profile read must surface Retry, never a black hang.
      const withTimeout = <T,>(p: PromiseLike<T>, ms = 8_000): Promise<T> =>
        Promise.race([Promise.resolve(p), new Promise<never>((_, reject) => setTimeout(() => reject(new Error("timeout")), ms))]);
      try {
        const { data, error } = await withTimeout(supabase.auth.getUser());
        if (!alive) return;
        if (error) throw error;
        if (!data.user) return nav("/auth?mode=signup", { replace: true });
        const { data: p, error: profileError } = await withTimeout(supabase.from("profiles").select("display_name,avatar_url,onboarding_completed,username,age").eq("id", data.user.id).maybeSingle());
        if (profileError) throw new Error("Profile unavailable");
        // A missing profile row (no signup trigger fired) must not dead-end
        // setup on an error screen retry can never fix: run first-run setup
        // with blank fields and let complete_onboarding create/finish it.
        if (!alive) return;
        if (p?.onboarding_completed && p.username) return nav("/", { replace: true });
        setUid(data.user.id);
        if (p?.display_name) setName(p.display_name);
        if (p?.avatar_url) setAvatar(p.avatar_url);
        if (typeof p?.age === "number" && parseAge(String(p.age)) !== null) setAge(String(p.age));
        if (p?.username) { setUsername(p.username); setHadUsername(true); }
        if (p?.onboarding_completed && !p.username) {
          // Completed without a handle: go straight to picking one instead
          // of bouncing home (where the gate would send them back here).
          setAlreadyCompleted(true);
          setStep(1);
        }
      } catch { if (alive) setLoadError("Couldn't load your account. Try again."); }
      finally { if (alive) setLoading(false); }
    })();
    return () => { alive = false; };
  }, [nav, retry]);

  useEffect(() => {
    if (hadUsername) { setUStatus("available"); return; }
    if (!USERNAME_RE.test(username)) { setUStatus("idle"); return; }
    let alive = true;
    setUStatus("checking");
    const t = window.setTimeout(async () => {
      try {
        const rows = await withTimeout(peopleApi.search(username), 10_000, "Username check timed out");
        if (!alive) return;
        const taken = rows.some((r) => r.username?.toLowerCase() === username && r.id !== uid);
        setUStatus(taken ? "taken" : "available");
      } catch {
        // Not "idle" (which looks like nothing happened): tell the user the
        // check failed; they may still continue and finish() re-validates.
        if (alive) setUStatus("unknown");
      }
    }, 320);
    return () => { alive = false; window.clearTimeout(t); };
  }, [username, hadUsername, uid]);

  const finish = async () => {
    if (!uid || busy) return;
    const ageYears = parseAge(age);
    if (!alreadyCompleted && ageYears === null) { setErr("Enter your real age to continue."); goStep(0); return; }
    setBusy(true); setErr("");
    try {
      if (!alreadyCompleted) {
        // complete_onboarding creates the profile row when the signup trigger
        // missed it; username/invites updates before it silently hit 0 rows.
        // p_age is the age entered on step 1 (see parseAge note above).
        const { data, error } = await withTimeout(supabase.rpc("complete_onboarding", {
          p_name: name.trim(), p_avatar: avatar ?? "", p_age: ageYears as number, p_type: "other",
          p_bot_name: "Ceyo", p_description: "", p_instructions: "", p_look: {} as never,
        }), SETUP_TIMEOUT_MS, "Setup timed out");
        if (error || !data) throw new Error("Setup failed");
      }
      if (!hadUsername) { await withTimeout(peopleApi.setUsername(username), SETUP_TIMEOUT_MS, "Setup timed out"); setHadUsername(true); }
      const { data: invRows, error: invErr } = await withTimeout(supabase.from("profiles").update({ group_invites: invites } as never).eq("id", uid).select("id"), SETUP_TIMEOUT_MS, "Setup timed out");
      if (invErr || !invRows?.length) throw invErr ?? new Error("Profile update failed");
      const { data: saved, error: verifyErr } = await withTimeout(supabase.from("profiles").select("display_name,username,onboarding_completed").eq("id", uid).maybeSingle(), SETUP_TIMEOUT_MS, "Setup timed out");
      // The already-completed path never rewrites the name, so only the
      // handle + completed flag are verified there.
      if (verifyErr || !saved?.onboarding_completed || saved.username !== username || (!alreadyCompleted && saved.display_name !== name.trim())) throw new Error("Setup was not saved");
      markOnboarded(uid);
      nav("/", { replace: true });
    } catch (e) {
      const taken = e instanceof Error && /taken|exist|duplicate/i.test(e.message);
      const timedOut = e instanceof Error && /timed out|timeout/i.test(e.message);
      if (taken) setUStatus("taken");
      setErr(taken ? "That username is taken. Try another." : timedOut ? "Setup took too long. Check your connection and try again." : "Couldn't finish setup. Try again.");
    }
    finally { setBusy(false); }
  };

  if (loading || loadError) return <div className="ob"><main className="ob-main ob-recovery">
    <h1>Ceyo</h1>{loadError ? <p role="alert" className="ob-sub">{loadError}</p> : <div role="status" aria-label="Preparing setup" className="my-6 h-8 w-8 animate-pulse rounded-full bg-muted" />}
    {loadError && <Button variant="neutral" className="ob-btn" onClick={() => setRetry((v) => v + 1)}>Retry</Button>}
  </main></div>;

  const invIdx = Math.max(0, INVITES.findIndex(([v]) => v === invites));
  const canFinish = !busy && USERNAME_RE.test(username) && uStatus !== "taken" && uStatus !== "checking";

  return (
    <div className="ob" dir="ltr">
      <header className="ob-top">
        {step > 0 && !alreadyCompleted ? <Button variant="ghost" size="icon" className="ob-back" disabled={busy} onClick={() => goStep(step - 1)} aria-label="Back"><CaretLeft size={20} weight="bold" /></Button> : <span className="ob-spacer" />}
        <div className="ob-bars" aria-hidden="true">{Array.from({ length: TOTAL_STEPS }, (_, d) => <span key={d} className={d < step ? "done" : d === step ? "on" : ""}><i /></span>)}</div>
        <span className="ob-step-num">{step + 1}/{TOTAL_STEPS}</span>
      </header>
      <main className={`ob-main ${dir > 0 ? "in-next" : "in-prev"}`} key={step}>
        {step === 0 && (
          <>
            <div className="ob-head">
              <h1>What should we call you?</h1>
              <p className="ob-sub">Add your name and a photo so your bots recognize you.</p>
            </div>
            <div className="ob-body">
              <Button variant="ghost" type="button" className="ob-photo" disabled={busy} onClick={() => file.current?.click()} aria-label="Your photo">
                {avatar ? <img src={avatar} alt="" /> : <span className="ob-initial">{name.trim()[0]?.toUpperCase() || <User size={38} weight="duotone" />}</span>}
                <span className="ob-photo-badge"><Camera size={15} weight="bold" /></span>
              </Button>
              <input ref={file} type="file" accept="image/*" hidden onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) { try { setAvatar(await toAvatar(f)); setErr(""); } catch { setErr("Couldn't open this photo. Choose another image."); } } }} />
              {err && <p role="alert" className="ob-err">{err}</p>}
              <input className="ob-input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" maxLength={40} autoFocus disabled={busy} aria-describedby="ob-name-hint" />
              <p id="ob-name-hint" className="ob-hint">{name.trim().length < 2 ? "Enter at least 2 characters to continue" : ""}</p>
              <input className="ob-input" value={age} onChange={(e) => { setErr(""); setAge(e.target.value.replace(/\D/g, "").slice(0, 3)); }} placeholder="Your age" inputMode="numeric" autoComplete="off" disabled={busy} aria-label="Your age" aria-describedby="ob-age-hint" />
              <p id="ob-age-hint" className="ob-hint">{parseAge(age) === null ? "Enter your real age" : ""}</p>
            </div>
            <Button variant="neutral" className="ob-btn" disabled={name.trim().length < 2 || parseAge(age) === null} onClick={() => { setErr(""); goStep(1); }}>Continue</Button>
          </>
        )}
        {step === 1 && (
          <>
            <div className="ob-head">
              <h1>Pick your handle</h1>
              <p className="ob-sub">People use it to find you and invite you to groups.</p>
            </div>
            <div className="ob-body">
              {err && <p role="alert" className="ob-err">{err}</p>}
              <label className={`ob-user ${uStatus === "taken" ? "is-taken" : uStatus === "available" ? "is-ok" : ""}`}>
                <span className="ob-user-at"><At size={18} weight="bold" /></span>
                <input value={username} onChange={(e) => { setErr(""); setUsername(normalizeUsername(e.target.value)); }} placeholder="username" autoCapitalize="none" autoCorrect="off" maxLength={20} disabled={hadUsername || busy} aria-label="Username" autoFocus />
                {uStatus === "checking" && <span className="ob-user-spin"><CircleNotch size={18} weight="bold" /></span>}
                {uStatus === "available" && <span className="ob-user-ok"><Check size={15} weight="bold" /></span>}
                {uStatus === "taken" && <span className="ob-user-no"><X size={15} weight="bold" /></span>}
              </label>
              <p className={`ob-hint ${uStatus === "taken" ? "is-taken" : uStatus === "available" ? "is-ok" : ""}`}>
                {hadUsername ? "Your username is set" : uStatus === "checking" ? "Checking availability…" : uStatus === "taken" ? `@${username} is already taken` : uStatus === "available" ? `@${username} is available` : uStatus === "unknown" ? "Couldn't check availability — you can still continue" : "3–20 lowercase letters, numbers or _"}
              </p>
              <div className="ob-card">
                <p className="ob-label"><Users size={15} weight="duotone" /> Who can add you to groups?</p>
                <div className="ob-seg" role="radiogroup" aria-label="Who can add you to groups">
                  <span className="ob-seg-thumb" style={{ transform: `translateX(${invIdx * 100}%)` }} aria-hidden="true" />
                  {INVITES.map(([v, t]) => <button type="button" key={v} role="radio" aria-checked={invites === v} disabled={busy} className={invites === v ? "on" : ""} onClick={() => setInvites(v)}>{t}</button>)}
                </div>
              </div>
            </div>
            <Button variant="neutral" className="ob-btn" disabled={!canFinish} aria-busy={busy || undefined} onClick={() => void finish()}>{busy ? <><CircleNotch size={18} weight="bold" className="animate-spin" aria-hidden="true" /> Starting…</> : "Get Started"}</Button>
          </>
        )}
      </main>
    </div>
  );
}
