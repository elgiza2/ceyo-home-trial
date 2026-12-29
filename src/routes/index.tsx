import { ClientOnly, createFileRoute } from "@tanstack/react-router";
import { Suspense, lazy } from "react";
import { showsLanding, surfaceFor } from "@/config/domains";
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
  if (isApi) return <Suspense fallback={<BootSkeleton />}><DevelopersPage /></Suspense>;
  if (isStartups) return <Suspense fallback={<BootSkeleton />}><StartupsPage /></Suspense>;
  return <Suspense fallback={landing ? <StaticHomeSeo /> : <BootSkeleton />}>{landing ? <CeyoLanding /> : <SpaMount />}</Suspense>;
}

/**
 * Server-rendered home content (h1 + copy + links) so "/" is never an empty
 * app shell for crawlers or first paint, whichever host the proxy presents.
 * The landing host normally gets the full landing HTML from
 * hostRouting.server.ts; this is the belt-and-braces copy for every other
 * path to "/" (web/app duplicates canonicalise to https://ceyo.si/).
 * ClientOnly swaps it for the real landing/app after mount, same pattern as
 * the legal/company pages — no hydration mismatch, no design change.
 */
function StaticHomeSeo() {
  return (
    <main style={{ minHeight: "100dvh", width: "100%", boxSizing: "border-box", background: "#ffffff", color: "#171717", padding: "48px 24px", fontFamily: "'Readex Pro', Cairo, 'Noto Sans Arabic', system-ui, sans-serif" }}>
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
  const page = <StaticHomeSeo />;
  return <ClientOnly fallback={page}><Home /></ClientOnly>;
}

/** B5: a branded skeleton instead of a black screen while the app or landing chunk loads. */
function BootSkeleton() {
  return (
    <div style={{ minHeight: "100dvh", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 20, padding: 24, background: "#0a0a0a", color: "#fff" }}>
      <style>{`@keyframes ceyo-boot-pulse { 0%,100% { opacity: .35 } 50% { opacity: 1 } }`}</style>
      <div style={{ fontSize: 28, fontWeight: 700, letterSpacing: ".02em", animation: "ceyo-boot-pulse 1.6s ease-in-out infinite" }}>Ceyo</div>
      <div style={{ display: "flex", flexDirection: "column", gap: 10, width: "min(100%, 320px)" }}>
        <div style={{ height: 14, borderRadius: 999, background: "#262626", animation: "ceyo-boot-pulse 1.6s ease-in-out infinite" }} />
        <div style={{ height: 14, width: "72%", borderRadius: 999, background: "#262626", animation: "ceyo-boot-pulse 1.6s ease-in-out .2s infinite" }} />
        <div style={{ height: 14, width: "88%", borderRadius: 999, background: "#262626", animation: "ceyo-boot-pulse 1.6s ease-in-out .4s infinite" }} />
      </div>
    </div>
  );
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
