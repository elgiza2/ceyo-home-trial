# Guides rebuild — full distinct pages (Dec 17)
Hamza rejected the plain templated guides. Now every /guides/<slug> is a complete
standalone page that can rank on its own:
- 8 clean design themes (poster orange brand, ink, paper, mint, lilac, sky, sand, rose),
  assigned per slug; header/nav, poster hero, sticky TOC, article, footer.
- Brand kit: official Ceyo bot (public/brand/ceyo-char.webp, never redrawn) large in the
  hero + CTA band; logo ghost in header. Poster style: bold solid ground, giant type,
  small letter-spaced caption.
- Unique hero image per page at /guides/<slug>.svg (1200x630, bot embedded as data URI
  from botImage.ts so it renders as <img>/og:image), used in-page with caption, as
  og:image/twitter:image, Article schema image, related-page thumbnails, guides index
  cards, and image entries in sitemap.xml.
- 900+ words: what good looks like, give/does/get cards, 5-step workflow, copy-this-brief,
  a week with the bot, tool scorecard table, checklist, honest costs, FAQ, related guides.
- SEO standalone: canonical, robots index/follow max-image-preview:large, Article+FAQ+
  Breadcrumb JSON-LD, unique title/description/image per page. No token numbers, no trial
  claim, Free to start no card, $20/$60/$120 only.

Publish: unzip over repo root in Codespaces on current main, commit
"Guides: full distinct pages with brand images", Lovable Publish.
Verify live: /guides (cards with images), one guide page (hero bot + theme),
/guides/<slug>.svg loads as image, /sitemap.xml contains image:image entries.
Note: og:image is SVG — fine for Google/image search; some social apps prefer PNG.
