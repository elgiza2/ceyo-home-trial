import { StaticLegalDoc } from "./StaticLegalDoc";
import type { LegalSlug } from "./documents";

/**
 * Public legal page: the static document only, server-rendered and left
 * exactly as rendered. The SPA is deliberately NOT mounted over it — when
 * it was, any app boot/chunk failure replaced the policy text with the
 * app's error screen (live /refund showed "Something went wrong" instead
 * of the refund policy). A legal page must stay readable even when the
 * app cannot boot, so nothing here may import the app shell.
 */
export function legalRouteComponent(slug: LegalSlug) {
  return function LegalRoute() {
    return <StaticLegalDoc slug={slug} />;
  };
}
