/** Deleted Dec 27, 2026 (Hamza: two Settings pages — delete the new
 * one). The old approved Settings list in the preview shell is the
 * only Settings page. This stub exists only so stale imports/prefetch
 * land on that one page instead of resurrecting the duplicate. Real
 * checkout lives in PlansPage. */
import { Navigate } from "react-router-dom";

export default function CeyoSettings() {
  return <Navigate to="/settings" replace />;
}
