import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { STARTUP } from "@/lib/ceyo/apiSite/catalog";
import { supabase } from "@/integrations/supabase/legacyClient";
import { siteCss, SiteAuth, SiteFooter, useSiteUser } from "@/components/sites/siteAuth";
export const Route = createFileRoute("/startups")({ component: StartupsPage });
const tabs = ["Overview", "Program", "Apply", "Dashboard", "FAQ", "Sign in"] as const;
type Tab = (typeof tabs)[number];

/* Original procedural grass: blades drawn on canvas, leaning with the
   cursor like a gust crossing a hill. No external assets. */
function Grass({ className = "" }: { className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current; if (!cv) return;
    const ctx = cv.getContext("2d"); if (!ctx) return;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0, mx = 0.5, lean = 0, t = 0;
    const blades = Array.from({ length: 900 }, (_, i) => ({
      x: (i * 0.6180339887) % 1, h: 0.35 + ((i * 37) % 100) / 100 * 0.65,
      w: 1 + (i % 3), ph: (i % 17) / 17 * Math.PI * 2, pink: i % 23 === 0,
    }));
    const resize = () => { const r = cv.getBoundingClientRect(); cv.width = Math.min(1600, r.width * devicePixelRatio); cv.height = r.height * devicePixelRatio; };
    resize(); addEventListener("resize", resize);
    const move = (e: PointerEvent) => { mx = e.clientX / innerWidth; };
    addEventListener("pointermove", move);
    const draw = () => {
      t += 0.016; lean += ((mx - 0.5) * 2 - lean) * 0.04;
      const W = cv.width, H = cv.height; ctx.clearRect(0, 0, W, H);
      // rolling hill silhouette
      ctx.beginPath(); ctx.moveTo(0, H);
      for (let x = 0; x <= W; x += W / 40) ctx.lineTo(x, H * (0.42 + 0.16 * Math.sin(x / W * 5.1 + 1.2) + 0.07 * Math.sin(x / W * 11)));
      ctx.lineTo(W, H); ctx.closePath();
      const g = ctx.createLinearGradient(0, H * 0.3, 0, H);
      g.addColorStop(0, "#57b84a"); g.addColorStop(1, "#1e7a2e");
      ctx.fillStyle = g; ctx.fill();
      for (const b of blades) {
        const bx = b.x * W, base = H * (0.46 + 0.16 * Math.sin(b.x * 5.1 + 1.2) + 0.07 * Math.sin(b.x * 11)) + H * 0.18 * ((b.ph * 7) % 1);
        const bh = H * 0.34 * b.h;
        const sway = reduced ? 0 : Math.sin(t * 1.6 + b.ph) * 4 * devicePixelRatio;
        const tip = bx + lean * bh * 0.55 + sway;
        ctx.strokeStyle = b.pink ? "#f2a7c3" : (b.h > 0.75 ? "#6fce5c" : "#2f9e44");
        ctx.lineWidth = b.w * devicePixelRatio; ctx.lineCap = "round";
        ctx.beginPath(); ctx.moveTo(bx, base);
        ctx.quadraticCurveTo(bx + lean * bh * 0.2, base - bh * 0.6, tip, base - bh); ctx.stroke();
        if (b.pink) { ctx.fillStyle = "#ffd3e4"; ctx.beginPath(); ctx.arc(tip, base - bh, 2.4 * devicePixelRatio, 0, 7); ctx.fill(); }
      }
      if (!reduced) raf = requestAnimationFrame(draw);
    };
    draw();
    return () => { cancelAnimationFrame(raf); removeEventListener("resize", resize); removeEventListener("pointermove", move); };
  }, []);
  return <canvas ref={ref} className={className} aria-hidden="true" />;
}

