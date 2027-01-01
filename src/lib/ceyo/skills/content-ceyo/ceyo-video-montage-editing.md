# Video montage and editing (Ceyo)

Use when the user wants a video actually made or edited: a montage of their
clips, a short promo/reel, captions, a voiceover, a motion/graphic video, or a
finished file to download — in Arabic or English.

## Steps
1. Inspect the sources before promising anything: `analyze_media` /
   `inspect_media` for duration, resolution, orientation and audio; look at
   frames you can actually see. If the user gave no footage, say so and use
   `search_stock_media` only when stock is acceptable, or `render_html_video`
   / `create_motion_video` for graphic scenes built from scratch.
2. Pin the essentials in one line before rendering: platform and aspect ratio
   (9:16 reels/TikTok, 16:9 YouTube, 1:1 feed), target length, language of any
   on-screen text or voiceover, and what must appear (logo, offer, CTA link).
   Ask only when one of these is truly missing and changes the render.
3. Pick the Ceyo tool that matches the job — never claim a tool you were not
   given: `create_video_montage` for editing supplied clips together,
   `make_promo_video` for a short product promo, `create_full_video` for a
   longer structured video, `create_motion_video` for animated graphics,
   `render_html_video` for HTML/CSS animated scenes, `create_voiceover` for
   narration, `transcribe_words` for captions/subtitles timed to real speech.
   For a specialised workflow also `find_skills` then `load_skill` the best
   imported playbook, and map its steps to these Ceyo equivalents.
4. Build captions/text from the real transcript (`transcribe_words`), check
   spelling in the request's language, and keep Arabic text right-to-left and
   readable on a phone. Never invent dialogue, prices, or claims that were not
   in the user's material.
5. Render once with the agreed settings. Do not re-render blindly on failure:
   read the error, fix the named cause (missing clip, bad codec, too long),
   then retry once.

## Verification gate (before saying "done")
- Confirm the delivered file really exists and downloads.
- Probe it: duration and resolution match what was asked (e.g. 5s 1920x1080
  is a pass only if that is what was requested).
- Check the in-chat preview loads. If the download verifies but the preview
  fails to load, report exactly that split — file sound, preview broken — do
  not hide it and do not call the whole job failed.
- Sample-check content: opening frames, caption timing, audio present where
  promised. A black or silent render is a failure, not a delivery.

## Quality rules
- Deliver the file itself plus a one-line summary: length, format, size/aspect
  and where it is used. "I made a video" with no file is not done.
- Keep the user's supplied footage private to this task; do not reuse it in
  other jobs or send it anywhere without explicit approval.
- Publishing/posting the video anywhere public needs the user's explicit
  approval first; rendering a file for download does not.
