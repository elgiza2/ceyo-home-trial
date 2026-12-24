# Ceyo — OTP/SMTP + التحمل والتنبيهات (24 ديسمبر 2026)

**الحكم للّين ده: NO-GO لصرف إعلانات لحد ما خطوات المشغّل تحت تتنفذ ويعدّي اختبار OTP حقيقي.**
الكود جاهز ومتختبر؛ اللي ناقص تفعيل حي (SMTP + حدود + تنبيه + مراقب) وده محتاج متصفح/مفاتيح مشغّل، وماتعملش هنا عمدًا (لا نشر، لا دفع، لا تغيير إنتاجي، لا أسرار).

**طريقة التطبيق:** overlay على repo بعد حزمة `ceyo-all-fixes-dec24` (أو فوقها في نفس النشر المجمع).
تنبيه ترتيب: `src/pages/auth/AuthPage.tsx` هنا مبني على نسخة الـworktree الأحدث (24 ديسمبر 06:41 UTC، فيها حماية double-submit وحد محاولات OTP) — **يكسب على نسخة الـall-fixes الأقدم**، ما ترجعش لنسخة الـzip بعده.
`src/lib/api/apiGuard.ts` منقول زي ما هو من all-fixes (burst limit) عشان الحزمة دي تقف لوحدها لو الـall-fixes ما اتطبقش.

## اللي كان جاهز قبل كده (مش جديد هنا)
- سكربت Resend SMTP الأساسي + رفع `rate_limit_email_sent` لـ2000/ساعة (scale 6/8).
- Chat burst limit: مجاني 30/5د، مدفوع 120/5د قبل أي provider call (`apiGuard.checkUserRateLimit` + ceyo-chat).
- `alert.server.ts` (Telegram/webhook، throttle 5د) مربوط بفشل Kashier webhook، و`/api/public/health`.
- AuthPage: countdown إعادة إرسال 60ث، حد محاولات تحقق 5/دقيقة client-side، double-submit guards.
- SPF سليم وDKIM بتاع Resend منشور (حسب scale 6/8؛ إعادة الفحص تحت — الـDNS من بيئة الفحص دي كان REFUSED فما اتأكدش حي هنا).

## اللي اتصلح جديد في الحزمة دي
1. **سكربت Resend v2** (`scripts/resend-auth-config.mjs` + اختبارات 8/8):
   - `--check` قراءة فقط: بيطبع الإعداد الحي الحالي (حقول آمنة بس، عمره ما بيطبع pass/secret) — أول خطوة قبل أي تغيير.
   - `--dry-run`: تحقق من الـenv وطبع الخطة من غير ما يلمس حاجة.
   - تحقق صارم: مفتاح `re_` من غير مسافات، مرسل `@ceyo.si` واحد بس، حدود أعداد صحيحة في نطاقات.
   - **بوابة كوتة**: إيميلات/ساعة >100 بيرفض من غير `CEYO_AUTH_EMAIL_QUOTA_CONFIRMED=1` (خطة Resend المجانية ~100 إيميل/يوم؛ 2000/ساعة ضدها بيموت في نص الحملة في صمت).
   - بيظبط كمان: `mailer_otp_exp=600` (10د بدل لحد 24ساعة)، `mailer_otp_length=6`، `smtp_max_frequency=60`، وحدود IP: `rate_limit_otp=300/5د` (الافتراضي 30 بيكسر NAT شركات المحمول في مصر تحت ترافيك إعلانات)، `rate_limit_verify=150/5د`، `rate_limit_token_refresh=450/5د`.
   - Read-back بيتحقق من **كل** حقل اتظبط (القديم ما كانش بيتحقق من حد الإيميلات نفسه — وهو أهم حقل).
   - Turnstile server-side ما بيتلمسش إلا بثلاثة مفاتيح صريحة (تحت).
2. **Turnstile readiness** (`src/lib/auth/turnstile.ts` + اختبارات 4/4): fail-open من غير `VITE_TURNSTILE_SITE_KEY` (السلوك الحالي بالحرف)، وبيه كل محاولة auth بتاخد token جديد single-use. مربوط في AuthPage (OTP/resend/signup/password وكل fallbacks)، وsiteAuth، وAppSumo signup/signin. مفيش تغيير تصميم (widget interaction-only عند الحاجة بس).
3. **أخطاء OTP مفهومة** (`authI18n` + siteAuth): rate-limit/expired/captcha برسائل عربي/إنجليزي بدل raw English؛ siteAuth: cooldown بس عند النجاح أو rate-limit (كان بيقفل 60ث حتى لو الإيميل غلط)، وزر Resend بعد انتهاء الكود من غير reload.
4. **Alert ما بيصمتش بعد فشل**: فشل التسليم بيقفل 60ث بس (كان بيختم throttle الـ5د قبل الإرسال، فبلip شبكة واحد يصمّت التنبيه طول العطل). + `scripts/alert-test.mjs` لإثبات التوصيل بتنبيه واحد.
5. **Health أرخص وأسرع فشلًا**: قراءة صف واحد بدل exact-count scan على profiles كل دقيقة، سقف 3ث، دعم HEAD، وكلمة `"alerting":true` للمراقب بالكلمة المفتاحية.
6. **Cost guard / kill-switch** (`src/lib/ceyo/costGuard.ts` + اختبارات 3/3) مربوط في ceyo-chat: `CEYO_FREE_CHAT_PAUSED=1` / `CEYO_CHAT_PAUSED_ALL=1` وburst قابل للظبط بالـenv — فرامل من غير تغيير كود. **حد المجاني 500k/يوم ما اتغيرش** (قرار حمزة، تحت).
7. `supabase/config.toml`: تثبيت القيم المقصودة (rate limits + OTP) كسجل؛ التفعيل الحي بالسكربت مش بالملف.

