# Building and publishing websites (Ceyo)

Use when the user wants a landing page, a small site, a page rebuild, or a
page published with a live link — including fixing copy/prices on an existing
live site.

## Steps
1. Work from the real source when there is one (the site's repo/workspace):
   read the existing page/template and its tests before editing. Preserve the
   site's design, layout and button sizes unless the user explicitly asked for
   a redesign; content and routing fixes come first.
2. Truth rules for copy: prices, features and competitor claims only from
   sources actually opened (official pricing/product pages), dated. Anything
   not verified is not published as fact. Write in the site's target language
   (a global site is English-first unless the user asked otherwise), and apply
   the same wording consistently across pages/templates in scope.
3. Build with the site's own pipeline (`publish_website` for a fresh page, or
   the repo's build for an existing site). Run the project's build and its
   publish guard/tests; a change that breaks the guard does not ship.
4. Landing path for existing production sites: separate branch + pull
   request. Merging/publishing to production needs the user's explicit
   approval of that exact PR/scope. Previews and Draft PRs are the default
   until then.

## Verification gate (before saying "published")
- The live URL returns 200 and serves the new content (check the served asset
  actually changed after deploy — a merged PR alone is not proof).
- Canonical/self links are correct, internal links from related pages point
  to the new pages, navigation/pricing/schema agree with the visible copy, and
  removed wording is gone from both the visible text and the raw HTML where
  it was in scope.
- Counts stated on index pages match the pages that really exist.
- Report the live URL(s) and what you verified; indexing/ranking timing is
  never promised — measurement via Search Console comes after recrawl, and
  submitting for indexing is its own explicit step.

## Quality rules
- No invented prices, testimonials, user numbers or guarantees on the site.
- Spending, buying links/ads, or submitting to directories/Search Console
  are separate approvals, never bundled silently into a publish.
- Keep unrelated pages untouched; if stale copy exists outside the approved
  scope, report it as out-of-scope instead of expanding the change quietly.
