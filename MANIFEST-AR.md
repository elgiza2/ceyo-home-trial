# Speed root fix — 27 Dec 2026
Overlay over current main INCLUDING icons rootfix (PreviewShellPage here already contains it; publish this INSTEAD of icons zip if that not yet merged, or over it — same file superset).
3 files: src/pages/preview-shell/PreviewShellPage.tsx, src/pages/welcome/FirstOpenGate.tsx, src/pages/welcome/previewHtml.ts (new)
Measured root cause: Hamza preview file 2.4MB (91 inline PNGs, gzip 1.25MB) was imported ?raw into JS: client chunks FirstOpenGate 2,443kB + ceyo-full-preview 2,440kB — every load downloaded/parsed ~2.4MB JS string before paint, no caching benefit.
Fix: ?url static asset + fetch once, module-cached; CDN compressed + immutable hashed cache. Preview bytes identical md5 ab195a83, signup untouched.
Measured after: FirstOpenGate chunk 3.4kB, PreviewShellPage 158kB (gzip 48kB), preview one cached .html asset. Repeat visits: zero preview download.
Verified: build ok, vitest 33/33.
Publish: branch main, overlay files/, PR diff 3 files, merge deploy, verify app.ceyo.si load time + settings icons no flicker.
