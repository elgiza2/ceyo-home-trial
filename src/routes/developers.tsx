import { createFileRoute } from "@tanstack/react-router";
import { MODELS, PLANS, STARTUP } from "@/lib/ceyo/apiSite/catalog";
// Host-gated in __root/host routing: full page only on api.ceyo.si; elsewhere link to it.
export const Route=createFileRoute("/developers")({component:DevelopersPage});
export function DevelopersPage(){return <main style={{fontFamily:"Inter,system-ui",background:"#fff",color:"#111",minHeight:"100vh",padding:"72px 24px"}}>
 <div style={{maxWidth:960,margin:"0 auto"}}>
  <p style={{letterSpacing:3,fontSize:12}}>CEYO API · api.ceyo.si</p>
  <h1 style={{fontSize:64,lineHeight:1,margin:"16px 0"}}>One API.<br/>Text, voice, image, video.</h1>
  <p style={{fontSize:20,color:"#555",maxWidth:640}}>Free to start, no card. OpenAI-compatible endpoints, one key for every model.</p>
  <pre style={{background:"#111",color:"#fff",padding:24,borderRadius:20,overflow:"auto"}}>{`curl https://api.ceyo.si/v1/chat/completions \\
  -H "Authorization: Bearer ceyo_live_..." \\
  -d '{"model":"ceyo-text","messages":[{"role":"user","content":"Hello"}]}'`}</pre>
  <h2>Models</h2>{MODELS.map(m=><div key={m.id} style={{padding:"18px 0",borderTop:"1px solid #eee"}}><b>{m.name}</b> <code>{m.id}</code><div style={{color:"#666"}}>{m.desc}</div></div>)}
  <h2>Endpoints</h2><pre style={{background:"#fafafa",padding:20,borderRadius:16}}>{`POST /v1/chat/completions
POST /v1/audio/speech · /v1/audio/transcriptions
POST /v1/images/generations
POST /v1/videos/generations → GET /v1/jobs/:id
GET  /v1/models`}</pre>
  <h2>Pricing</h2><div style={{display:"flex",gap:16,flexWrap:"wrap"}}>{PLANS.map(p=><div key={p.id} style={{border:"1px solid #eee",borderRadius:20,padding:24,minWidth:200}}><b>{p.name}</b><div style={{fontSize:40}}>${p.price}<small>/mo</small></div></div>)}</div>
  <h2>For startups</h2><p style={{fontSize:28}}><b>${STARTUP.credits.toLocaleString()} in API credits</b> + {STARTUP.subscription}.</p>
  <form method="post" action="/api/startup-apply" style={{display:"grid",gap:12,maxWidth:520}}>
   <input required name="company" placeholder="Company"/><input required name="website" placeholder="Website"/>
   <input required type="email" name="email" placeholder="Work email"/><textarea required name="building" placeholder="What are you building?"/>
   <label><input required type="checkbox"/> I accept the terms</label><button>Apply</button></form>
  <ul>{STARTUP.terms.map(t=><li key={t}>{t}</li>)}</ul>
  <p><a href="https://ceyo.si/settings/api-keys">Create your API key →</a></p>
 </div></main>}
