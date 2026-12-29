import { getRouteApi } from "@tanstack/react-router";
import { StaticDocsDoc } from "./StaticDocsDoc";
import { findDoc } from "./catalogue";

export function docsRouteComponent(slug: string | undefined) {
  return function DocsRoute() {
    return <StaticDocsDoc doc={findDoc(slug)} />;
  };
}
export const DocsIndexPage = docsRouteComponent(undefined);
export function DocsSlugPage() {
  const { slug } = getRouteApi("/docs/$slug").useParams();
  return <StaticDocsDoc doc={findDoc(slug)} />;
}
