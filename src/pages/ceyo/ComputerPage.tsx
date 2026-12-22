import { useCallback, useEffect, useState } from "react";
import { useUserLang } from "@/lib/authI18n";
import { desktopBridge, type DesktopStatus } from "@/lib/ceyo/desktopBridge";

/**
 * computer.ceyo.si — the dedicated Agent Computer surface (Hamza, Dec 22,
 * 2026). One page, one job: connect this computer to Ceyo.
 *
 * - Inside Ceyo Desktop (bridge present): the pairing-code input lives
 *   here — type the 6-digit code, press Connect, the device registers
 *   itself and starts polling. This is the input the desktop app was
 *   missing when it just opened the website.
 * - In a normal browser: download the app, sign in, create a pairing
 *   code, then enter it on this same page inside the app.
 */
const EXE_URL =
  "https://github.com/elgiza2/ceyo-downloads/releases/download/v1.0.1/Ceyo-Setup-1.0.1.exe";

type Device = { id: string; name: string; os?: string | null; last_seen_at?: string | null };

const friendly = (e: unknown, ar: boolean) => {
  const msg = e instanceof Error ? e.message : String(e || "");
  if (/Missing Supabase|not set up|desktop tables/i.test(msg))
    return ar
      ? "ربط الكمبيوتر لسه بيجهز على السيرفر — جرّب كمان شوية."
      : "Computer pairing is still being set up on the server — try again shortly.";
  if (/sign in/i.test(msg))
    return ar ? "سجّل دخولك الأول عشان تعمل كود ربط." : "Sign in first to create a pairing code.";
  return msg || (ar ? "حصلت مشكلة، جرّب تاني." : "Something went wrong, try again.");
};

