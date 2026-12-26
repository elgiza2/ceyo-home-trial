# Settings icons flicker fix — 26 Dec 2026
Overlay over current main (PR #24). 1 file: src/pages/preview-shell/PreviewShellPage.tsx
Cause: file adds row icons in render, two debounced observers restyle/hide ~40ms later -> appear then vanish.
Fix: bridge applies final icon state synchronously inside render before paint (settings text-only, gift/delete keep icon) + CSS guard. Preview HTML untouched.
Verified: tsc clean, vitest preview-shell 37/37.
Publish: branch from main, overlay files/, PR diff = 1 file, merge, deploy, verify app.ceyo.si settings + subpages phone: no icon flicker.
