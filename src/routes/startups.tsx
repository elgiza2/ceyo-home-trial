import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { STARTUP } from "@/lib/ceyo/apiSite/catalog";
import { supabase } from "@/integrations/supabase/legacyClient";
import { siteCss, SiteAuth, SiteFooter, useSiteUser } from "@/components/sites/siteAuth";
export const Route=createFileRoute("/startups")({component:StartupsPage});
const tabs=["Overview","Program","Apply","Dashboard","FAQ","Sign in"] as const;
type Tab=(typeof tabs)[number];
export function StartupsPage(){
 const user=useSiteUser();const[tab,setTab]=useState<Tab>("Overview");const[apps,setApps]=useState<any[]>([]);const[msg,setMsg]=useState("");
 const load=async()=>{if(!user)return;const{data}=await supabase.from("ceyo_startup_applications").select("company,website,status,created_at").eq("user_id",user.id).order("created_at",{ascending:false});setApps(data??[])};
 useEffect(()=>{load()},[user?.id]);
 const apply=async(e:any)=>{e.preventDefault();if(!user){setTab("Sign in");return}const f=new FormData(e.target);const{error}=await supabase.from("ceyo_startup_applications").insert({user_id:user.id,company:f.get("company"),website:f.get("website"),email:user.email,building:f.get("building"),stage:f.get("stage"),status:"submitted"});if(error)setMsg(error.message);else{setMsg("Application submitted. Track it in your dashboard here.");load();setTab("Dashboard")}};
 return <div className="site"><style>{siteCss}</style>
 <header><div className="bar"><b>● Ceyo for Startups</b><nav>{tabs.map(t=><a key={t} href="#" onClick={e=>{e.preventDefault();setTab(t)}}>{t}</a>)}<a href="https://api.ceyo.si">API →</a></nav></div></header>
 <main>
 <p className="eyebrow">STARTUPS.CEYO.SI · FOUNDER PROGRAM</p>
 <h1>Build with Ceyo. We cover the first year.</h1>
 <p className="sub">A complete startup program on its own domain: register here, apply here, and track your application in your dashboard here. For early-stage teams building real products with text, voice, image and video models.</p>
 <div className="tabs">{tabs.map(t=><button key={t} className={tab===t?"on":""} onClick={()=>setTab(t)}>{t}</button>)}</div>
 {tab==="Overview"&&<><div className="grid"><div className="card"><div className="price">${STARTUP.credits.toLocaleString()}</div><p>in Ceyo API credits</p></div><div className="card"><div className="price">1 year</div><p>{STARTUP.subscription}</p></div><div className="card"><div className="price">1 key</div><p>Text, voice, image and video through one API.</p></div></div>
 <h2>How it works</h2><div className="grid">{[["1 · Register","Create your founder account on startups.ceyo.si with a one-time email code."],["2 · Apply","Tell us your company, website and what you are building."],["3 · Get matched","We review eligibility and credit tier, then onboard you."],["4 · Build","Use your credits on api.ceyo.si and your annual Ceyo subscription."]].map(([a,b])=><div className="card" key={a}><b>{a}</b><p>{b}</p></div>)}</div>
 <button className="cta" onClick={()=>setTab(user?"Apply":"Sign in")}>Apply for $150,000 in credits</button></>}
 {tab==="Program"&&<><h2>The program</h2><div className="grid">{[["API credits","$150,000 in Ceyo API usage credit for approved startups."],["Annual subscription","A year of Ceyo included for your team."],["Founder support","Direct help getting text, voice, image and video into your product."],["One platform","The same key works across every Ceyo model on api.ceyo.si."]].map(([a,b])=><div className="card" key={a}><b>{a}</b><p>{b}</p></div>)}</div><h2>Terms</h2><ul>{STARTUP.terms.map(t=><li key={t}>{t}</li>)}</ul></>}
 {tab==="Apply"&&<><h2>Apply</h2>{user?<form onSubmit={apply}>
 <input required name="company" placeholder="Company"/><input required name="website" placeholder="Company website"/>
 <select name="stage"><option>Pre-seed</option><option>Seed</option><option>Series A</option><option>Bootstrapped</option></select>
 <textarea required name="building" rows={6} placeholder="What are you building, who is it for, and where does Ceyo fit?"/>
 <label><input required type="checkbox" style={{width:"auto"}}/> I accept the program terms</label>
 <button className="cta">Submit application</button>{msg&&<p className="msg">{msg}</p>}</form>:<SiteAuth title="Register to apply"/>}</>}
 {tab==="Dashboard"&&<><h2>Your dashboard</h2>{user?<><p className="sub">{user.email}</p>{apps.length?apps.map((a,i)=><div className="row" key={i}><span><b>{a.company}</b> · {a.website}</span><span>{a.status} · {new Date(a.created_at).toLocaleDateString()}</span></div>):<p className="sub">No application yet.</p>}<button className="cta" onClick={()=>setTab("Apply")}>New application</button>{msg&&<p className="msg">{msg}</p>}</>:<SiteAuth title="Sign in to your dashboard"/>}</>}
 {tab==="FAQ"&&<><h2>FAQ</h2>{[["Who can apply?","Early-stage startups building a real product with Ceyo at the core."],["Is it cash?","No. Credits are Ceyo API usage credit, non-transferable, one grant per company."],["How long do credits last?","Unused credits expire 12 months after approval."],["Where do I use them?","On api.ceyo.si with your developer key, plus your annual Ceyo subscription."]].map(([a,b])=><div className="row" key={a}><b>{a}</b><span>{b}</span></div>)}</>}
 {tab==="Sign in"&&<SiteAuth title="Register or sign in"/>}
 </main><SiteFooter name="Ceyo for Startups"/></div>
}