export default function ComputerPage() {
  const ar = useUserLang().startsWith("ar");
  const [desk, setDesk] = useState<DesktopStatus | null>(null);
  const [code, setCode] = useState("");
  const [pairCode, setPairCode] = useState<string | null>(null);
  const [devices, setDevices] = useState<Device[]>([]);
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  const inApp = !!desktopBridge();

  const loadDesk = useCallback(async () => {
    const b = desktopBridge();
    if (!b) return;
    try { setDesk(await b.status()); } catch { /* old app version */ }
  }, []);
  const loadDevices = useCallback(async () => {
    try {
      const { desktopListDevices } = await import("@/lib/ceyo/desktop.functions");
      setDevices((await desktopListDevices()).devices as Device[]);
    } catch { /* not signed in / not set up yet — empty state covers it */ }
  }, []);

  useEffect(() => {
    void loadDesk();
    let unsub: (() => void) | undefined;
    void (async () => {
      try {
        const { supabase } = await import("@/integrations/supabase/client");
        const { data } = await supabase.auth.getSession();
        setSignedIn(!!data.session);
        if (data.session) void loadDevices();
        const { data: sub } = supabase.auth.onAuthStateChange((_e, session) => {
          setSignedIn(!!session);
          if (session) void loadDevices();
        });
        unsub = () => sub.subscription.unsubscribe();
      } catch { setSignedIn(false); }
    })();
    return () => unsub?.();
  }, [loadDesk, loadDevices]);

  const connect = async () => {
    const clean = code.replace(/[-\s]/g, "");
    if (clean.length < 6 || busy) return;
    const b = desktopBridge();
    if (!b) {
      setNote({
        ok: false,
        text: ar
          ? "الكود بيتدخّل من جوه تطبيق Ceyo Desktop على الكمبيوتر نفسه — نزّل التطبيق وافتح computer.ceyo.si من جواه، وهتلاقي مكان الكود ده."
          : "The code is entered inside the Ceyo Desktop app on the computer itself — download the app, open computer.ceyo.si inside it, and use this same code box.",
      });
      return;
    }
    setBusy("connect"); setNote(null);
    try {
      await b.pair(clean);
      setCode("");
      setNote({ ok: true, text: ar ? "اتربط الكمبيوتر. بوتاتك تقدر تشتغل عليه دلوقتي." : "Computer connected. Your bots can work on it now." });
      await loadDesk(); void loadDevices();
    } catch (e) { setNote({ ok: false, text: friendly(e, ar) }); }
    finally { setBusy(null); }
  };

  const makeCode = async () => {
    if (busy) return;
    setBusy("code"); setNote(null);
    try {
      const { desktopCreatePairingCode } = await import("@/lib/ceyo/desktop.functions");
      setPairCode((await desktopCreatePairingCode()).code);
    } catch (e) { setNote({ ok: false, text: friendly(e, ar) }); }
    finally { setBusy(null); }
  };

  const autoConnect = async () => {
    // Signed in inside the app: no typing — create the code and hand it
    // straight to the bridge.
    if (busy) return;
    setBusy("auto"); setNote(null);
    try {
      const b = desktopBridge(); if (!b) return;
      const { desktopCreatePairingCode } = await import("@/lib/ceyo/desktop.functions");
      const { code: fresh } = await desktopCreatePairingCode();
      await b.pair(fresh);
      setNote({ ok: true, text: ar ? "اتربط الكمبيوتر. بوتاتك تقدر تشتغل عليه دلوقتي." : "Computer connected. Your bots can work on it now." });
      await loadDesk(); void loadDevices();
    } catch (e) { setNote({ ok: false, text: friendly(e, ar) }); }
    finally { setBusy(null); }
  };

  const revoke = async (id: string) => {
    if (busy) return;
    setBusy(id);
    try {
      const { desktopRevokeDevice } = await import("@/lib/ceyo/desktop.functions");
      await desktopRevokeDevice({ data: { deviceId: id } });
      void loadDevices(); void loadDesk();
    } catch (e) { setNote({ ok: false, text: friendly(e, ar) }); }
    finally { setBusy(null); }
  };

  const paired = !!desk?.paired;
  return (
    <main dir={ar ? "rtl" : "ltr"} style={S.page}>
      <div style={S.wrap}>
        <p style={S.kicker}>computer.ceyo.si</p>
        <h1 style={S.h1}>{ar ? "اربط كمبيوترك بـ Ceyo" : "Connect your computer to Ceyo"}</h1>
        <p style={S.sub}>
          {ar
            ? "بوتاتك تشتغل على كمبيوترك والويب من جوه التطبيق — برامج، سكرين شوت، ماوس وكيبورد، وفتح مواقع — كله بصلاحيات سماح / اسألني / منع."
            : "Your bots work on your computer and the web inside the app — apps, screenshots, mouse, keyboard, opening sites — all under Allow / Ask / Deny permissions."}
        </p>

        {note && <div role={note.ok ? "status" : "alert"} style={{ ...S.note, ...(note.ok ? S.noteOk : S.noteBad) }}>{note.text}</div>}

        <section style={S.card} aria-label={ar ? "إدخال كود الربط" : "Enter pairing code"}>
          <h2 style={S.h2}>
            {paired
              ? (ar ? "هذا الكمبيوتر متصل" : "This computer is connected")
              : (ar ? "دخّل كود الربط" : "Enter your pairing code")}
          </h2>
          {paired ? (
            <>
              <p style={S.p}>{desk?.deviceName} · Ceyo Desktop {desk?.version}</p>
              <button type="button" style={S.ghost} disabled={!!busy}
                onClick={async () => {
                  if (busy || !window.confirm(ar ? "تفصل الكمبيوتر ده؟ بوتاتك مش هتقدر تشتغل عليه لحد ما تربطه تاني." : "Disconnect this computer? Your bots will not be able to work on it until you reconnect.")) return;
                  setBusy("unpair"); setNote(null);
                  try { await desktopBridge()?.unpair(); void loadDesk(); void loadDevices(); }
                  catch (e) { setNote({ ok: false, text: friendly(e, ar) }); }
                  finally { setBusy(null); }
                }}>
                {ar ? "افصل هذا الكمبيوتر" : "Disconnect this computer"}
              </button>
            </>
          ) : (
            <>
              <div style={S.codeRow}>
                <input
                  style={S.codeInput} dir="ltr" inputMode="numeric" autoComplete="one-time-code"
                  aria-label={ar ? "كود الربط" : "Pairing code"} placeholder="123456" maxLength={7}
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/[^\d-]/g, ""))}
                  onKeyDown={(e) => { if (e.key === "Enter") void connect(); }}
                />
                <button type="button" style={S.primary} disabled={code.replace(/[-\s]/g, "").length < 6 || !!busy} onClick={() => void connect()}>
                  {busy === "connect" ? "…" : ar ? "اربط" : "Connect"}
                </button>
              </div>
              {inApp && signedIn && (
                <button type="button" style={S.ghost} disabled={!!busy} onClick={() => void autoConnect()}>
                  {busy === "auto" ? "…" : ar ? "أو اربط على طول من غير كود" : "Or connect instantly without a code"}
                </button>
              )}
              {!inApp && (
                <p style={S.p}>
                  {ar
                    ? "مكان الكود ده بيشتغل من جوه تطبيق Ceyo Desktop. نزّل التطبيق، افتحه، وهتلاقي الصفحة دي ومكان الكود قدامك."
                    : "This code box works inside the Ceyo Desktop app. Download the app, open it, and this page with the code box is right there."}
                </p>
              )}
            </>
          )}
        </section>

        {!inApp && (
          <section style={S.card}>
            <h2 style={S.h2}>{ar ? "١ — نزّل التطبيق" : "1 — Download the app"}</h2>
            <a style={{ ...S.primary, ...S.linkBtn }} href={EXE_URL}>
              {ar ? "نزّل Ceyo Desktop لويندوز" : "Download Ceyo Desktop for Windows"}
            </a>
            <p style={S.p}>Windows 10/11 · Ceyo Desktop</p>
          </section>
        )}

        <section style={S.card}>
          <h2 style={S.h2}>{ar ? "اعمل كود ربط" : "Create a pairing code"}</h2>
          {signedIn === false ? (
            <>
              <p style={S.p}>{ar ? "سجّل دخولك بحساب Ceyo عشان تعمل كود ربط لكمبيوترك." : "Sign in with your Ceyo account to create a pairing code for your computer."}</p>
              <a style={{ ...S.primary, ...S.linkBtn }} href="/auth?redirect=%2Fcomputer">
                {ar ? "تسجيل الدخول" : "Sign in"}
              </a>
            </>
          ) : pairCode ? (
            <>
              <div style={S.bigCode} dir="ltr">{pairCode}</div>
              <p style={S.p}>{ar ? "صالح ١٠ دقايق — دخّله في مكان الكود فوق من جوه التطبيق على الكمبيوتر." : "Valid 10 minutes — enter it in the code box above, inside the app on the computer."}</p>
              <button type="button" style={S.ghost} disabled={!!busy} onClick={() => void makeCode()}>
                {ar ? "كود جديد" : "New code"}
              </button>
            </>
          ) : (
            <button type="button" style={S.primary} disabled={!!busy || signedIn === null} onClick={() => void makeCode()}>
              {busy === "code" ? "…" : ar ? "اعمل كود" : "Create code"}
            </button>
          )}
        </section>

        {devices.length > 0 && (
          <section style={S.card}>
            <h2 style={S.h2}>{ar ? "الكمبيوترات المتصلة" : "Connected computers"}</h2>
            {devices.map((d) => (
              <div key={d.id} style={S.deviceRow}>
                <span>
                  <strong>{d.name}</strong>
                  <span style={S.deviceSub}>
                    {[d.os, d.last_seen_at ? new Date(d.last_seen_at).toLocaleString() : null].filter(Boolean).join(" · ")}
                  </span>
                </span>
                <button type="button" style={S.ghost} disabled={!!busy} onClick={() => void revoke(d.id)}>
                  {ar ? "افصل" : "Disconnect"}
                </button>
              </div>
            ))}
          </section>
        )}

        <p style={S.foot}>
          {ar ? "كل بوت كمان ليه كمبيوتر سحابي خاص بيه وقت المهمة — ده اختيار إضافي لكمبيوترك الشخصي." : "Each bot also gets its own private cloud computer for tasks — this is the extra option for your own machine."}
        </p>
      </div>
    </main>
  );
}

