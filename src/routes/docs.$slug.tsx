import { createFileRoute } from "@tanstack/react-router";
import { docsHead, docsRouteComponent } from "@/pages/docs/DocsRoute";
export const Route = createFileRoute("/docs/$slug")({
  component: function DocsSlugRoute() {
    const { slug } = Route.useParams();
    const Component = docsRouteComponent(slug);
    return <Component />;
  },
  head: ({ params }) => docsHead(params.slug),
});