## اختبارات اتعملت هنا
- `node --test scripts/resend-auth-config.test.mjs` — **8/8**.
- Scratch = worktree + all-fixes + الحزمة دي، vitest مركز: turnstile 4 + costGuard 3 + alert 4 + AuthPage 3 + AppSumo 11 = **25/25**.
- `tsc --noEmit` كامل على الـscratch: خطأ واحد بس `CeyoSettings.tsx:1329` — ملف من all-fixes مش ملموس هنا (متحقق byte-identical)، مش من الحزمة دي.
- `--dry-run` بمفتاح dummy: الخطة صحيحة، ومفيش سر اتطبع. `--check`/التفعيل الحقيقي **ما اتشغلوش** (محتاجين مفاتيح مشغّل).

## خطوات المشغّل بالترتيب (متصفح/مفاتيح — بره الحزمة دي)
1. **انشر الكود الأول** (النشر المجمع) من غير أي env جديد — كله fail-open/آمن افتراضيًا.
2. **Resend**: اتأكد دومين ceyo.si Verified، وشوف **خطة/كوتة Resend الحالية** (يوم/شهر). لو مجانية (~100/يوم) فدي بوابة صرف: يا ترقية خطة (قرار/صرف حمزة) يا حملة صغيرة على قد الكوتة. اعمل API key مخصص Sending بس.
3. **شوف الحي قبل ما تغيّر**: `CEYO_SUPABASE_MANAGEMENT_TOKEN=… node scripts/resend-auth-config.mjs --check` واحفظ الناتج (هو الـrollback reference).
4. **فعّل**: `RESEND_API_KEY=… CEYO_SUPABASE_MANAGEMENT_TOKEN=… CEYO_AUTH_EMAIL_QUOTA_CONFIRMED=1 node scripts/resend-auth-config.mjs`
   (أو يدوي من Dashboard → Authentication → Emails → SMTP Settings: Host `smtp.resend.com`، Port `465`، Username `resend`، Password = مفتاح Resend، Sender `hello@ceyo.si`، Sender name `Ceyo`، Minimum interval `60`؛ وبعدين Authentication → Rate Limits: emails/hour وحدود IP زي أرقام السكربت فوق — اليدوي من الـdashboard بيخلي حد الإيميل 30/ساعة افتراضيًا، لازم يترفع يدويًا.)
5. **قوالب الإيميل**: Dashboard → Authentication → Emails → Templates: قالب Magic Link وConfirm signup لازم فيهم `{{ .Token }}` (الكود اللي بيكتبه المستخدم)، مش لينك بس. من غيرها الـOTP بيبقى لينك ومفيش كود يدخل.
6. **DNS** (Cloudflare): اتأكد SPF بيضم Resend، و`resend._domainkey` DKIM منشور، وDMARC: حاليًا `p=none` (مراقبة بس) — بعد أسبوع مراقبة من غير مشاكل ارفعه `p=quarantine; rua=mailto:hello@ceyo.si`. أوامر فحص: `dig +short TXT ceyo.si` / `dig +short TXT resend._domainkey.ceyo.si` / `dig +short TXT _dmarc.ceyo.si`.
7. **اختبار OTP حقيقي** (إلزامي، بحساب جديد تمامًا وإيميل بره فريق المشروع): تسجيل جديد → الكود يوصل inbox (مش spam) من `hello@ceyo.si` في <دقيقة → يدخل ويكمل → resend بعد 60ث بيبعت كود جديد والقديم بيترفض → كود غلط 5 مرات بيقفل مؤقتًا → بعد 10د الكود منتهي. كرر على موبايل وشبكة محمول مصرية. أي خطوة تقع = NO-GO وارجع لخطوة 3/4.
8. **تنبيهات**: حط على Vercel `ALERT_TELEGRAM_BOT_TOKEN` + `ALERT_TELEGRAM_CHAT_ID` (أو `ALERT_WEBHOOK_URL`)، redeploy، شغّل `node scripts/alert-test.mjs` بنفس الـenv لحد ما يوصل تنبيه فعلي، واعمل مراقب خارجي كل دقيقة على `https://web.ceyo.si/api/public/health`: تنبيه عند non-200 + keyword alert لو `"alerting":true` اختفت.
9. **Turnstile (اختياري، آخر حاجة وبوابة لوحدها)**: اعمل widget في Cloudflare (دومينات ceyo.si + subdomains)، حط `VITE_TURNSTILE_SITE_KEY` في البيلد وانشر، اختبر web + **أندرويد native** + siteAuth + AppSumo، وبس بعدها فعّل server-side: `CEYO_ENABLE_TURNSTILE=1 TURNSTILE_SECRET_KEY=… CEYO_TURNSTILE_NATIVE_TESTED=1` مع أمر التفعيل. تحذير: التفعيل قبل إثبات الـnative بيقفل دخول الإيميل في الأبلكيشن، وreauth السيرفر في account.functions (حذف حساب) لازم يتجرب بعد التفعيل. لو الـnative ما أثبتش: سيب captcha مقفول واعتمد على حدود الـIP/الإيميل — ده مقبول للإطلاق الصغير، مش للحملة الكبيرة.
10. **SQL الاعتماد**: burst limit الدائم محتاج RPC `check_api_rate_limit` حي (SQL الـhardening — لين تاني)؛ من غيره بيقع على ذاكرة كل instance (حماية أضعف تحت Vercel scaling). اتأكد إنه مطبق قبل الصرف.

