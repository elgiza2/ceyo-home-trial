# Guides: distinct clean design per page + motion
Publish: unzip over main in Codespaces (elgiza2/cosmic-momentum-compass), commit
`Guides: distinct design per page with motion`, Lovable -> Publish changes.
Verify live: open 3 guide pages (e.g. /guides/free-ai-agent-for-website-building
and its neighbours) — each has a different layout/theme/pattern (data-design
attribute on <body> is unique per page), hero animates in, bot floats, sections
reveal on scroll, reduced-motion disables it. Guide .svg posters still 200.
Note: worktree buildGuide.ts already contains the SVG-route fix; if main moved,
apply only the guideDesign/CSS/shell-class changes.
