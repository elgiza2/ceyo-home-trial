import pages from "./pages.json";
import { canonicalOrigin, requestHostOrigin } from "@/config/domains";
export type GuidePage = (typeof pages)[number];
export const GUIDE_PAGES = pages as GuidePage[];
const esc=(v:string)=>v.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
const CSS=`body{margin:0;font-family:system-ui,sans-serif;background:#0d0e10;color:#eee;line-height:1.65}main{max-width:820px;margin:0 auto;padding:64px 24px}a{color:#ffb59d}h1{font-size:clamp(34px,6vw,58px);line-height:1.05;letter-spacing:-.03em}h2{margin-top:44px}.lead{color:#b9bcc4;font-size:19px}.card{background:#17181c;border-radius:18px;padding:22px;margin:18px 0}details{border-bottom:1px solid #26282e;padding:14px 0}summary{cursor:pointer;font-weight:600}.btn{display:inline-block;background:#fff;color:#111;padding:13px 22px;border-radius:999px;font-weight:600;text-decoration:none;margin:18px 10px 0 0}li{margin:8px 0}footer{color:#8a8c93;margin-top:56px;border-top:1px solid #26282e;padding-top:24px}`;
function shell(origin:string,path:string,title:string,desc:string,body:string,ld:unknown[]){
 const url=origin+path;
 return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)} | Ceyo</title><meta name="description" content="${esc(desc)}"><link rel="canonical" href="${esc(url)}"><meta property="og:type" content="article"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${esc(url)}"><meta property="og:image" content="${origin}/og-image.jpg"><meta name="twitter:card" content="summary_large_image"><style>${CSS}</style>${ld.map(x=>`<script type="application/ld+json">${JSON.stringify(x).replace(/</g,"\\u003c")}</script>`).join("")}</head><body><main><a href="/">← Ceyo</a>${body}<footer><a href="/guides">All guides</a> · <a href="/pricing">Pricing</a> · <a href="/compare">Compare AI tools</a> · <a href="/countries">Ceyo by country</a><p>Free to start, no card. Plus $20/month, Pro $60/month, Ultra $120/month.</p></footer></main></body></html>`;
}
export function guidePage(p:GuidePage,origin:string):string{
 const related=GUIDE_PAGES.filter(x=>x.slug!==p.slug&&(x.useCase===p.useCase||x.intent===p.intent)).slice(0,6);
 const faqs=[
  [`What is the best way to use an AI agent for ${p.useCase}?`,`Give it a clear outcome, the source material (${p.inputs}), and a review step. Ceyo bots work on their own cloud computer, so the job keeps running after you close the app and the result lands in chat, Telegram or a voice call.`],
  [`Can I start free?`,`Yes. Ceyo is free to start with one bot and no card. Paid plans are Plus $20/month, Pro $60/month and Ultra $120/month for more daily usage and more bots.`],
  [`What do I get back?`,`For ${p.useCase} you get ${p.outputs} — with sources where the work is research, so you can check the claims instead of trusting a summary.`],
  [`What goes wrong most often?`,`The classic failure is ${p.pitfall}. The fix is a written brief, real inputs, and approving the output before anything is sent or published.`],
  [`Is this a chatbot or an agent?`,`An agent. A chatbot answers while you watch; a Ceyo bot plans the steps, browses, writes files or code, follows routines, and reports back when the work is done.`]];
 const body=`<p class="lead">${esc(p.intent)} · updated ${esc(p.date)}</p><h1>${esc(p.title)}</h1>
 <p class="lead">Most tools answer questions about ${esc(p.useCase)}. An AI agent does the work: it can ${esc(p.job)}, keep going in the background, and hand you ${esc(p.outputs)}. This guide shows the exact setup, the brief to copy, and the mistakes that waste money.</p>
 <a class="btn" href="/pricing">Free to start, no card</a><a class="btn" href="/compare">Compare AI agents</a>
 <h2>What good looks like</h2><p>For ${esc(p.useCase)}, good output is not a wall of text. It is ${esc(p.outputs)}, built from ${esc(p.inputs)}, with the reasoning visible enough that you can spot a wrong assumption in seconds. That is the bar to judge any AI agent against — including Ceyo. If a tool cannot show its sources, cannot keep working after you close the tab, and cannot repeat the job on a schedule, it is a chatbot with better marketing.</p>
 <h2>The workflow, step by step</h2><ol>
 <li><strong>Write the outcome in one sentence.</strong> Not "help with ${esc(p.useCase)}" but the finished thing you want: ${esc(p.outputs)}.</li>
 <li><strong>Hand over the real inputs.</strong> Give the bot ${esc(p.inputs)}. Agents fail on missing context far more often than on model quality.</li>
 <li><strong>Let it plan, then approve the plan.</strong> A Ceyo bot breaks the job into steps across its cloud computer, browser and connected apps. Check the plan before it spends effort in the wrong direction.</li>
 <li><strong>Review against sources.</strong> Ask for links and evidence next to every claim that matters. Reject ${esc(p.pitfall)} on sight.</li>
 <li><strong>Turn it into a routine.</strong> Once the output is right, schedule it — daily, weekly, or on a trigger — so ${esc(p.useCase)} happens without you remembering.</li></ol>
 <div class="card"><h2 style="margin-top:0">Copy this brief</h2><p>"You are my agent for ${esc(p.useCase)}. Your job: ${esc(p.job)}. Use ${esc(p.inputs)}. Deliver ${esc(p.outputs)}. Show sources for factual claims, flag anything you could not verify, and stop for my approval before sending or publishing anything. Avoid ${esc(p.pitfall)}."</p></div>
 <h2>Why a team of bots beats one chatbot</h2><p>${esc(p.useCase[0].toUpperCase()+p.useCase.slice(1))} is rarely one task. It is research, then judgement, then production, then follow-up. Ceyo lets you split that across specialist bots — one researches, one writes or codes, one checks — each with its own cloud computer, memory and tools, reporting into one chat. You can talk to them in the app, in Telegram, or by voice call, in your own language.</p>
 <h2>Costs, honestly</h2><p>Start free with one bot, no card. When the work becomes daily, Plus is $20/month, Pro $60/month and Ultra $120/month. Compare that with the hours ${esc(p.useCase)} eats every week, or with hiring it out — and compare Ceyo against other agents on the <a href="/compare">comparison pages</a> before you pay anyone.</p>
 <h2>FAQ</h2>${faqs.map(([q,a])=>`<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join("")}
 <h2>Keep reading</h2><ul>${related.map(r=>`<li><a href="/guides/${r.slug}">${esc(r.title)}</a></li>`).join("")}</ul>`;
 const ld=[{"@context":"https://schema.org","@type":"Article",headline:p.title,description:p.desc,datePublished:p.date,dateModified:p.date,author:{"@type":"Organization",name:"Ceyo"},publisher:{"@type":"Organization",name:"Ceyo",url:origin}},
 {"@context":"https://schema.org","@type":"FAQPage",mainEntity:faqs.map(([q,a])=>({"@type":"Question",name:q,acceptedAnswer:{"@type":"Answer",text:a}}))},
 {"@context":"https://schema.org","@type":"BreadcrumbList",itemListElement:[{"@type":"ListItem",position:1,name:"Ceyo",item:origin},{"@type":"ListItem",position:2,name:"Guides",item:origin+"/guides"},{"@type":"ListItem",position:3,name:p.title,item:origin+"/guides/"+p.slug}]}];
 return shell(origin,"/guides/"+p.slug,p.title,p.desc,body,ld);
}
export function guidesIndex(origin:string):string{
 const items=GUIDE_PAGES.slice(-300).reverse().map(p=>`<li><a href="/guides/${p.slug}">${esc(p.title)}</a></li>`).join("");
 return shell(origin,"/guides","AI Agent Guides: Personal AI Assistants That Do Whole Projects","Practical guides to AI agents, agentic AI and personal AI assistants: workflows, examples and costs. Free to start, no card.",`<h1>AI agent guides</h1><p class="lead">Agentic AI, autonomous AI agents and personal AI assistants — practical workflows for real work, updated daily. Free to start, no card.</p><ul>${items}</ul>`,[{"@context":"https://schema.org","@type":"CollectionPage",name:"Ceyo AI agent guides",url:origin+"/guides"}]);
}
export function guideResponse(request:Request,slug?:string):Response{
 const {host,origin}=requestHostOrigin(request); const base=canonicalOrigin(host,origin);
 if(!slug) return new Response(guidesIndex(base),{headers:{"Content-Type":"text/html; charset=utf-8","Cache-Control":"public, max-age=3600"}});
 const p=GUIDE_PAGES.find(x=>x.slug===slug);
 if(!p) return new Response("Not found",{status:404});
 return new Response(guidePage(p,base),{headers:{"Content-Type":"text/html; charset=utf-8","Cache-Control":"public, max-age=3600"}});
}
