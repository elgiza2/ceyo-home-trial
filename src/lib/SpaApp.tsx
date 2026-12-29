import { ReportContentProvider } from "@/components/chat/ReportContentSheet";
import { HelmetProvider } from "react-helmet-async";
import { LazyMotion } from "framer-motion";
import App from "@/App";
import { useEffect } from "react";

// Keep `domMax` — the app uses drag/pan/layoutId across sidebars, sheets,
// and chat (see ChatPage, MobilePushShell, MobileBottomSheet, AppSidebar).
// Downgrading to `domAnimation` disables those features silently.
const loadMotionFeatures = () => import("framer-motion").then((m) => m.domMax);

/**
 * Full client-side app tree. Only ever imported dynamically from the "/$"
 * route on the client, so nothing here is evaluated during SSR.
 */
export default function SpaApp() {
  useEffect(() => {
    // Non-first-screen CSS (research/settings-desktop/glass extras) loads
    // on idle so it never delays the chat's first paint.
    const load = () => { void import("@/styles/app-deferred.css"); };
    if (window.requestIdleCallback) {
      const id = window.requestIdleCallback(load, { timeout: 1500 });
      return () => window.cancelIdleCallback(id);
    }
    const t = window.setTimeout(load, 600);
    return () => window.clearTimeout(t);
  }, []);
  return (
    <HelmetProvider>
      <LazyMotion features={loadMotionFeatures} strict={false}>
        <ReportContentProvider><App /></ReportContentProvider>
      </LazyMotion>
    </HelmetProvider>
  );
}
