import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { MODELS, PLANS, hashKey, newApiKey } from "@/lib/ceyo/apiSite/catalog";
import { supabase } from "@/integrations/supabase/legacyClient";
import { siteCss, SiteAuth, SiteFooter, useSiteUser } from "@/components/sites/siteAuth";
import TornSky from "@/pages/company/TornSky";
import "@/styles/company-presence.css";
export const Route=createFileRoute("/developers")({component:DevelopersPage});
const tabs=["Overview","Console","Docs","Pricing","API keys","Usage","Billing","Sign in"] as const;
type Tab=(typeof tabs)[number];
const endpoints=[["POST","/v1/chat/completions","Text and reasoning"],["POST","/v1/audio/speech","Text to speech"],["POST","/v1/audio/transcriptions","Speech to text"],["POST","/v1/images/generations","Images"],["POST","/v1/videos/generations","Video jobs"],["GET","/v1/jobs/:id","Job status"],["GET","/v1/models","List models"]];

const apiCss=`
.site.api{background:#bdbdbd;padding:6px}
.site.api>*{max-width:1480px;margin-left:auto;margin-right:auto;background:#fdfcf9}
.site.api header{background:transparent;border:0;position:absolute;left:6px;right:6px;top:6px}
.site.api .bar{max-width:none;padding:16px 14px}
.site.api .brandbox{background:#fff;padding:0 18px;height:52px;display:flex;align-items:center;gap:10px;font-size:22px;font-weight:500;letter-spacing:-.03em;min-width:min(344px,56vw)}
.site.api nav a{color:#fff;text-shadow:0 1px 10px rgba(10,40,90,.6);font-weight:500}
.site.api .apihero{position:relative;padding:0}
.site.api .cp-sky{height:clamp(440px,46.6vw,calc(100svh - 12px))}
.site.api main{max-width:1240px}
.site.api h1{font-family:Georgia,serif}
.site.api .strip{display:flex;overflow:hidden;border-top:1px solid #e6e7ea;border-bottom:1px solid #e6e7ea;margin:44px -28px}
.site.api .strip div{flex:0 0 224px;height:67px;display:grid;place-items:center;border-right:1px solid #e6e7ea;color:#7b7f8a;font-weight:600;letter-spacing:.04em}
.site.api .night{position:relative;overflow:hidden;margin:70px -28px 0;padding:clamp(36px,6vw,72px);color:#fff;background:linear-gradient(100deg,#7db8ef 0 58%,#0b1e3f 58.4% 100%)}
.site.api .night:before{content:"";position:absolute;inset:0;background-image:radial-gradient(2px 2px at 70% 30%,#fff,transparent),radial-gradient(1.5px 1.5px at 82% 55%,#fff,transparent),radial-gradient(2px 2px at 92% 22%,#fff,transparent),radial-gradient(1.5px 1.5px at 76% 78%,#fff,transparent)}
.site.api .night h2{position:relative;color:#fff;font-size:clamp(36px,4.4vw,64px);line-height:.98;margin:0 0 16px}
.site.api .night p{position:relative;max-width:520px}
.site.api .tabs button{border-radius:0}.site.api .cta{border-radius:0;background:#2b8bf2}.site.api .card{border-radius:0}
@media(max-width:860px){.site.api nav a:not(:last-child){display:none}.site.api .strip div{flex-basis:170px}}
`;
export function DevelopersPage(){
 const user=useSiteUser();const[tab,setTab]=useState<Tab>("Overview");const[keys,setKeys]=useState<any[]>([]);const[usage,setUsage]=useState<any[]>([]);const[fresh,setFresh]=useState("");const[msg,setMsg]=useState("");
 const load=async()=>{if(!user)return;const k=await supabase.from("ceyo_api_keys").select("id,name,plan,revoked_at,last_used_at,created_at").eq("user_id",user.id).order("created_at",{ascending:false});setKeys(k.data??[]);const u=await supabase.from("ceyo_api_usage").select("kind,model,ok,created_at").eq("user_id",user.id).order("created_at",{ascending:false}).limit(50);setUsage(u.data??[])};
 useEffect(()=>{load()},[user?.id]);
 const createKey=async()=>{if(!user){setTab("Sign in");return}const raw=newApiKey();const{error}=await supabase.from("ceyo_api_keys").insert({user_id:user.id,key_hash:await hashKey(raw),name:"Console key"});if(error)setMsg(error.message);else{setFresh(raw);load()}};
 return <div className="site api"><style>{siteCss+apiCss}</style><section className="apihero"><TornSky/></section>
 <header><div className="bar"><span className="brandbox"><img src="/brand/ceyo-bot-480.webp" alt="" width={30} height={30}/>Ceyo API</span><nav>{tabs.map(t=><a key={t} href="#" onClick={e=>{e.preventDefault();setTab(t)}}>{t}</a>)}<a href="https://startups.ceyo.si">For startups</a></nav></div></header>
 <main>
 <p className="eyebrow">API.CEYO.SI · DEVELOPER PLATFORM</p>
 <h1>One API for text, voice, image and video.</h1>
 <p className="sub">A complete developer platform on its own domain: register here, create keys here, read the docs, watch usage and manage billing — without leaving api.ceyo.si. Free to start, no card.</p>
 <div className="strip">{["ceyo-text","ceyo-voice","ceyo-image","ceyo-video","OpenAI-compatible","One key","Usage console","Startup credits"].map(x=><div key={x}>{x}</div>)}</div><div className="tabs">{tabs.map(t=><button key={t} className={tab===t?"on":""} onClick={()=>setTab(t)}>{t}</button>)}</div>
 {tab==="Overview"&&<><pre>{`curl https://api.ceyo.si/v1/chat/completions \\
  -H "Authorization: Bearer ceyo_live_..." \\
  -H "Content-Type: application/json" \\
  -d '{"model":"ceyo-text","messages":[{"role":"user","content":"Hello"}]}'`}</pre>
 <div className="grid">{MODELS.map(m=><div className="card" key={m.id}><b>{m.name}</b><p><code>{m.id}</code></p><p>{m.desc}</p></div>)}</div>
 <h2>Built for real products</h2><div className="grid">{[["OpenAI-compatible","Drop-in chat completions shape your SDKs already know."],["One key, every modality","Text, speech, transcription, images and video jobs."],["Usage you can see","Every request logged by model and endpoint in your console."],["Startup credits","Early teams can apply for $150,000 in credits plus a year of Ceyo."]].map(([a,b])=><div className="card" key={a}><b>{a}</b><p>{b}</p></div>)}</div></>}
 {tab==="Console"&&<><h2>Console</h2>{user?<><p className="sub">Welcome, {user.email}. Your keys, usage and billing live in the tabs above.</p><div className="grid"><div className="card"><b>{keys.filter(k=>!k.revoked_at).length}</b><p>Active API keys</p></div><div className="card"><b>{usage.length}</b><p>Recent requests shown</p></div><div className="card"><b>Free to start</b><p>No card required</p></div></div></>:<SiteAuth title="Create your developer account"/>}</>}
 {tab==="Docs"&&<><h2>Documentation</h2><p className="sub">Base URL <code>https://api.ceyo.si</code>. Authenticate every request with <code>Authorization: Bearer ceyo_live_…</code></p>{endpoints.map(([a,b,c])=><div className="row" key={b}><code>{a} {b}</code><span>{c}</span></div>)}
 <h2>Quickstart</h2><pre>{`const res = await fetch("https://api.ceyo.si/v1/chat/completions", {
  method: "POST",
  headers: { Authorization: "Bearer " + process.env.CEYO_API_KEY, "Content-Type": "application/json" },
  body: JSON.stringify({ model: "ceyo-text", messages: [{ role: "user", content: "Summarize this launch plan" }] })
});`}</pre>
 <h2>Errors</h2><p className="sub">401 invalid key · 404 unknown endpoint · 502 provider error. Keys are shown once; only their hash is stored.</p></>}
 {tab==="Pricing"&&<><h2>Pricing</h2><div className="grid">{PLANS.map(p=><div className="card" key={p.id}><b>{p.name}</b><div className="price">${p.price}<small>/mo</small></div><p>Free to start, no card. Text, voice, image and video through one key.</p><button className="cta" onClick={()=>setTab(user?"Billing":"Sign in")}>Start with {p.name}</button></div>)}</div><p className="sub">Startups can apply for $150,000 in API credits at <a href="https://startups.ceyo.si">startups.ceyo.si</a>.</p></>}
 {tab==="API keys"&&<><h2>API keys</h2>{user?<><p className="sub">Keys start with <code>ceyo_live_</code>, are shown once, and only their hash is stored.</p><button className="cta" onClick={createKey}>Create API key</button>{fresh&&<pre>{fresh}{"\nCopy it now — it will not be shown again."}</pre>}{msg&&<p className="msg">{msg}</p>}{keys.map(k=><div className="row" key={k.id}><span><b>{k.name||"Key"}</b> · {k.plan} · {new Date(k.created_at).toLocaleDateString()}</span>{k.revoked_at?<span>Revoked</span>:<button className="cta ghost" onClick={async()=>{await supabase.from("ceyo_api_keys").update({revoked_at:new Date().toISOString()}).eq("id",k.id);load()}}>Revoke</button>}</div>)}</>:<SiteAuth title="Sign in to manage keys"/>}</>}
 {tab==="Usage"&&<><h2>Usage</h2>{user?(usage.length?usage.map((u,i)=><div className="row" key={i}><span>{u.kind} · {u.model}</span><span>{u.ok?"OK":"Failed"} · {new Date(u.created_at).toLocaleString()}</span></div>):<p className="sub">No requests yet. Create a key and make your first call.</p>):<SiteAuth title="Sign in to see usage"/>}</>}
 {tab==="Billing"&&<><h2>Billing</h2>{user?<><p className="sub">Free to start, no card. Paid plans are Plus $20, Pro $60 and Ultra $120 per month. Choose a plan here; activation is confirmed on this account before any charge.</p><div className="grid">{PLANS.map(p=><div className="card" key={p.id}><b>{p.name}</b><div className="price">${p.price}<small>/mo</small></div><button className="cta" onClick={()=>setMsg(`${p.name} selected for ${user.email}. We will confirm activation here — no charge was made.`)}>Choose {p.name}</button></div>)}</div>{msg&&<p className="msg">{msg}</p>}</>:<SiteAuth title="Sign in for billing"/>}</>}
 {tab==="Sign in"&&<SiteAuth title="Register or sign in"/>}
 <section className="night"><h2>Build past<br/>the sky.</h2><p>Text, voice, image and video through one Ceyo key. Free to start, no card.</p><button className="cta" onClick={()=>setTab(user?"API keys":"Sign in")}>Get your key</button></section></main><SiteFooter name="Ceyo API"/></div>
}
