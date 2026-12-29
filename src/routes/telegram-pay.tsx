import { createFileRoute } from "@tanstack/react-router";
import { lazy, Suspense } from "react";
import { isTelegramPaymentHost } from "@/lib/channels/telegramPayments";
const Screen = lazy(() => import("@/components/telegram/TelegramPayments"));
function Page() {
  if (typeof window !== "undefined" && !isTelegramPaymentHost(window.location.hostname))
    return <main style={{ padding: 24, fontFamily: "system-ui" }}>Open this page inside Telegram: @Ceyoai</main>;
  return <Suspense fallback={<main aria-hidden style={{ minHeight: "100dvh" }} />}><Screen /></Suspense>;
}
export const Route = createFileRoute("/telegram-pay")({ ssr: false, component: Page });
