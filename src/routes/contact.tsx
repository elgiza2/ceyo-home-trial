import { createFileRoute, lazyRouteComponent } from "@tanstack/react-router";
import { companyHead } from "@/pages/company/CompanyRoute";

export const Route = createFileRoute("/contact")({
  component: lazyRouteComponent(() => import("@/pages/company/CompanyRoutePage"), "ContactPage"),
  head: () => companyHead("contact"),
});
