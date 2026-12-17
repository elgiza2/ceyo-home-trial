import { createFileRoute } from "@tanstack/react-router";
const j=(b:any,s=200)=>Response.json(b,{status:s,headers:{"Cache-Control":"no-store","Access-Control-Allow-Origin":"*"}});
async function handle(request:Request){
 const path=new URL(request.url).pathname.replace(/^\/v1\//,"");
 const g=await import("@/lib/ceyo/apiSite/gateway.server");
 if(path==="models") return j(g.modelsList());
 const key=await g.authApiKey(request);
 if(!key) return j({error:{code:"invalid_api_key",message:"Use Authorization: Bearer ceyo_live_..."}},401);
 try{
  if(path==="chat/completions") return j(await g.textChat(key,await request.json()));
  if(path==="audio/speech"){const r=await g.voice(key,await request.json());return r instanceof Response?r:j(r)}
  if(path==="audio/transcriptions") return j(await g.transcribe(key,await request.formData()));
  if(path==="images/generations") return j(await g.imageGen(key,await request.json()));
  if(path==="videos/generations") return j(await g.videoJob(key,await request.json()),202);
  if(path.startsWith("jobs/")) return j(await g.jobStatus(key,path.slice(5)));
  return j({error:{code:"not_found",message:"Unknown endpoint"}},404);
 }catch(e:any){return j({error:{code:"provider_error",message:e?.message||"Failed"}},502)}
}
export const Route=createFileRoute("/v1/$")({server:{handlers:{GET:({request})=>handle(request),POST:({request})=>handle(request),OPTIONS:()=>new Response(null,{headers:{"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"Authorization, Content-Type","Access-Control-Allow-Methods":"GET, POST, OPTIONS"}})}}});
