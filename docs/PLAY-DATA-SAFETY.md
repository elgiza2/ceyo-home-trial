# Google Play Data safety — Ceyo (si.ceyo.app), ready to enter in Play Console

Audited against the website/app code on 15 Dec 2026. Enter exactly this;
re-audit before submitting if features change. Privacy policy:
https://ceyo.si/privacy · Account deletion: https://ceyo.si/delete-account

## Overview answers
- Does your app collect or share any of the required user data types? **Yes**
- Is all user data encrypted in transit? **Yes** (HTTPS/TLS everywhere)
- Can users request that their data be deleted? **Yes** —
  https://ceyo.si/delete-account (in-app: Settings → Delete Account)

## Data types — collected, linked to the user, not used for tracking
| Type | Collected | Shared | Purpose | Optional? |
|---|---|---|---|---|
| Name | Yes | No | Account management, app functionality | No (account) |
| Email address | Yes | No | Account management, app functionality | No (account) |
| User IDs | Yes | No | Account management, app functionality | No |
| Purchase history | Yes | No | App functionality (subscription state; payment itself is processed by Google Play in-app) | No for paid plans |
| Messages / other user-generated content (chats, prompts, memories) | Yes | Yes — sent to AI model providers to generate replies | App functionality | No (core feature) |
| Photos and videos (uploads + generated media) | Yes | Yes — AI providers when the user asks to create/edit | App functionality | Yes |
| Files and docs (uploads, generated documents) | Yes | Yes — AI providers for the requested task | App functionality | Yes |
| Voice or sound recordings (voice calls / dictation) | Yes | Yes — speech/voice providers during calls | App functionality | Yes |
| Approximate + precise location | Yes, only when the user grants the permission | No | App functionality (location-aware answers) | Yes |
| Crash logs + diagnostics | Yes | Yes — Sentry error reporting | App functionality, analytics (stability) | No |
| App interactions | Yes | No | Analytics, app functionality | No |

Notes that keep this truthful:
- No advertising ID, no SMS/call-log/contacts collection in the Android
  manifest, no background location. Contacts picker (web Contact Picker)
  is user-selected only and not uploaded by the app itself.
- Card details are never collected by Ceyo: in-app purchases use Google
  Play Billing only; web checkout is outside the Play build.
- "Shared" above = transferred to service providers (AI/voice models,
  Sentry) to run the feature the user asked for, not sold and not for ads.
- Meta Pixel purchase measurement runs on the web only; it is disabled
  inside the Android app.

## Foreground service / sensitive permission declarations
- **Microphone FGS** (`FOREGROUND_SERVICE_MICROPHONE`, `RECORD_AUDIO`):
  live voice calls and the voice assistant keep working with the screen
  off / app in background; a promoted ongoing notification with End/Retry
  is shown for the whole call. User-initiated only.
- **Data-sync FGS** (`FOREGROUND_SERVICE_DATA_SYNC`): agent tasks the user
  started keep running and report progress in an ongoing notification
  (Work + step + timer, Stop action) until done.
- **Media-projection FGS type** is declared for screen-share during calls
  the user starts; capture begins only after the system consent dialog.
- **Default digital assistant** (VoiceInteractionService): Ceyo can be
  chosen as the device assistant; invocation opens the clean assistant
  panel / dynamic-island live update, touch passes through otherwise.
- **Promoted notifications** (`POST_PROMOTED_NOTIFICATIONS`): call and
  agent-work live updates in the status chip / Now Bar.
- **Camera / location / Bluetooth / biometric**: requested in context
  only (photo input, location-aware answers, nearby devices, app lock);
  notifications are the only permission asked on first launch. No battery
  exemption, no overlay, no accessibility service in the Play build.
- **Boot completed / wake lock**: restore scheduled agent work and keep
  an active call/task alive; no background location or tracking.

## Play Billing (subscriptions in the Play build)
Product IDs already in code (`src/lib/payments/plans.ts`):
`ceyo_plus_monthly` $20, `ceyo_pro_monthly` $60, `ceyo_ultra_monthly`
$120, yearly `ceyo_plus_yearly` $199, `ceyo_pro_yearly` $599,
`ceyo_ultra_yearly` $999; gift one-time `ceyo_gift_<tier>_<interval>`.
These products/offers must exist and be ACTIVE in Play Console before
the build can sell; the app shows Google Play's own sheet and price.