const S: Record<string, React.CSSProperties> = {
  page: { minHeight: "100dvh", background: "#0a0a0c", color: "#f5f5f4", fontFamily: "system-ui, -apple-system, 'Segoe UI', sans-serif", padding: "56px 20px 80px" },
  wrap: { maxWidth: 640, margin: "0 auto", display: "flex", flexDirection: "column", gap: 20 },
  kicker: { margin: 0, fontSize: 13, letterSpacing: ".12em", textTransform: "uppercase", color: "#a8a29e" },
  h1: { margin: 0, fontSize: 40, lineHeight: 1.15, fontWeight: 700 },
  sub: { margin: 0, fontSize: 17, lineHeight: 1.6, color: "#d6d3d1" },
  card: { background: "#141416", border: "1px solid #26262a", borderRadius: 16, padding: 24, display: "flex", flexDirection: "column", gap: 14 },
  h2: { margin: 0, fontSize: 20, fontWeight: 650 },
  p: { margin: 0, fontSize: 15, lineHeight: 1.6, color: "#d6d3d1" },
  codeRow: { display: "flex", gap: 12, flexWrap: "wrap" },
  codeInput: { flex: "1 1 200px", fontSize: 28, letterSpacing: ".35em", textAlign: "center", padding: "14px 16px", borderRadius: 12, border: "1px solid #3f3f46", background: "#0a0a0c", color: "#fff", outlineOffset: 2 },
  primary: { fontSize: 16, fontWeight: 650, padding: "14px 28px", borderRadius: 999, border: "none", background: "linear-gradient(135deg,#f43f2e,#f97316)", color: "#fff", cursor: "pointer", textAlign: "center" },
  ghost: { fontSize: 15, fontWeight: 600, padding: "10px 20px", borderRadius: 999, border: "1px solid #3f3f46", background: "transparent", color: "#f5f5f4", cursor: "pointer", alignSelf: "flex-start" },
  linkBtn: { textDecoration: "none", alignSelf: "flex-start", display: "inline-block" },
  bigCode: { fontSize: "clamp(28px, 10vw, 44px)", fontWeight: 750, letterSpacing: ".3em", textAlign: "center", padding: "10px 0" },
  note: { borderRadius: 12, padding: "14px 18px", fontSize: 15, lineHeight: 1.6 },
  noteOk: { background: "#052e16", border: "1px solid #166534", color: "#bbf7d0" },
  noteBad: { background: "#2a0a0a", border: "1px solid #7f1d1d", color: "#fecaca" },
  deviceRow: { display: "flex", justifyContent: "space-between", alignItems: "center", gap: 16 },
  deviceSub: { display: "block", fontSize: 13, color: "#a8a29e", marginTop: 2 },
  foot: { margin: 0, fontSize: 14, lineHeight: 1.6, color: "#a8a29e" },
};
