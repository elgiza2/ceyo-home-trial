# Bot creation: exactly 4 characters, colours change for each (2026-12-17)

Hamza: «ف إنشاء بوت ضيف ال 4 بس بقا وخلي الالوان تتغير لكل واحد عادي»

- Picker now shows exactly 4: classic (cloud) + ceyo (main black) + lavender + aurora.
  heart/ghost/bolt removed from creation; saved bots with those shapes map to classic.
- Bots with no saved look stay classic (no sudden change).
- Colour picker recolours every character normally:
  - classic: body fill = picked hex (existing --look-fill).
  - ceyo: masked screen tint over the black body (default black = unchanged logo).
  - lavender: masked hue tint keeping fluff shading (default lavender = unchanged).
  - aurora: gradient + glows follow picked hex (default blue = original gradient family).
- Selecting a character sets its default colour; then any swatch recolours it.
  Selected thumbnail + big preview show the chosen colour.
- Surfaces without a picked hex (landing/auth/logo) keep original colours unchanged.
- Picker grid forced to 4 columns.

Files: botLooks.ts/.test.ts, HubPanels.tsx (AgentForm picker), HubParts.tsx (pass hex), AgentOrb.tsx/.test.tsx (hex recolour).
Tests: botLooks 4/4 + AgentOrb 10/10 = 14/14. tsc: only 2 pre-existing unrelated errors (selfHealing, config-status).
Publish: extract zip to repo root, Lovable publish, verify signed-in bot creation shows 4 and colour changes each preview.
