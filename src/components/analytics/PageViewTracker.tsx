/**
 * @doc Mounts inside the router and records one page view per route change.
 * Deliberately renders nothing and swallows all errors.
 */
import { useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";
import { closePageView, trackPageView } from "@/lib/analytics/pageViews";
import { track } from "@/lib/observability/client";
import { OBS_EVENTS } from "@/lib/observability/events";

export default function PageViewTracker() {
  const { pathname } = useLocation();
  const first = useRef(true);

  useEffect(() => {
    void trackPageView(pathname);
    track(OBS_EVENTS.pageView, { path: pathname });
    // Meta/TikTok base pixels fire PageView only on document load; SPA
    // navigations were invisible to them. Skip the first (load) view.
    if (first.current) first.current = false;
    else {
      try { (window as unknown as { fbq?: (...a: unknown[]) => void }).fbq?.("track", "PageView"); } catch { /* ignore */ }
      try { (window as unknown as { ttq?: { page?: () => void } }).ttq?.page?.(); } catch { /* ignore */ }
    }
    const onHide = () => {
      if (document.visibilityState === "hidden") void closePageView();
    };
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", closePageView);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", closePageView);
    };
  }, [pathname]);

  return null;
}
