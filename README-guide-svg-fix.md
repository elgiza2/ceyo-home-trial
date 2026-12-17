Fix: guide hero/og SVG 404.
Root: /guides/$slug also matches "<slug>.svg", so page handler received slug with .svg suffix and 404'd.
Fix in src/components/guides/buildGuide.ts: guideResponse delegates .svg slugs to guideImageResponse; guideImageResponse strips suffix defensively. Regression test added.
Publish: unzip over main in Codespaces (compass repo), commit "Fix guide svg route", Lovable Publish, verify https://ceyo.si/guides/best-ai-agent-for-coding-assistance.svg = 200 image/svg+xml and page still 200 text/html.
Verified locally: vitest buildGuide 3/3; vite dev curl svg 200 image/svg+xml, page 200 text/html.
