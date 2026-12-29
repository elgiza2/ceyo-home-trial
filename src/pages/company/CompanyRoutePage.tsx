import CompanyPage from "./CompanyPages";
import type { CompanySlug } from "./companyMeta";

export function companyRouteComponent(slug: CompanySlug) {
  return function CompanyRoute() {
    return <CompanyPage slug={slug} />;
  };
}
export const AboutPage = companyRouteComponent("about");
export const ResearchPage = companyRouteComponent("research");
export const AdvisorsPage = companyRouteComponent("advisors");
export const NewsPage = companyRouteComponent("news");
export const ContactPage = companyRouteComponent("contact");
