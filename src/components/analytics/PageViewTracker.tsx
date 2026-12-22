/**
 * @doc Mounts inside the router and records one page view per route change.
 * Deliberately renders nothing and swallows all errors.
 */
import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { closePageView, trackPageView } from "@/lib/analytics/pageViews";
import { track } from "@/lib/observability/client";
import { OBS_EVENTS } from "@/lib/observability/events";

export default function PageViewTracker() {
  const { pathname } = useLocation();

  useEffect(() => {
    void trackPageView(pathname);
    track(OBS_EVENTS.pageView, { path: pathname });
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