const grassCss = `
.grassSite{background:#fff;color:#0b0b0f;font-family:Inter,system-ui,sans-serif}
.grassSite header{background:#1b48e8;border:0;color:#fff}
.grassSite header .bar{max-width:1320px}
.grassSite header a{color:#dbe6ff}
.grassSite main{max-width:none;padding:0}
.gHero{position:relative;overflow:hidden;background:linear-gradient(180deg,#1b48e8,#2a5bf0);color:#fff;text-align:center;padding:64px 20px 0}
.gHero .eyebrow{color:#bcd2ff}
.gHero h1{font-family:Newsreader,Georgia,serif;font-weight:300;letter-spacing:-.04em;font-size:clamp(42px,6vw,84px);line-height:.98;max-width:900px;margin:14px auto}
.gHero .sub{color:#e3ebff;max-width:640px;margin:0 auto}
.gBadge{display:inline-flex;gap:8px;align-items:center;border:1px solid #ffffff55;border-radius:999px;padding:7px 16px;font-size:12px;letter-spacing:.12em}
.gCtas{display:flex;gap:18px;justify-content:center;align-items:center;margin:28px 0 8px;flex-wrap:wrap}
.gCtas .cta{background:#0b0b0f;color:#fff;border-radius:0;padding:14px 26px}
.gDash{position:relative;z-index:1;max-width:980px;margin:36px auto -70px;background:#fff;color:#0b0b0f;text-align:left;box-shadow:0 40px 90px #0a2a8a66;transition:transform .35s cubic-bezier(.2,.7,.2,1)}
.gDash:hover{transform:perspective(1200px) rotateX(1.2deg) translateY(-4px)}
.gDashTop{display:flex;justify-content:space-between;align-items:center;padding:14px 18px;border-bottom:1px solid #e6e7ea;font-size:14px}
.gDashBody{display:grid;grid-template-columns:170px 1fr;min-height:250px}
.gSide{background:#f7f7f5;border-right:1px solid #e6e7ea;padding:16px;font-size:14px;display:grid;gap:12px;align-content:start}
.gSide b{background:#ececea;padding:6px 10px}
.gCanvas{background:#efeff1;background-image:radial-gradient(#cfd2da 1.2px,transparent 1.2px);background-size:22px 22px;padding:26px;display:flex;gap:18px;align-items:center;flex-wrap:wrap}
.gStep{background:#fff;border:1px solid #e0e2e8;padding:14px 16px;min-width:170px;box-shadow:0 10px 24px #0001;cursor:grab}
.gStep small{display:block;color:#7b7f8a;margin-bottom:6px}
.gStep.credits{background:#12319e;color:#fff}.gStep.credits small{color:#bcd2ff}
.gGrass{position:relative;z-index:2;display:block;width:100%;height:230px;margin-top:-40px;pointer-events:none}
.gLogos{position:relative;z-index:3;display:flex;gap:54px;justify-content:center;flex-wrap:wrap;padding:0 20px 34px;margin-top:-64px;font-weight:600;font-size:20px;color:#fff}
.gBody{max-width:1180px;margin:0 auto;padding:64px 20px 80px}
.grassSite .tabs{justify-content:center}
.grassSite .tabs button{border-radius:0}
.grassSite .tabs button.on{background:#1b48e8;color:#fff}
.gCases{display:grid;grid-template-columns:1fr 1.6fr;gap:20px;margin-top:28px}
.gCase{position:relative;overflow:hidden;background:#12319e;color:#fff;padding:30px;min-height:320px}
.gCase.wide{grid-column:1/-1}
.gCase h3{font-family:Newsreader,Georgia,serif;font-weight:300;font-size:34px;margin:0 0 10px}
.gCase p{color:#cfdcff;max-width:520px;position:relative;z-index:2}
.gCase .gGrass{height:150px;margin:10px -30px -30px;width:calc(100% + 60px)}
.gCase:hover .gGrass{transform:translateX(-8px)}
.gCase .gGrass{transition:transform .5s cubic-bezier(.2,.7,.2,1)}
@media(max-width:820px){.gCases{grid-template-columns:1fr}.gDashBody{grid-template-columns:1fr}.gSide{display:none}.gGrass{height:170px}}
`;

