import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { MODELS, PLANS } from "@/lib/ceyo/apiSite/catalog";
export const Route=createFileRoute("/developers")({component:DevelopersPage});
const tabs=["Overview","Docs","Pricing","API keys","Usage"] as const;
const css=`.api{font-family:Inter,system-ui;background:#faf9f7;color:#171512;min-height:100vh}.api header{max-width:1180px;margin:auto;padding:24px 28px;display:flex;justify-content:space-between;align-items:center}.api main{max-width:1180px;margin:auto;padding:36px 28px 90px}.api h1{font-family:Georgia,serif;font-weight:500;font-size:clamp(42px,6vw,76px);line-height:1.03;letter-spacing:-.03em;margin:18px 0}.api .sub{font-size:19px;color:#625c53;max-width:680px;line-height:1.6}.api .tabs{display:flex;gap:8px;flex-wrap:wrap;margin:34px 0}.api .tabs button{border:1px solid #e2dcd2;background:#fff;padding:10px 18px;border-radius:999px;font:inherit;cursor:pointer}.api .tabs button.on{background:#171512;color:#fff}.api pre{background:#171512;color:#f7f2ea;padding:24px;border-radius:20px;overflow:auto;line-height:1.6}.api .grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:16px}.api .card{background:#fff;border:1px solid #e8e2d9;border-radius:22px;padding:26px}.api .price{font-size:44px}.api a{color:inherit}.api .row{display:flex;justify-content:space-between;padding:18px 0;border-top:1px solid #e8e2d9}.api .cta{display:inline-block;background:#e4573d;color:#fff;padding:14px 24px;border-radius:999px;text-decoration:none}`;
export function DevelopersPage(){const [tab,setTab]=useState<(typeof tabs)[number]>("Overview");return <div className="api"><style>{css}</style>
<header><b>● Ceyo API</b><nav><a href="https://startups.ceyo.si">For startups</a></nav></header><main>
<p>API.CEYO.SI · DEVELOPER CONSOLE</p><h1>One API for text,<br/>voice, image and video.</h1>
<p className="sub">Free to start, no card. OpenAI-compatible endpoints and one key for every Ceyo model.</p>
<div className="tabs">{tabs.map(t=><button key={t} className={tab===t?"on":""} onClick={()=>setTab(t)}>{t}</button>)}</div>
{tab==="Overview"&&<><pre>{`curl https://api.ceyo.si/v1/chat/completions \\
  -H "Authorization: Bearer ceyo_live_..." \\
  -H "Content-Type: application/json" \\
  -d '{"model":"ceyo-text","messages":[{"role":"user","content":"Hello"}]}'`}</pre>
<div className="grid">{MODELS.map(m=><div className="card" key={m.id}><b>{m.name}</b><p><code>{m.id}</code></p><p>{m.desc}</p></div>)}</div></>}
{tab==="Docs"&&<><h2>Endpoints</h2>{[["POST","/v1/chat/completions","Text and reasoning"],["POST","/v1/audio/speech","Text to speech"],["POST","/v1/audio/transcriptions","Speech to text"],["POST","/v1/images/generations","Images"],["POST","/v1/videos/generations","Video jobs"],["GET","/v1/models","List models"]].map(([a,b,c])=><div className="row" key={b}><code>{a} {b}</code><span>{c}</span></div>)}<p>Authenticate every request with <code>Authorization: Bearer ceyo_live_…</code></p></>}
{tab==="Pricing"&&<><div className="grid">{PLANS.map(p=><div className="card" key={p.id}><b>{p.name}</b><div className="price">${p.price}<small>/mo</small></div><p>Free to start, no card.</p></div>)}</div><p>Startups can apply for $150,000 in API credits at <a href="https://startups.ceyo.si">startups.ceyo.si</a>.</p></>}
{tab==="API keys"&&<><h2>API keys</h2><p>Keys start with <code>ceyo_live_</code>, are shown once, and only their hash is stored.</p><a className="cta" href="https://web.ceyo.si/settings/api-keys">Create or manage keys →</a></>}
{tab==="Usage"&&<><h2>Usage</h2><p>Every request is logged by model and endpoint in your console usage view.</p><a className="cta" href="https://web.ceyo.si/settings/api-keys">Open usage →</a></>}
</main></div>}
