# Switches + full pages fix — 26 Dec 2026
Overlay over current main (PR #24; superset of settings-icons fix). 1 file: src/pages/preview-shell/PreviewShellPage.tsx
Switches: file's late CSS shrank off-knob to 15px while on-knob stayed 25px (broken look). Bridge now pins knob 25x25 both states, left 3px off / 21px on, in both CSS injections. Track 49.5x30 unchanged.
Full pages: create/edit Bot were still popup sheets. Now SCREENS.createBot/editBot full pages reusing sheetCreate body under page head + Back; openSheet('create'/'edit') navs there; submit returns via back(). Settings/subs already full pages.
Preview HTML + signup untouched.
Verified: vitest preview-shell 37/37.
Publish: branch from main, overlay files/, PR diff = 1 file, merge, deploy, verify app.ceyo.si phone: switches on/off same knob size and flip/save; New Bot + Edit Bot open full page, back works, save returns.
