import { createFileRoute } from "@tanstack/react-router";
import { STARTUP } from "@/lib/ceyo/apiSite/catalog";
export const Route=createFileRoute("/startups")({component:StartupsPage});
const css=`.st{font-family:Inter,system-ui;background:#faf9f7;color:#171512;min-height:100vh}.st header,.st main{max-width:1120px;margin:auto;padding:28px}.st nav{display:flex;justify-content:space-between}.st h1{font-family:Georgia,serif;font-weight:500;font-size:clamp(44px,7vw,84px);line-height:1.02;letter-spacing:-.03em;max-width:850px}.st .sub{font-size:20px;color:#5f5a52;max-width:650px;line-height:1.6}.st .grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:16px;margin:48px 0}.st .card{background:#fff;border:1px solid #e8e2d9;border-radius:24px;padding:28px}.st .big{font-size:42px}.st form{display:grid;gap:12px;max-width:560px}.st input,.st textarea{padding:15px;border:1px solid #ddd;border-radius:14px;font:inherit}.st button{background:#171512;color:#fff;border:0;padding:16px;border-radius:999px;font:inherit}.st a{color:inherit}`;
export function StartupsPage(){return <div className="st"><style>{css}</style><header><nav><b>● Ceyo for Startups</b><a href="https://api.ceyo.si">API →</a></nav></header><main>
<p>STARTUPS.CEYO.SI</p><h1>Build with Ceyo.<br/>We cover the first year.</h1>
<p className="sub">For early-stage teams building real products with text, voice, image and video models.</p>
<div className="grid"><div className="card"><div className="big">${STARTUP.credits.toLocaleString()}</div><p>in Ceyo API credits</p></div><div className="card"><div className="big">1 year</div><p>{STARTUP.subscription}</p></div><div className="card"><div className="big">1 key</div><p>Text, voice, image and video through one API.</p></div></div>
<h2>Apply</h2><form method="post" action="https://api.ceyo.si/api/startup-apply">
<input required name="company" placeholder="Company"/><input required name="website" placeholder="Company website"/>
<input required type="email" name="email" placeholder="Work email (company domain)"/>
<textarea required name="building" placeholder="What are you building, who is it for, and where does Ceyo fit?"/>
<label><input required type="checkbox"/> I accept the program terms</label><button>Apply for $150,000 in credits</button></form>
<h2>Terms</h2><ul>{STARTUP.terms.map(t=><li key={t}>{t}</li>)}</ul>
</main></div>}
