import { createFileRoute, lazyRouteComponent } from "@tanstack/react-router";
import { companyHead } from "@/pages/company/CompanyRoute";

export const Route = createFileRoute("/advisors")({
  component: lazyRouteComponent(() => import("@/pages/company/CompanyRoutePage"), "AdvisorsPage"),
  head: () => companyHead("advisors"),
});
