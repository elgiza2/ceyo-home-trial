/** @doc Bot characters: the existing classic orb plus Hamza's 3 chosen
 * characters (main Ceyo (red body — black was invisible on black pages, Hamza Dec 17), lavender fluffy, aurora full blue gradient),
 * each one shape only, looping fast blink. State drives motion incl.
 * thinking (eyes look side to side, gentle tilt). `hex` recolours every
 * character normally (colour picker in bot creation); without it each
 * character keeps its original colours (landing/auth/logo). */
import { memo } from "react";
import type { AgentColor } from "@/lib/agentsky/client";

export type OrbState = "idle" | "sleeping" | "hello" | "awakening" | "thinking" | "tool" | "talking" | "done" | "error";
export type BotCharacter = "classic" | "ceyo" | "lavender" | "aurora";

/** Colour -> chosen character, for surfaces with no per-bot look
 * (landing/auth/welcome/sidebar/proposal). Per-bot looks pass `character`. */
export function characterForColor(color: AgentColor): BotCharacter {
  if (color === "aurora" || color === "ocean") return "aurora";
  if (color === "rose") return "lavender";
  return "ceyo";
}

const CSS = `
.ceyo-char{position:relative;display:inline-block;flex:none;user-select:none;animation:cc-float 3.2s ease-in-out infinite}
.ceyo-char img{position:absolute;pointer-events:none}
.ceyo-char .cc-body{inset:0;width:100%;height:100%}
.ceyo-char .cc-eye{transform-origin:50% 50%;animation:cc-blink 2.2s ease-in-out infinite}
@keyframes cc-blink{0%,86%,100%{scale:1 1}90%{scale:1 .06}94%{scale:1 1}97%{scale:1 .06}}
@keyframes cc-float{0%,100%{translate:0 0}50%{translate:0 -4%}}
.ceyo-char[data-state="sleeping"]{animation:cc-breathe 4s ease-in-out infinite}
.ceyo-char[data-state="sleeping"] .cc-eye{animation:none;scale:1 .08}
@keyframes cc-breathe{0%,100%{scale:1 1}50%{scale:1.03 .97}}
.ceyo-char[data-state="thinking"] .cc-eye,.ceyo-char[data-state="tool"] .cc-eye{animation:cc-look 1.6s ease-in-out infinite}
@keyframes cc-look{0%,100%{translate:-14% 0}50%{translate:14% 0}}
.ceyo-char[data-state="thinking"],.ceyo-char[data-state="tool"]{animation:cc-think 1.1s ease-in-out infinite}
@keyframes cc-think{0%,100%{rotate:-4deg}50%{rotate:4deg;translate:0 -6%}}
.ceyo-char[data-state="talking"]{animation:cc-talk .5s ease-in-out infinite}
@keyframes cc-talk{0%,100%{scale:1 1}50%{scale:1.05 .93}}
.ceyo-char[data-state="hello"],.ceyo-char[data-state="awakening"],.ceyo-char[data-state="done"]{animation:cc-jump .7s ease-in-out infinite}
@keyframes cc-jump{0%,100%{translate:0 0;scale:1 1}40%{translate:0 -14%;scale:.96 1.06}70%{translate:0 0;scale:1.07 .9}}
.ceyo-char[data-state="error"]{animation:cc-shake .45s ease-in-out infinite}
@keyframes cc-shake{0%,100%{translate:0 0}25%{translate:-5% 0}75%{translate:5% 0}}
.cc-lav-eye{position:absolute;width:8.6%;height:14.2%;border-radius:999px;background:#fff;box-shadow:0 2px 6px rgba(140,100,170,.28)}
.cc-cheek{position:absolute;width:16%;height:12%;border-radius:50%;filter:blur(3px);background:radial-gradient(50% 50% at 50% 50%,rgba(255,150,150,.85),rgba(255,150,150,0) 72%)}
.cc-aurora-body{position:absolute;inset:0;border-radius:50%;overflow:hidden;background:linear-gradient(180deg,#ffffff 0%,#f6f0ff 28%,#e3c8ff 52%,#9a6bff 74%,#4f7cff 92%,#3b6bff 100%);box-shadow:inset 0 -28% 50% rgba(45,90,255,.55),inset 0 18% 40% rgba(255,255,255,.85)}
.cc-aurora-glow{position:absolute;border-radius:50%;filter:blur(10px);animation:cc-drift 7s ease-in-out infinite}
@keyframes cc-drift{0%,100%{translate:0 0}50%{translate:7% -6%}}
.cc-aur-eye{position:absolute;width:8.4%;height:15.5%;border-radius:50%;background:#17142b;top:38%}
.cc-tint{position:absolute;inset:0;pointer-events:none;-webkit-mask-size:100% 100%;mask-size:100% 100%;-webkit-mask-repeat:no-repeat;mask-repeat:no-repeat}
@media (prefers-reduced-motion:reduce){.ceyo-char,.ceyo-char .cc-eye,.cc-aurora-glow{animation:none!important}}
`;

