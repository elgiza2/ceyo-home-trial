# android/ in this worktree is partial — canonical source is elsewhere

This directory holds only `app/build.gradle`, `app/google-services.json`
and the assistant bridge Java file. It has **no AndroidManifest.xml,
MainActivity, or res/** and cannot build an APK by itself.

Canonical Android source: `~/workspace/ceyo-android/`
- `native-apk/AndroidManifest.xml` + `native-apk/src/...` are the
  single source of truth; `sync-sources.sh` propagates them to the
  Capacitor copy (`android/`) and the Gradle build (`app-gradle/`).
  Edit the canonical files, never the generated `app-gradle` manifest
  (a hand-edit there is lost on the next sync).
- Deep links: `ceyo://` + https ceyo.si / app.ceyo.si / web.ceyo.si,
  `autoVerify="false"` until `/.well-known/assetlinks.json` is
  published on those hosts with the real signing cert fingerprint —
  do not flip autoVerify before that, and never invent a fingerprint.
- The Capacitor copy's manifest in ceyo-android is older (broader
  permissions, Dec 14) than the canonical lean manifest; build from
  app-gradle/native-apk, not from that copy, until it is re-synced.
- Version (22 Dec 2026): `app/build.gradle` here is synced to the latest
  known source, **1.7.13 / versionCode 57** (`ceyo-android/app-gradle`),
  up from the stale 1.3.1 / 14. Last shipped APK was 1.7.11 / 55.
  `capacitor.config.ts` carries no version. No APK was built from this
  worktree for the sync — it cannot build one (see above).
