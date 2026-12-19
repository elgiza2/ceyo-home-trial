/** render_html_video: HyperFrames-style deterministic HTML→MP4. The page animates with GSAP (window.gsap)
 *  and optionally Three.js (window.THREE); every frame is reached by seeking the paused GSAP timeline
 *  (and window.__seek(t) for custom/Three.js code), screenshotted in headless Chromium and piped to FFmpeg. */
import { z } from "zod";

export const htmlVideoInput = z.object({
  html: z.string().min(1).max(200_000),
  duration: z.number().min(0.5).max(90).default(8),
  fps: z.number().int().min(12).max(60).default(30),
  width: z.number().int().min(240).max(1920).default(1080),
  height: z.number().int().min(240).max(1920).default(1920),
  audio_url: z.string().url().optional(),
  /** Local narration WAV (voiceover) under /home/user; takes precedence as the audio track. */
  narration: z.string().regex(/^\/home\/user\/[\w.\/-]+$/).optional(),
  captions: z.array(z.object({ text: z.string().max(240) }).passthrough()).max(80).optional(),
  name: z.string().max(80).optional(),
  /** Only when the user explicitly asked for a static/still video. */
  allow_static: z.boolean().default(false),
});

export const htmlVideoProperties = {
  html: { type: "string", description: "Full HTML document or body. Build the animation on a GSAP timeline (window.gsap is preloaded; window.THREE for 3D). Do not autoplay with requestAnimationFrame-only logic: either use GSAP, or define window.__seek = (t) => {...} to draw time t (seconds)." },
  duration: { type: "number", description: "seconds, max 90" },
  fps: { type: "integer" },
  width: { type: "integer" },
  height: { type: "integer" },
  audio_url: { type: "string", description: "optional https music/voice track" },
  script: { type: "string", description: "Spoken voiceover script; synthesized and mixed as the audio track unless audio_url is given. Pass this whenever the video should talk." },
  language: { type: "string", description: "Voiceover language ISO code, e.g. ar, en" },
  voiceover: { type: "boolean", description: "false only for an explicitly silent/music-only video" },
  name: { type: "string", description: "file name ending .mp4" },
  allow_static: { type: "boolean", description: "true ONLY if user explicitly asked for static/still video; otherwise render fails QC if frames do not move" },
};

export function htmlVideoJob(raw: unknown) {
  const input = htmlVideoInput.parse(raw);
  const base = (input.name || "html-video.mp4").replace(/[^\w.\-]+/g, "-").replace(/\.mp4$/i, "") || "html-video";
  const out = `/home/user/outputs/${base}.mp4`;
  const payload = btoa(Array.from(new TextEncoder().encode(JSON.stringify({ ...input, out })), (b) => String.fromCharCode(b)).join(""));
  const script = `cd /home/user/vstack && mkdir -p /home/user/outputs && cat > render.cjs <<'JS'
const fs=require('fs'),crypto=require('crypto'),{spawn}=require('child_process'),puppeteer=require('puppeteer');
const job=JSON.parse(Buffer.from(process.argv[2],'base64').toString());
const lib=(m,f)=>{try{return fs.readFileSync(require.resolve(m+'/'+f),'utf8')}catch{return ''}};
(async()=>{
  const ff=fs.existsSync('/usr/bin/ffmpeg')?'/usr/bin/ffmpeg':(process.env.HOME+'/.local/bin/ffmpeg');
  const browser=await puppeteer.launch({headless:'shell',args:['--no-sandbox','--disable-gpu','--font-render-hinting=none']});
  const page=await browser.newPage();
  await page.setViewport({width:job.width,height:job.height,deviceScaleFactor:1});
  const doc=/<html/i.test(job.html)?job.html:'<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;width:100%;height:100%;overflow:hidden;background:#000}</style></head><body>'+job.html+'</body></html>';
  await page.evaluateOnNewDocument(lib('gsap','dist/gsap.min.js')+'\\n'+lib('three','build/three.min.js'));
  await page.setContent(doc,{waitUntil:'load',timeout:60000});
  await page.evaluate(()=>document.fonts&&document.fonts.ready);
  await page.evaluate((dur)=>{ if(window.gsap){ gsap.ticker.lagSmoothing(0); const tl=gsap.globalTimeline; tl.pause(); const d=tl.duration(); if(isFinite(d)&&d>0&&d<dur) tl.timeScale(d/dur); } document.getAnimations().forEach(a=>{try{a.pause()}catch{}}); },job.duration);
  const args=['-y','-f','image2pipe','-framerate',String(job.fps),'-i','-'];
  const audioSrc=job.narration||job.audio_url; if(audioSrc) args.push('-i',audioSrc);
  args.push('-c:v','libx264','-pix_fmt','yuv420p','-preset','veryfast','-crf','20','-vf','scale=trunc(iw/2)*2:trunc(ih/2)*2');
  if(audioSrc) args.push('-c:a','aac','-b:a','160k','-shortest');
  args.push('-t',String(job.duration),'-movflags','+faststart',job.out);
  const enc=spawn(ff,args,{stdio:['pipe','ignore','pipe']}); let err=''; enc.stderr.on('data',d=>err=(err+d).slice(-3000));
  const total=Math.round(job.duration*job.fps); const hashes=new Set(); let sampled=0;
  for(let i=0;i<total;i++){
    const t=i/job.fps;
    await page.evaluate(t=>{ if(window.gsap) gsap.globalTimeline.seek(t,false); document.getAnimations().forEach(a=>{try{a.currentTime=t*1000}catch{}}); if(typeof window.__seek==='function') window.__seek(t); },t);
    const buf=await page.screenshot({type:'jpeg',quality:92});
    if(i%Math.max(1,job.fps)===0||i===total-1){sampled++;hashes.add(crypto.createHash('sha256').update(buf).digest('hex'))}
    if(!enc.stdin.write(buf)) await new Promise(r=>enc.stdin.once('drain',r));
  }
  enc.stdin.end(); await browser.close();
  const code=await new Promise(r=>enc.on('close',r));
  if(code!==0){console.error(err);process.exit(1)}
  if(!job.allow_static&&job.duration>=3&&(hashes.size<3||hashes.size<sampled*0.3)){try{fs.unlinkSync(job.out)}catch{} console.error('STATIC_VIDEO_QC_FAILED: frames barely change ('+hashes.size+'/'+sampled+' distinct sampled frames). Do NOT deliver this. Rebuild with real motion spanning the full duration: GSAP timeline or window.__seek(t) animating subject/camera/text every second, multiple scenes, or use create_motion_video/create_video_montage with real footage. Never a static text card unless user explicitly asked.');process.exit(2)}
  console.log('rendered',job.out,total,'frames',job.width+'x'+job.height);
})().catch(e=>{console.error(String(e&&e.stack||e));process.exit(1)});
JS
node render.cjs ${payload}`;
  return { script, out, name: `${base}.mp4` };
}