## Env vars (أسماء بس)
مشغّل/سكربت: `RESEND_API_KEY`، `CEYO_SUPABASE_MANAGEMENT_TOKEN`، `CEYO_AUTH_FROM`، `CEYO_AUTH_SENDER_NAME`، `CEYO_AUTH_EMAILS_PER_HOUR`، `CEYO_AUTH_EMAIL_QUOTA_CONFIRMED`، `CEYO_AUTH_OTP_PER_5MIN`، `CEYO_AUTH_VERIFY_PER_5MIN`، `CEYO_AUTH_TOKEN_PER_5MIN`، `CEYO_ENABLE_TURNSTILE`، `TURNSTILE_SECRET_KEY`، `CEYO_TURNSTILE_NATIVE_TESTED`.
Vercel server: `ALERT_TELEGRAM_BOT_TOKEN`، `ALERT_TELEGRAM_CHAT_ID`، `ALERT_WEBHOOK_URL`، `CEYO_FREE_CHAT_PAUSED`، `CEYO_CHAT_PAUSED_ALL`، `CEYO_FREE_CHAT_BURST_PER_5MIN`، `CEYO_PAID_CHAT_BURST_PER_5MIN`.
Frontend build: `VITE_TURNSTILE_SITE_KEY` (public site key، مش سر).

## قرار حمزة المطلوب: المجاني 500k مقابل Plus
الحقائق: free = 500k توكن/يوم، Plus اسميًا 250k لكن الكود بيرفع أي مدفوع لحد المجاني على الأقل (`dailyTokenLimitForPlan` = max) فـPlus/Pro فعليًا 500k وUltra بس اللي بيرفع لـ1M. يعني الاشتراك ما بيبيعش توكن أكتر لحد Ultra — بيبيع بوتات/browser. أقصى التزام يومي = عدد المجانيين النشطين × 500k (1000 نشط = 500M توكن/يوم؛ 5000 تسجيل حملة لو كلهم استهلكوا للآخر = 2.5B/يوم) — التكلفة بالدولار = الرقم ده × سعر توكن الـprovider الفعلي (مش معروف هنا، ما اتخمنش).
الاختيارات (قراره، ما اتغيرش حاجة):
- **أ (المقترح للإطلاق)**: سيب 500k زي ما هو، وشغّل الفرامل: burst 30/5د + kill-switch جاهز + مراقبة استهلاك يومية، وراجع بعد أول حملة صغيرة بأرقام حقيقية.
- **ب**: نزّل المجاني لـ100k–250k/يوم وارفع Plus لـ500k (بيخلي الاشتراك يبيع توكن فعلًا) — تغيير منتج/تسويق، محتاج تحديث RPCs الداتابيز كمان مش الكود بس.
- **ج**: سيب الرقم وقيّد المجاني بميزانية يومية إجمالية (global cap) — محتاج SQL/عداد مركزي، مش موجود في الحزمة دي.

## Rollback
- كود: ارجع لنسخ all-fixes/worktree السابقة للملفات دي (overlay نقي، مفيش migration).
- SMTP/حدود: أعد تطبيق قيم `--check` المحفوظة من خطوة 3 (Dashboard أو Management API)؛ إطفاء Custom SMTP بيرجع لحد 2 إيميل/ساعة فورًا فده آخر حل.
- Turnstile: اقفل `security_captcha_enabled` من Dashboard → Authentication → Bot protection (بيفك القفل فورًا)، وشيل `VITE_TURNSTILE_SITE_KEY` في البيلد اللي بعده.
- Kill-switch: شيل env الـpause وredeploy.

## لسه Blockers بره الحزمة دي
تفعيل SMTP الحي + كوتة Resend + اختبار OTP حقيقي (خطوات 2–7)، env التنبيه + مراقب خارجي (8)، قرار Turnstile/native (9)، SQL الـ`check_api_rate_limit` (10)، وقرار حمزة في 500k. دفع $1 وCAPI وCloudflare HTTPS بره اللين ده أصلًا.
