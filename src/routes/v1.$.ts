import { createFileRoute } from "@tanstack/react-router";
const j=(b:any,s=200)=>Response.json(b,{status:s,headers:{"Cache-Control":"no-store","Access-Control-Allow-Origin":"*"}});
async function handle(request:Request){
 const path=new URL(request.url).pathname.replace(/^\/v1\//,"");
 const g=await import("@/lib/ceyo/apiSite/gateway.server");
 if(path==="models") return j(g.modelsList());
 const key=await g.authApiKey(request);
 if(!key) return j({error:{code:"invalid_api_key",message:"Use Authorization: Bearer ceyo_live_..."}},401);
 try{
  const len=Number(request.headers.get("content-length")||0);
  if(len>25*1024*1024) return j({error:{code:"payload_too_large",message:"Body too large"}},413);
  // JSON bodies are capped while reading (1MB), not just by the declared
  // Content-Length a chunked body can omit; multipart keeps the 25MB cap.
  if(path==="chat/completions") return j(await g.textChat(key,await g.readJsonCapped(request)));
  if(path==="audio/speech"){const r=await g.voice(key,await g.readJsonCapped(request));return r instanceof Response?r:j(r)}
  if(path==="audio/transcriptions") return j(await g.transcribe(key,await request.formData()));
  if(path==="images/generations") return j(await g.imageGen(key,await g.readJsonCapped(request)));
  if(path==="videos/generations") return j(await g.videoJob(key,await g.readJsonCapped(request)),202);
  if(path.startsWith("jobs/")) return j(await g.jobStatus(key,path.slice(5)));
  return j({error:{code:"not_found",message:"Unknown endpoint"}},404);
 }catch(e:any){const st=Number(e?.status)||502;return j({error:{code:st===429?"rate_limited":st===402?"quota_exceeded":"provider_error",message:e?.message||"Failed"}},st)}
}
export const Route=createFileRoute("/v1/$")({server:{handlers:{GET:({request})=>handle(request),POST:({request})=>handle(request),OPTIONS:()=>new Response(null,{headers:{"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"Authorization, Content-Type","Access-Control-Allow-Methods":"GET, POST, OPTIONS"}})}}});
