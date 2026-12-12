/** @doc Confirm linking a WhatsApp number to the signed-in Ceyo account. */
import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Check, Loader2, MessageCircle } from "lucide-react";
import { confirmWhatsAppChannel } from "@/lib/channels/whatsapp.functions";

export default function WhatsAppLinkPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const code = params.get("code") ?? "";
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(code ? null : "اللينك ناقص أو مش صالح. ابعت رسالة واتساب لسيو وخد لينك جديد.");

  const confirm = async () => {
    setBusy(true); setError(null);
    try {
      const r = await confirmWhatsAppChannel({ data: { code } });
      setDone(r.phone);
    } catch (e) {
      setError(e instanceof Error ? e.message : "مقدرناش نربط الرقم. جرّب لينك جديد.");
    } finally { setBusy(false); }
  };

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col items-center justify-center gap-5 px-6 text-center">
      <MessageCircle className="h-12 w-12 text-[#ec4899]" />
      <h1 className="text-2xl font-bold">ربط واتساب بحسابك في Ceyo</h1>
      {done ? (
        <>
          <p className="flex items-center gap-2 text-base"><Check className="h-5 w-5 text-[#ec4899]" /> اتربط الرقم {done} ✅</p>
          <p className="text-sm opacity-80">كلّم سيو على واتساب دلوقتي، ورسايلك هتروح لشات البوت الأساسي هنا في حسابك.</p>
          <Button onClick={() => navigate("/")}>افتح سيو</Button>
        </>
      ) : (
        <>
          <p className="text-sm opacity-80">بالضغط على تأكيد، رقم الواتساب اللي بعتلك اللينك هيتربط بحسابك ده، وسيو هيرد عليك هناك من البوت الأساسي بتاعك.</p>
          {error && <p className="text-sm text-red-500">{error}</p>}
          <Button disabled={busy || !code} onClick={confirm}>
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null} تأكيد الربط
          </Button>
        </>
      )}
    </main>
  );
}
