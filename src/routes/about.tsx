import { createFileRoute, lazyRouteComponent } from "@tanstack/react-router";
import { companyHead } from "@/pages/company/CompanyRoute";

export const Route = createFileRoute("/about")({
  component: lazyRouteComponent(() => import("@/pages/company/CompanyRoutePage"), "AboutPage"),
  head: () => companyHead("about"),
});
