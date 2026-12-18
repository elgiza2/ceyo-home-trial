import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { hashKey, MODELS } from "./catalog";
const db=()=>supabaseAdmin as any;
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
 await db().from("ceyo_api_usage").insert({api_key_id:key.id,user_id:key.user_id,kind,model,ok}).then(()=>{});
}
// Text: full Ceyo provider chain (same pool/order as the main chat:
// Meta, Gemini, Groq, OpenRouter, Mistral, GitHub, Cloudflare, Z.AI,
// Cerebras, keyless last) — the old Groq->Mistral-only lane 502'd
// whenever those two keys were dead, even though the pool was healthy.
// Tools pass through so Shodi's create_panel etc. work via Ceyo.
export async function textChat(key:any,body:any){
 const { FREE_PROVIDERS, cloudflareAccountId } = await import("@/lib/keys/cerebrasKey");
 const lanes:any[] = [...FREE_PROVIDERS,
  {name:"cerebras",url:"https://api.cerebras.ai/v1/chat/completions",env:"CEREBRAS_API_KEY",models:["gpt-oss-120b","llama-3.3-70b"]}];
 for(const p of lanes){
  let url=p.url;
  if(p.name==="cloudflare"){ const acct=cloudflareAccountId() || (await providerKey("cloudflare_account_id")) || "";
   if(!acct) continue; url=url.replace("{account_id}",acct); }
  if(!url) continue;
  const pk=(await providerKey(p.name)) || process.env[p.env]?.trim() || (p.keyless ? "unused" : null);
  if(!pk) continue;
  for(const model of p.models){
   const payload:any={model,messages:body.messages||[{role:"user",content:String(body.prompt||"")}],temperature:body.temperature??.7,stream:false};
   if(Array.isArray(body.tools)&&body.tools.length){payload.tools=body.tools; if(body.tool_choice)payload.tool_choice=body.tool_choice;}
   if(body.max_tokens)payload.max_tokens=body.max_tokens;
   const r=await fetch(url,{method:"POST",headers:{Authorization:`Bearer ${pk}`,"Content-Type":"application/json"},body:JSON.stringify(payload)}).catch(()=>null);
   if(!r?.ok){ if(r) console.error(`[apiSite] ${p.name}/${model} -> ${r.status}`); continue; }
   const j=await r.json().catch(()=>null);
   const msg=j?.choices?.[0]?.message;
   const content=String(msg?.content||"").trim();
   const hasTools=Array.isArray(msg?.tool_calls)&&msg.tool_calls.length>0;
   if(!j?.choices?.length||(!content&&!hasTools)) continue;
   if(!hasTools&&content.length<=4&&/^(ok|okay|تمام|حاضر|ماشي)[.!\s]*$/i.test(content)) continue;
   await logUsage(key,"text","ceyo-text",true);
   return {id:"chat_"+Date.now(),object:"chat.completion",model:"ceyo-text",choices:j.choices,usage:j.usage};
  }
 }
 await logUsage(key,"text","ceyo-text",false); throw new Error("No text provider available right now");
}
// Voice TTS via Cartesia startup credits if key present, else Groq Whisper for STT
export async function voice(key:any,body:any){
 if(body.text){ const pk=await providerKey("cartesia"); if(!pk) throw new Error("Voice synthesis not configured");
  const r=await fetch("https://api.cartesia.ai/tts/bytes",{method:"POST",headers:{"X-API-Key":pk,"Cartesia-Version":"2024-11-13","Content-Type":"application/json"},body:JSON.stringify({model_id:"sonic-2",transcript:String(body.text).slice(0,2000),voice:{mode:"id",id:body.voice||"a0e99841-438c-4a64-b679-ae501e7d6091"},output_format:{container:"mp3",sample_rate:44100,bit_rate:128000}})});
  if(!r.ok) throw new Error("Voice provider error"); await logUsage(key,"voice","ceyo-voice",true);
  return new Response(await r.arrayBuffer(),{headers:{"Content-Type":"audio/mpeg"}});
 }
 throw new Error("Send {text} for speech, or multipart audio to /v1/audio/transcriptions");
}
export async function transcribe(key:any,form:FormData){
 const pk=await providerKey("groq"); if(!pk) throw new Error("Transcription not configured");
 const f=new FormData(); f.append("file",form.get("file") as Blob); f.append("model","whisper-large-v3-turbo");
 const r=await fetch("https://api.groq.com/openai/v1/audio/transcriptions",{method:"POST",headers:{Authorization:`Bearer ${pk}`},body:f});
 if(!r.ok) throw new Error("Transcription provider error"); await logUsage(key,"voice","ceyo-voice",true); return r.json();
}
// Image: Gemini image model if key, else Pollinations keyless fallback
export async function imageGen(key:any,body:any){
 const prompt=String(body.prompt||"").slice(0,1000); if(!prompt) throw new Error("prompt required");
 const pk=await providerKey("gemini");
 if(pk){ const r=await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-image:generateContent?key=${pk}`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({contents:[{parts:[{text:prompt}]}]})}).catch(()=>null);
  const j=r?.ok?await r.json():null; const part=j?.candidates?.[0]?.content?.parts?.find((p:any)=>p.inlineData);
  if(part){await logUsage(key,"image","ceyo-image",true);return {data:[{b64_json:part.inlineData.data,mime:part.inlineData.mimeType}]}} }
 await logUsage(key,"image","ceyo-image",true);
 return {data:[{url:`https://image.pollinations.ai/prompt/${encodeURIComponent(prompt)}?width=1024&height=1024&nologo=true`}]};
}
// Video: async job record; provider webhook/worker fills result_url. Honest queued state.
export async function videoJob(key:any,body:any){
 const prompt=String(body.prompt||"").slice(0,1000); if(!prompt) throw new Error("prompt required");
 const {data,error}=await db().from("ceyo_api_jobs").insert({user_id:key.user_id,api_key_id:key.id,kind:"video",prompt,status:"queued"}).select("id,status").single();
 if(error) throw new Error("Video queue unavailable"); await logUsage(key,"video","ceyo-video",true);
 return {id:data.id,status:data.status,model:"ceyo-video",poll:`/v1/jobs/${data.id}`};
}
export async function jobStatus(key:any,id:string){
 const {data}=await db().from("ceyo_api_jobs").select("id,kind,status,result_url,error,created_at").eq("id",id).eq("user_id",key.user_id).maybeSingle();
 if(!data) throw new Error("Job not found"); return data;
}
export const modelsList=()=>({object:"list",data:MODELS.map(m=>({id:m.id,object:"model",kind:m.kind,description:m.desc}))});
