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
async function providerKey(name:string){
 const {data}=await db().from("provider_api_keys").select("api_key").eq("provider",name).eq("is_active",true).limit(1).maybeSingle();
 return data?.api_key || process.env[name.toUpperCase()+"_API_KEY"] || null;
}
async function logUsage(key:any,kind:string,model:string,ok:boolean){
 await db().from("ceyo_api_usage").insert({api_key_id:key.id,user_id:key.user_id,kind,model,ok}).then(()=>{});
}
// Text: Groq -> Mistral -> Gemini pool failover (OpenAI-compatible where possible)
export async function textChat(key:any,body:any){
 const providers=[["groq","https://api.groq.com/openai/v1/chat/completions","llama-3.3-70b-versatile"],["mistral","https://api.mistral.ai/v1/chat/completions","mistral-small-latest"]];
 for(const [name,url,model] of providers){
  const pk=await providerKey(name); if(!pk) continue;
  const r=await fetch(url,{method:"POST",headers:{Authorization:`Bearer ${pk}`,"Content-Type":"application/json"},body:JSON.stringify({model,messages:body.messages||[{role:"user",content:String(body.prompt||"")}],temperature:body.temperature??.7})}).catch(()=>null);
  if(r?.ok){const j=await r.json(); await logUsage(key,"text","ceyo-text",true);
   return {id:"chat_"+Date.now(),object:"chat.completion",model:"ceyo-text",choices:j.choices,usage:j.usage};}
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
