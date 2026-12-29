import { createFileRoute, lazyRouteComponent } from "@tanstack/react-router";
import { companyHead } from "@/pages/company/CompanyRoute";

export const Route = createFileRoute("/news")({
  component: lazyRouteComponent(() => import("@/pages/company/CompanyRoutePage"), "NewsPage"),
  head: () => companyHead("news"),
});
