import { useEffect, useRef, useState } from "react";
import { ArrowRight } from "lucide-react";
import "@/styles/subscription-success.css";

/** Pure-black success: official Ceyo character, untouched shape and colors, alive on pure black. */
export function SubscriptionSuccess({ name, onContinue, onManage }: { name: string; onContinue: () => void; onManage: () => void }) {
  const line = `You found it. Ceyo ${name} is active.`;
  const [typed, setTyped] = useState("");
  const [done, setDone] = useState(false);
  const [tap, setTap] = useState(0);
  const stage = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    setTyped(""); setDone(false);
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) { setTyped(line); setDone(true); return; }
    let i = 0; let timer = 0;
    const start = window.setTimeout(() => {
      timer = window.setInterval(() => {
        i += 1; setTyped(line.slice(0, i));
        if (i >= line.length) { window.clearInterval(timer); setDone(true); }
      }, 40);
    }, 950);
    return () => { window.clearTimeout(start); if (timer) window.clearInterval(timer); };
  }, [line, tap]);

  const follow = (e: React.PointerEvent) => {
    const el = stage.current; if (!el) return;
    el.style.setProperty("--look-x", `${(e.clientX / window.innerWidth - .5) * 12}px`);
    el.style.setProperty("--look-y", `${(e.clientY / window.innerHeight - .5) * 8}px`);
    el.style.setProperty("--tilt", `${(e.clientX / window.innerWidth - .5) * 5}deg`);
  };

  return (
    <main className="sub-success" role="status" aria-label={line} onPointerMove={follow}>
      <button ref={stage} type="button" className="sub-success-stage" aria-label="Tap Ceyo" onClick={() => setTap(t => t + 1)}>
        <span key={tap} className="sub-success-robot">
          <img className="sub-success-char" src="/brand/ceyo-char.webp" alt="" draggable={false} />
        </span>
      </button>
      <h1 className="sub-success-line" aria-live="polite">{typed}<span className="sub-success-caret" aria-hidden="true" /></h1>
      <div className={`sub-success-actions${done ? " is-in" : ""}`}>
        <button type="button" className="sub-success-continue" onClick={onContinue} tabIndex={done ? 0 : -1}>
          Continue to Ceyo <ArrowRight aria-hidden="true" />
        </button>
        <button type="button" className="sub-success-manage" onClick={onManage} tabIndex={done ? 0 : -1}>Manage subscription</button>
      </div>
    </main>
  );
}
