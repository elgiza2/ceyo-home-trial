# Ceyo — current work and verification

## Email infrastructure (Dec 17)
- `notify.ceyo.si` is active and linked to the project. Transactional delivery uses the managed email API with the existing secret-pool fallback and Ceyo branding.
- Existing transactional and authentication templates are preserved. Server-only environment loading, email dependency resolution and `/lovable/*` middleware passthrough are configured.
- Verification: automatic build OK; 6 focused email/configuration tests pass; all 5 transactional previews return ready; the signup authentication preview renders; an unauthenticated preview request returns 401. No real external email was sent.
- Remaining live check: publish, then send one real test email and inspect delivery in More → Emails.

# Ceyo Startups — Grass design (Dec 17)

Original grass-hills design for startups.ceyo.si only, inspired by the
reference concept (blue hero, dashboard rising behind cursor-driven
grass, navy use-case cards). No reference text, logos or assets copied:
grass is drawn procedurally on canvas, all copy is Ceyo startups copy
($150,000 API credits + annual subscription).

Changed: src/routes/startups.tsx only. Registration, Apply, Dashboard,
Program and FAQ logic unchanged. No links to ceyo.si or web.ceyo.si.

Publish: extract on main, Lovable publish, verify startups.ceyo.si hero,
grass leaning with cursor, tabs, register/apply/dashboard.
