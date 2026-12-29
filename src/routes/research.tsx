import { createFileRoute, lazyRouteComponent } from "@tanstack/react-router";
import { companyHead } from "@/pages/company/CompanyRoute";

export const Route = createFileRoute("/research")({
  component: lazyRouteComponent(() => import("@/pages/company/CompanyRoutePage"), "ResearchPage"),
  head: () => companyHead("research"),
});
