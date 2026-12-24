# Ceyo — HTTPS/SEO جاهزية + خطة دفع $1 — 24 ديسمبر 2026
- `evidence/LIVE-RECHECK-2026-12-24-1300.md` — جدول pass/fail حي (curl ~13:00 القاهرة).
- `cloudflare/ceyo-edge-worker.js` — Worker جاهز: www→apex https خطوة واحدة، http→https،
  web noindex header + robots Disallow + sitemap 404، حفظ x-forwarded-host/-proto.
  اختبارات: `node cloudflare/ceyo-edge-worker.test.mjs` → 13/13 ناجح.
- `cloudflare/DASHBOARD-STEPS.md` — خطوات النشر بالظبط (حساب elgizapaypal@gmail.com، المشغّل يسجل بنفسه) + rollback + قرار booking.
- `FRONTDESK-SHODI-PUBLISH-CHECKLIST.md` — نشر إصلاحات frontdesk/shodi الجاهزة في ../ceyo-all-fixes-dec24/.
- `PAYMENT-1USD-TEST-PLAN.md` — خطة دفع $1 (~54 EGP خطوة 1) لموافقة حمزة. مفيش دفع اتعمل.
- `READINESS-GO-NO-GO.md` — الحكم: NO-GO لصرف كبير؛ بوابات GO السبعة.
- `SHA256SUMS.txt` — بصمات الملفات.
مفيش حاجة اتنشرت ولا اتدفعت من هنا؛ النشر والدفع خطوات مشغّل/حمزة.
