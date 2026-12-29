import { ClientOnly, createFileRoute } from "@tanstack/react-router";
import { Suspense, lazy } from "react";
import { showsLanding, surfaceFor } from "@/config/domains";
import { BootShell } from "@/components/common/BootShell";
const DevelopersPage = lazy(() => import("./developers").then((m) => ({ default: m.DevelopersPage })));
const StartupsPage = lazy(() => import("./startups").then((m) => ({ default: m.StartupsPage })));

// Landing domains (ceyo.si, ceyo.app) show the landing page; every other host
// is the Ceyo app. Both are lazy so the landing never downloads the app boot.
const isLanding = typeof window !== "undefined" && showsLanding(window.location.host, window.location.search);
// Start the app download as soon as this route loads, exactly like a static import.
const isApi = typeof window !== "undefined" && surfaceFor(window.location.host) === "api";
const isStartups = typeof window !== "undefined" && surfaceFor(window.location.host) === "startups";
const spaModule = typeof window !== "undefined" && !isLanding && !isApi && !isStartups ? import("@/lib/spaMount") : null;
const SpaMount = lazy(() => (spaModule ?? import("@/lib/spaMount")).then((m) => ({ default: m.SpaMount })));
// Same early start for the landing chunk so the website paints one round-trip sooner.
const landingModule = isLanding ? import("@/components/landing/CeyoLanding") : null;
const CeyoLanding = lazy(() => landingModule ?? import("@/components/landing/CeyoLanding"));

function Home() {
  const landing = isLanding;
  if (isApi) return <Suspense fallback={<BootShell />}><DevelopersPage /></Suspense>;
  if (isStartups) return <Suspense fallback={<BootShell />}><StartupsPage /></Suspense>;
  return <Suspense fallback={landing ? <StaticHomeSeo /> : <BootShell />}>{landing ? <CeyoLanding /> : <SpaMount />}</Suspense>;
}

/**
 * Landing-preview first paint only (?landing=1 on a preview host). The real
 * landing host gets full server HTML from hostRouting.server.ts and never
 * reaches this route; every app/review host must paint the chat BootShell
 * instead — painting this SEO copy there showed users a black text page
 * (owner screenshot, Dec 29) whenever the app chunk was slow to mount.
 */
function StaticHomeSeo() {
  return (
    <main className="static-home" style={{ minHeight: "100dvh", width: "100%", boxSizing: "border-box", background: "#ffffff", color: "#171717", padding: "48px 24px", fontFamily: "'Readex Pro', Cairo, 'Noto Sans Arabic', system-ui, sans-serif" }}>
     <div style={{ maxWidth: 1120, margin: "0 auto" }}>
      <h1 style={{ fontSize: "clamp(34px, 6vw, 64px)", lineHeight: 1.08, margin: "0 0 18px", fontWeight: 650, letterSpacing: "-.02em" }}>Fire your chatbot. Hire a crew.</h1>
      <p style={{ fontSize: 18, lineHeight: 1.65, color: "#5f5f5f", maxWidth: 720 }}>
        Ceyo gives you a team of personal AI bots working in a cloud workspace to research, code,
        browse and finish whole projects, with app connections you approve and voice in the app.
        Free to start, no card.
      </p>
      <p style={{ fontSize: 16, lineHeight: 1.65, color: "#5f5f5f", maxWidth: 720 }}>
        Monthly intro pricing: Plus $1/$2/$6, Pro $5/$10/$18, Ultra $10/$20/$36 for months one to three, then the
        regular price from month four: Plus $20, Pro $60, Ultra $120 a month. In Egypt, plans
        are EGP 350/1,050/2,100 a month for Plus/Pro/Ultra from month four, with the intro months charged at the EGP equivalent. Cancel anytime.
      </p>
      <nav aria-label="Ceyo" style={{ display: "flex", flexWrap: "wrap", gap: "10px 18px", marginTop: 28, fontSize: 15 }}>
        <a style={{ color: "#171717", textDecoration: "underline", textUnderlineOffset: 3 }} href="https://web.ceyo.si/welcome">Start with Ceyo</a>
        <a style={{ color: "#171717", textDecoration: "underline", textUnderlineOffset: 3 }} href="/pricing">Pricing</a>
        <a style={{ color: "#171717", textDecoration: "underline", textUnderlineOffset: 3 }} href="/docs">Docs</a>
        <a style={{ color: "#171717", textDecoration: "underline", textUnderlineOffset: 3 }} href="/en">English</a>
        <a style={{ color: "#171717", textDecoration: "underline", textUnderlineOffset: 3 }} href="/ar" lang="ar">العربية</a>
        <a style={{ color: "#171717", textDecoration: "underline", textUnderlineOffset: 3 }} href="/about">About</a>
        <a style={{ color: "#171717", textDecoration: "underline", textUnderlineOffset: 3 }} href="/refund">Refund policy</a>
      </nav>
     </div>
    </main>
  );
}

function HomeRoute() {
  // SSR + pre-mount paint is the chat frame on every host that reaches this
  // route (app, web, review, telegram). Landing hosts are served full HTML
  // by hostRouting.server.ts before the router, so no SEO copy is lost.
  return <ClientOnly fallback={<BootShell />}><Home /></ClientOnly>;
}

export const Route = createFileRoute("/")({
  component: HomeRoute,
  head: () => ({
    meta: [
      { title: "Ceyo — Personal AI Bots That Do Whole Projects" },
      {
        name: "description",
        content:
          "Ceyo personal bots work on complete projects in a cloud workspace, with specialist teams, app connections you approve and voice in the app. Free to start, no card; monthly intro pricing: Plus $1/$2/$6, Pro $5/$10/$18, Ultra $10/$20/$36 for months one to three, then the regular price from month four.",
      },
      { property: "og:title", content: "Ceyo — Personal AI Bots That Do Whole Projects" },
      {
        property: "og:description",
        content:
          "Build a specialist team for complete projects with Ceyo. Explore its cloud workspace, app connections you approve, voice in the app and paid plans.",
      },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://ceyo.si/" },
      { property: "og:image", content: "https://ceyo.si/og-image.jpg" },
      { property: "og:image:width", content: "1200" },
      { property: "og:image:height", content: "630" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:image", content: "https://ceyo.si/og-image.jpg" },
      { name: "twitter:title", content: "Ceyo — Personal AI Bots That Do Whole Projects" },
      {
        name: "twitter:description",
        content:
          "Build a specialist team for complete projects with Ceyo. Explore its cloud workspace, app connections you approve, voice in the app and paid plans.",
      },
    ],
    links: [
      { rel: "canonical", href: "https://ceyo.si/" },
      { rel: "alternate", hrefLang: "en", href: "https://ceyo.si/en" },
      { rel: "alternate", hrefLang: "ar", href: "https://ceyo.si/ar" },
      { rel: "alternate", hrefLang: "x-default", href: "https://ceyo.si/" },
    ],
  }),
});
