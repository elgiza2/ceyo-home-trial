import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { hashKey, MODELS } from "./catalog";
const db=()=>supabaseAdmin as any;
export class ApiSiteError extends Error { constructor(message:string, readonly status=400){ super(message); } }
// Per-user admission limit (not per key: minting more keys must not multiply
// quota). 60/min text+media combined is far above console/SDK normal use.
// Durable limiter first (check_api_rate_limit_for, service-role only — see
// docs/sql/20261222-review-loop-hardening.sql §9): in-memory buckets reset
// per instance, so parallel instances multiplied the limit. Until that SQL
// is applied the RPC is missing and we fall back to the in-memory bucket
// (warned, never silent); any other limiter error fails closed, like the
// usage charge below.
const buckets=new Map<string,{count:number;resetAt:number}>();
export function assertApiRate(userId:string){
 const now=Date.now(); const b=buckets.get(userId);
 if(!b||b.resetAt<=now){ buckets.set(userId,{count:1,resetAt:now+60_000});
  if(buckets.size>5000) for(const [k,v] of buckets) if(v.resetAt<=now) buckets.delete(k);
  return; }
 b.count+=1;
 if(b.count>60) throw new ApiSiteError("Rate limit exceeded. Retry in a minute.",429);
}
async function assertApiRateDurable(userId:string){
 const {data,error}=await db().rpc("check_api_rate_limit_for",{p_user:userId,p_endpoint:"api-site",p_limit:60,p_window_seconds:60});
 if(error){
  const missing=error.code==="PGRST202"||error.code==="42883"||/check_api_rate_limit_for/.test(String(error.message||""));
  if(missing){ console.warn("[apiSite] durable rate limiter RPC missing; in-memory fallback"); assertApiRate(userId); return; }
  throw new ApiSiteError("Rate limiter unavailable. Retry shortly.",503);
 }
 const row=Array.isArray(data)?data[0]:data;
 if(!row||typeof row.allowed!=="boolean") throw new ApiSiteError("Rate limiter unavailable. Retry shortly.",503);
 if(!row.allowed) throw new ApiSiteError("Rate limit exceeded. Retry in a minute.",429);
}
async function charge(key:any,kind:string){
 await assertApiRateDurable(key.user_id);
 const { chargeUsage }=await import("@/lib/ceyo/usage.server");
 try{ await chargeUsage(key.user_id,`api-site:${kind}:${crypto.randomUUID()}`); }
 catch(e){ throw new ApiSiteError(e instanceof Error?e.message:"Usage unavailable",402); }
}
// Metering is fail-closed and happens only AFTER provider success (callers
// below): recording before the call charged users for provider failures,
// and swallowing a record error let the daily cap be bypassed by simply
// breaking the recorder. A failed record denies the result instead.
async function record(key:any,tokens:number){
 if(!(tokens>0)) return;
 const { recordDailyTokens }=await import("@/lib/ceyo/usage.server");
 try{ await recordDailyTokens(key.user_id,Math.min(Math.ceil(tokens),100_000)); }
 catch{ throw new ApiSiteError("Usage recording unavailable. Retry shortly.",503); }
}
// JSON body with a hard byte cap enforced while reading — a Content-Length
// header check alone is bypassed by chunked bodies with no length.
export async function readJsonCapped(req:Request,maxBytes=1_000_000){
 const len=Number(req.headers.get("content-length")||0);
 if(len>maxBytes) throw new ApiSiteError("Body too large",413);
 if(!req.body) throw new ApiSiteError("JSON body required",400);
 const reader=req.body.getReader(); const chunks:Uint8Array[]=[]; let total=0;
 for(;;){ const {done,value}=await reader.read(); if(done) break;
  total+=value.byteLength;
  if(total>maxBytes){ await reader.cancel().catch(()=>{}); throw new ApiSiteError("Body too large",413); }
  chunks.push(value); }
 const buf=new Uint8Array(total); let off=0;
 for(const c of chunks){ buf.set(c,off); off+=c.byteLength; }
 try{ return JSON.parse(new TextDecoder().decode(buf)); }
 catch{ throw new ApiSiteError("Invalid JSON body",400); }
}
export async function authApiKey(req:Request){
 const k=(req.headers.get("authorization")||"").replace(/^Bearer\s+/i,"").trim();
 if(!k.startsWith("ceyo_live_")) return null;
 const {data}=await db().from("ceyo_api_keys").select("id,user_id,plan,revoked_at").eq("key_hash",await hashKey(k)).maybeSingle();
 if(!data||data.revoked_at) return null;
 db().from("ceyo_api_keys").update({last_used_at:new Date().toISOString()}).eq("id",data.id).then(()=>{});
 return data;
}
// Supabase pool first (provider_api_keys, status='active' — there is no
// is_active column); env is fallback only, never a required Lovable secret.
export async function apiSiteProviderKey(name:string){
 const {data,error}=await db().from("provider_api_keys").select("api_key").eq("provider",name).eq("status","active").order("last_used_at",{ascending:true,nullsFirst:true}).limit(1).maybeSingle();
 const pooled=!error && typeof data?.api_key==="string" ? data.api_key.trim() : "";
 return pooled || process.env[name.toUpperCase()+"_API_KEY"]?.trim() || null;
}
const providerKey=apiSiteProviderKey;
async function logUsage(key:any,kind:string,model:string,ok:boolean){
 const {error}=await db().from("ceyo_api_usage").insert({api_key_id:key.id,user_id:key.user_id,kind,model,ok});
 if(error) console.warn("[apiSite] usage log failed",error.message);
}
// Text: full Ceyo provider chain (same pool/order as the main chat:
// Meta, Gemini, Groq, OpenRouter, Mistral, GitHub, Cloudflare, Z.AI,
// Cerebras, keyless last) — the old Groq->Mistral-only lane 502'd
// whenever those two keys were dead, even though the pool was healthy.
// Tools pass through so Shodi's create_panel etc. work via Ceyo.
export async function textChat(key:any,body:any){
 if(!body||typeof body!=="object") throw new ApiSiteError("JSON body required");
 const messages=Array.isArray(body.messages)?body.messages:null;
 if(messages&&(messages.length>60||JSON.stringify(messages).length>120_000)) throw new ApiSiteError("messages too large (max 60 messages / 120k chars)",413);
 if(!messages&&String(body.prompt||"").length>120_000) throw new ApiSiteError("prompt too large (max 120k chars)",413);
 if(Array.isArray(body.tools)&&(body.tools.length>32||JSON.stringify(body.tools).length>120_000)) throw new ApiSiteError("too many tools (max 32 / 120k chars)",413);
 await charge(key,"text");
 const { FREE_PROVIDERS, cloudflareAccountId, keylessEnabled } = await import("@/lib/keys/cerebrasKey");
 const lanes:any[] = [...FREE_PROVIDERS,
  {name:"cerebras",url:"https://api.cerebras.ai/v1/chat/completions",env:"CEREBRAS_API_KEY",models:["gpt-oss-120b","llama-3.3-70b"]}];
 for(const p of lanes){
  let url=p.url;
  if(p.name==="cloudflare"){ const acct=cloudflareAccountId() || (await providerKey("cloudflare_account_id")) || "";
   if(!acct) continue; url=url.replace("{account_id}",acct); }
  if(!url) continue;
  // Anonymous keyless lanes receive the full prompt: opt-in only, same gate
  // as the main chat (CEYO_ENABLE_KEYLESS=1).
  const pk=(await providerKey(p.name)) || process.env[p.env]?.trim() || (p.keyless && keylessEnabled(p.name) ? "unused" : null);
  if(!pk) continue;
  for(const model of p.models){
   const payload:any={model,messages:body.messages||[{role:"user",content:String(body.prompt||"")}],temperature:Math.min(Math.max(Number(body.temperature??.7)||0.7,0),2),stream:false};
   if(Array.isArray(body.tools)&&body.tools.length){payload.tools=body.tools; if(body.tool_choice)payload.tool_choice=body.tool_choice;}
   payload.max_tokens=Math.min(Math.max(Number(body.max_tokens)||2048,1),8192);
   // Non-streaming ceiling (60s, same as providerFailover): a hung lane
   // must fail over to the next provider, never hang the API request.
   const r=await fetch(url,{method:"POST",signal:AbortSignal.timeout(60_000),headers:{Authorization:`Bearer ${pk}`,"Content-Type":"application/json"},body:JSON.stringify(payload)}).catch(()=>null);
   if(!r?.ok){ if(r) console.error(`[apiSite] ${p.name}/${model} -> ${r.status}`); continue; }
   const j=await r.json().catch(()=>null);
   const msg=j?.choices?.[0]?.message;
   const content=String(msg?.content||"").trim();
   const hasTools=Array.isArray(msg?.tool_calls)&&msg.tool_calls.length>0;
   if(!j?.choices?.length||(!content&&!hasTools)) continue;
   if(!hasTools&&content.length<=4&&/^(ok|okay|تمام|حاضر|ماشي)[.!\s]*$/i.test(content)) continue;
   await record(key,Number(j.usage?.total_tokens)||Math.ceil(JSON.stringify(messages??body.prompt??"").length/4)+Math.ceil(content.length/4));
   await logUsage(key,"text","ceyo-text",true);
   return {id:"chat_"+Date.now(),object:"chat.completion",model:"ceyo-text",choices:j.choices,usage:j.usage};
  }
 }
 await logUsage(key,"text","ceyo-text",false); throw new Error("No text provider available right now");
}
// Voice TTS via Cartesia startup credits if key present, else Groq Whisper for STT.
// Order everywhere: validate + provider-config check BEFORE charging, record
// tokens only AFTER provider success, every fetch time-bounded.
export async function voice(key:any,body:any){
 if(body?.text){
  const transcript=String(body.text).slice(0,2000);
  const pk=await providerKey("cartesia"); if(!pk) throw new ApiSiteError("Voice synthesis not configured",503);
  await charge(key,"voice");
  const r=await fetch("https://api.cartesia.ai/tts/bytes",{method:"POST",signal:AbortSignal.timeout(60_000),headers:{"X-API-Key":pk,"Cartesia-Version":"2024-11-13","Content-Type":"application/json"},body:JSON.stringify({model_id:"sonic-2",transcript,voice:{mode:"id",id:body.voice||"a0e99841-438c-4a64-b679-ae501e7d6091"},output_format:{container:"mp3",sample_rate:44100,bit_rate:128000}})}).catch(()=>null);
  if(!r?.ok){ await logUsage(key,"voice","ceyo-voice",false); throw new ApiSiteError("Voice provider error",502); }
  const audio=await r.arrayBuffer();
  if(!audio.byteLength||audio.byteLength>25*1024*1024){ await logUsage(key,"voice","ceyo-voice",false); throw new ApiSiteError("Voice provider error",502); }
  await record(key,Math.ceil(transcript.length/4)+500);
  await logUsage(key,"voice","ceyo-voice",true);
  return new Response(audio,{headers:{"Content-Type":"audio/mpeg"}});
 }
 throw new ApiSiteError("Send {text} for speech, or multipart audio to /v1/audio/transcriptions",400);
}
export async function transcribe(key:any,form:FormData){
 const file=form.get("file");
 if(!(file instanceof Blob)||file.size===0) throw new ApiSiteError("audio file required");
 if(file.size>20*1024*1024) throw new ApiSiteError("audio file too large (max 20MB)",413);
 if(file.type&&!/^(audio|video)\//.test(file.type)) throw new ApiSiteError("unsupported file type",415);
 const pk=await providerKey("groq"); if(!pk) throw new ApiSiteError("Transcription not configured",503);
 await charge(key,"transcribe");
 const f=new FormData(); f.append("file",file); f.append("model","whisper-large-v3-turbo");
 const r=await fetch("https://api.groq.com/openai/v1/audio/transcriptions",{method:"POST",signal:AbortSignal.timeout(120_000),headers:{Authorization:`Bearer ${pk}`},body:f}).catch(()=>null);
 if(!r?.ok){ await logUsage(key,"voice","ceyo-voice",false); throw new ApiSiteError("Transcription provider error",502); }
 const j=await r.json().catch(()=>null);
 if(!j||typeof j.text!=="string"){ await logUsage(key,"voice","ceyo-voice",false); throw new ApiSiteError("Transcription provider error",502); }
 await record(key,2000);
 await logUsage(key,"voice","ceyo-voice",true); return j;
}
// Image: Gemini image model if key, else Pollinations keyless fallback
export async function imageGen(key:any,body:any){
 const prompt=String(body?.prompt||"").slice(0,1000); if(!prompt) throw new ApiSiteError("prompt required");
 const pk=await providerKey("gemini");
 const { keylessEnabled }=await import("@/lib/keys/cerebrasKey");
 if(!pk&&!keylessEnabled("pollinations")) throw new ApiSiteError("Image generation is not available right now",503);
 await charge(key,"image");
 // Key in the x-goog-api-key header, never the URL: URLs land in logs,
 // proxies and error reports with the secret attached.
 if(pk){ const r=await fetch("https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-image:generateContent",{method:"POST",signal:AbortSignal.timeout(90_000),headers:{"Content-Type":"application/json","x-goog-api-key":pk},body:JSON.stringify({contents:[{parts:[{text:prompt}]}]})}).catch(()=>null);
  const j=r?.ok?await r.json().catch(()=>null):null; const part=j?.candidates?.[0]?.content?.parts?.find((p:any)=>p.inlineData);
  if(part){await record(key,5000);await logUsage(key,"image","ceyo-image",true);return {data:[{b64_json:part.inlineData.data,mime:part.inlineData.mimeType}]}} }
 // Pollinations receives the prompt anonymously: only with the same explicit
 // keyless opt-in as text lanes, never as a silent fallback.
 if(keylessEnabled("pollinations")){
  await record(key,5000);
  await logUsage(key,"image","ceyo-image",true);
  return {data:[{url:`https://image.pollinations.ai/prompt/${encodeURIComponent(prompt)}?width=1024&height=1024&nologo=true`}]};
 }
 await logUsage(key,"image","ceyo-image",false);
 throw new ApiSiteError("Image generation is not available right now",503);
}
// Video: async job record; provider webhook/worker fills result_url. Honest queued state.
export async function videoJob(_key:any,_body:any){
 // No video processor/worker exists yet: a queued row would never complete.
 // Say so honestly instead of accepting work that cannot run.
 throw new ApiSiteError("Video generation is not available yet",501);
}
export async function jobStatus(key:any,id:string){
 const {data}=await db().from("ceyo_api_jobs").select("id,kind,status,result_url,error,created_at").eq("id",id).eq("user_id",key.user_id).maybeSingle();
 if(!data) throw new Error("Job not found"); return data;
}
export const modelsList=()=>({object:"list",data:MODELS.map(m=>({id:m.id,object:"model",kind:m.kind,description:m.desc}))});