export const AgentOrb = memo(function AgentOrb({
  state = "idle",
  color = "aurora",
  size = 40,
  className = "",
  character,
  hex,
}: {
  state?: OrbState;
  color?: AgentColor;
  size?: number;
  className?: string;
  character?: BotCharacter;
  hex?: string;
}) {
  const ch = character ?? characterForColor(color);
  if (ch === "classic") {
    return (
      <div className={`ag-orb ${className}`} data-state={state} data-agent-color={color} data-character="classic"
        style={{ ["--s" as any]: `${size}px`, ...(hex ? { ["--look-fill" as any]: hex } : {}) }} role="img" aria-label={state}>
        <div className="ag-orb__halo" />
        <div className="ag-orb__dots"><i /><i /><i /></div>
        <div className="ag-orb__body" />
        <div className="ag-orb__wave-clip" aria-hidden="true">
          <div className="ag-orb__wave-orbit"><div className="ag-orb__wave"><i /><i /><i /><i /><i /><i /><i /></div></div>
        </div>
        <div className="ag-orb__eyes"><span className="ag-orb__eye" /><span className="ag-orb__eye" /></div>
        <span className="ag-orb__sleep" aria-hidden="true">z<span>z</span></span>
      </div>
    );
  }
  const h = ch === "ceyo" ? Math.round(size * (640 / 720)) : size;
  return (
    <div className={`ag-orb ceyo-char ${className}`} data-state={state} data-agent-color={color} data-character={ch}
      style={{ width: size, height: h, ["--s" as any]: `${size}px` }} role="img" aria-label={state}>
      <style>{CSS}</style>
      {ch === "ceyo" && (<>
        <img className="cc-body" alt="" draggable={false} src={hex && hex.trim().toLowerCase() !== "#0a0605" ? "/brand/characters/ceyo.webp" : "/brand/characters/ceyo-red.webp"} />
        {hex && hex.trim().toLowerCase() !== "#0a0605" && <span className="cc-tint" style={{ background: hex, mixBlendMode: "screen", opacity: 0.92, WebkitMaskImage: "url(/brand/characters/ceyo.webp)", maskImage: "url(/brand/characters/ceyo.webp)" }} />}
        <img className="cc-eye" style={{ left: "21.53%", top: "57.18%", width: "22.22%", height: "14.06%" }} alt="" draggable={false} src="/brand/characters/eye-left.webp" />
        <img className="cc-eye" style={{ left: "56.25%", top: "57.18%", width: "22.22%", height: "14.06%" }} alt="" draggable={false} src="/brand/characters/eye-right.webp" />
      </>)}
      {ch === "lavender" && (<>
        <img className="cc-body" alt="" draggable={false} src="/brand/characters/lavender.webp" />
        {hex && <span className="cc-tint" style={{ background: hex, mixBlendMode: "hue", WebkitMaskImage: "url(/brand/characters/lavender.webp)", maskImage: "url(/brand/characters/lavender.webp)" }} />}
        <span className="cc-cheek" style={{ left: "28.8%", top: "48.3%" }} />
        <span className="cc-cheek" style={{ left: "65.7%", top: "44%" }} />
        <span className="cc-eye cc-lav-eye" style={{ left: "40.6%", top: "37.2%", rotate: "-11deg" }} />
        <span className="cc-eye cc-lav-eye" style={{ left: "57.1%", top: "33.8%", rotate: "-11deg" }} />
      </>)}
      {ch === "aurora" && (<>
        <span className="cc-aurora-body" style={hex ? { background: `linear-gradient(180deg,#ffffff 0%,#ffffff 18%,${hex} 58%,${hex} 100%)` } : undefined}>
          <span className="cc-aurora-glow" style={{ width: "82%", height: "68%", left: "-18%", bottom: "-14%", background: hex ? `radial-gradient(50% 50% at 50% 50%,${hex},transparent 72%)` : "radial-gradient(50% 50% at 50% 50%,rgba(138,63,255,1),rgba(138,63,255,0) 72%)" }} />
          <span className="cc-aurora-glow" style={{ width: "105%", height: "62%", left: "2%", bottom: "-30%", background: hex ? `radial-gradient(50% 50% at 50% 50%,${hex},transparent 74%)` : "radial-gradient(50% 50% at 50% 50%,rgba(38,92,255,1),rgba(64,140,255,.92) 45%,rgba(64,140,255,0) 74%)" }} />
          <span className="cc-aurora-glow" style={{ width: "58%", height: "50%", right: "-4%", top: "8%", background: "radial-gradient(50% 50% at 50% 50%,rgba(255,166,122,1),rgba(255,180,140,0) 70%)" }} />
        </span>
        <span className="cc-eye cc-aur-eye" style={{ left: "37%" }} />
        <span className="cc-eye cc-aur-eye" style={{ left: "54.5%" }} />
      </>)}
    </div>
  );
});