export function StartupsPage() {
  const user = useSiteUser(); const [tab, setTab] = useState<Tab>("Overview"); const [apps, setApps] = useState<any[]>([]); const [msg, setMsg] = useState("");
  const load = async () => { if (!user) return; const { data } = await supabase.from("ceyo_startup_applications").select("company,website,status,created_at").eq("user_id", user.id).order("created_at", { ascending: false }); setApps(data ?? []); };
  useEffect(() => { load(); }, [user?.id]);
  const apply = async (e: any) => { e.preventDefault(); if (!user) { setTab("Sign in"); return; } const f = new FormData(e.target); const { error } = await supabase.from("ceyo_startup_applications").insert({ user_id: user.id, company: f.get("company"), website: f.get("website"), email: user.email, building: f.get("building"), stage: f.get("stage"), status: "submitted" }); if (error) setMsg(error.message); else { setMsg("Application submitted. Track it in your dashboard here."); load(); setTab("Dashboard"); } };
  const go = (t: Tab) => { setTab(t); document.getElementById("gBody")?.scrollIntoView({ behavior: "smooth" }); };
  return <div className="site grassSite"><style>{siteCss + grassCss}</style>
    <header><div className="bar"><b>● Ceyo for Startups</b><nav>{tabs.map(t => <a key={t} href="#" onClick={e => { e.preventDefault(); go(t); }}>{t}</a>)}<a href="https://api.ceyo.si">API →</a></nav></div></header>
    <main>
      <section className="gHero">
        <span className="gBadge">● $150,000 IN API CREDITS</span>
        <h1>Build with Ceyo.<br />We cover the first year.</h1>
        <p className="sub">A founder program on its own domain: register here, apply here, track everything here. For early-stage teams building real products with text, voice, image and video models.</p>
        <div className="gCtas"><button className="cta" onClick={() => go(user ? "Apply" : "Sign in")}>Apply for $150,000 in credits</button><a href="#" onClick={e => { e.preventDefault(); go("Program"); }} style={{ color: "#fff" }}>▷ See the program</a></div>
        <div className="gDash">
          <div className="gDashTop"><span>Startups / <b>Your application</b></span><span style={{ color: "#1e7a2e" }}>⟳ Saved just now</span></div>
          <div className="gDashBody">
            <div className="gSide"><span>Home</span><b>Application</b><span>Credits</span><span>Subscription</span><span>Support</span></div>
            <div className="gCanvas">
              <div className="gStep"><small>STEP 1</small><b>Register</b><div>Founder account, email code</div></div>
              <div className="gStep"><small>STEP 2</small><b>Apply</b><div>Company + what you're building</div></div>
              <div className="gStep credits"><small>APPROVED</small><b>${STARTUP.credits.toLocaleString()} credits</b><div>+ 1 year of Ceyo included</div></div>
            </div>
          </div>
        </div>
        <Grass className="gGrass" />
        <div className="gLogos"><span>Text</span><span>Voice</span><span>Image</span><span>Video</span><span>One key</span></div>
      </section>
      <section className="gBody" id="gBody">
        <div className="tabs">{tabs.map(t => <button key={t} className={tab === t ? "on" : ""} onClick={() => setTab(t)}>{t}</button>)}</div>
        {tab === "Overview" && <>
          <div className="gCases">
            <div className="gCase"><h3>API credits</h3><p>${STARTUP.credits.toLocaleString()} in Ceyo API usage credit for approved startups — text, voice, image and video through one key.</p><Grass className="gGrass" /></div>
            <div className="gCase"><h3>A year of Ceyo, included</h3><p>{STARTUP.subscription}. Your whole team gets Ceyo bots that finish whole projects while you ship your product. Founder support included — direct help getting models into your product.</p><Grass className="gGrass" /></div>
            <div className="gCase wide"><h3>How it works</h3><p>1 · Register with a one-time email code. 2 · Apply with your company and what you're building. 3 · We review eligibility and credit tier. 4 · Build on api.ceyo.si with your credits and annual subscription.</p><Grass className="gGrass" /></div>
          </div>
          <p style={{ textAlign: "center", marginTop: 34 }}><button className="cta" onClick={() => go(user ? "Apply" : "Sign in")}>Apply for $150,000 in credits</button></p></>}
        {tab === "Program" && <><h2>The program</h2><div className="grid">{[["API credits", "$150,000 in Ceyo API usage credit for approved startups."], ["Annual subscription", "A year of Ceyo included for your team."], ["Founder support", "Direct help getting text, voice, image and video into your product."], ["One platform", "The same key works across every Ceyo model on api.ceyo.si."]].map(([a, b]) => <div className="card" key={a}><b>{a}</b><p>{b}</p></div>)}</div><h2>Terms</h2><ul>{STARTUP.terms.map(t => <li key={t}>{t}</li>)}</ul></>}
        {tab === "Apply" && <><h2>Apply</h2>{user ? <form onSubmit={apply}>
          <input required name="company" placeholder="Company" /><input required name="website" placeholder="Company website" />
          <select name="stage"><option>Pre-seed</option><option>Seed</option><option>Series A</option><option>Bootstrapped</option></select>
          <textarea required name="building" rows={6} placeholder="What are you building, who is it for, and where does Ceyo fit?" />
          <label><input required type="checkbox" style={{ width: "auto" }} /> I accept the program terms</label>
          <button className="cta">Submit application</button>{msg && <p className="msg">{msg}</p>}</form> : <SiteAuth title="Register to apply" />}</>}
        {tab === "Dashboard" && <><h2>Your dashboard</h2>{user ? <><p className="sub">{user.email}</p>{apps.length ? apps.map((a, i) => <div className="row" key={i}><span><b>{a.company}</b> · {a.website}</span><span>{a.status} · {new Date(a.created_at).toLocaleDateString()}</span></div>) : <p className="sub">No application yet.</p>}<button className="cta" onClick={() => setTab("Apply")}>New application</button>{msg && <p className="msg">{msg}</p>}</> : <SiteAuth title="Sign in to your dashboard" />}</>}
        {tab === "FAQ" && <><h2>FAQ</h2>{[["Who can apply?", "Early-stage startups building a real product with Ceyo at the core."], ["Is it cash?", "No. Credits are Ceyo API usage credit, non-transferable, one grant per company."], ["How long do credits last?", "Unused credits expire 12 months after approval."], ["Where do I use them?", "On api.ceyo.si with your developer key, plus your annual Ceyo subscription."]].map(([a, b]) => <div className="row" key={a}><b>{a}</b><span>{b}</span></div>)}</>}
        {tab === "Sign in" && <SiteAuth title="Register or sign in" />}
      </section>
    </main><SiteFooter name="Ceyo for Startups" /></div>;
}
