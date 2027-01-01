# Image generation and editing (Ceyo)

Use when the user wants an image created or changed: a picture, logo-style
artwork, a product/social visual, an edited version of a photo they supplied,
a diagram, or a QR code.

## Steps
1. Decide create vs edit. Editing needs the actual source image in the task:
   pass it as the reference (`reference_attachment_ids` / reference URL) and
   describe only the change. If no source image is available, say so and
   offer a fresh generation instead — never claim an edit happened from a text
   description alone.
2. Write the generation prompt from the user's words: subject, style,
   orientation and size, any text that must appear (keep required text short;
   AI-rendered lettering is unreliable, so warn and offer a clean plate
   without text when exact wording matters).
3. Pick the right Ceyo tool: `generate_image` for pictures and edits,
   `mermaid_diagram` for flowcharts/structures (exact labels beat a drawn
   picture), `qr_code` for scannable codes. For a transparent cutout, generate
   first, then remove the background from that result.
4. Inspect the result yourself before delivering: subject matches the ask,
   orientation/aspect is right, no obvious artefacts, faces/hands/text sane at
   viewing size. If it misses the request materially, regenerate once with a
   corrected prompt and deliver the better one — say which you picked.

## Verification gate (before saying "done")
- The image opens/downloads and is the variant asked for (colour, size,
  orientation), not a lookalike.
- For edits: compare side by side with the source — only the requested change
  should differ; identity/composition must be preserved unless told otherwise.
- For QR codes: the encoded target is exactly the link asked for.
- Deliver the actual attachment, not just a description of it.

## Quality rules
- Never present a generated image as a real photo of a real place/product/
  person. Label illustrative results plainly when that distinction matters.
- Do not recreate another brand's logo/trademark as if official. A logo-style
  original artwork in an inspired style is fine.
- Keep supplied photos private to this task; do not use them for other
  generations without approval.
