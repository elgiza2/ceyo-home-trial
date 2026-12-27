# حزمة Ceyo superset5 — فوق superset4 — 27 ديسمبر 2026 (غير منشورة)

Overlay لمجلد `files/` على main بعد superset4 (36 ملف) + `ceyo-proxy-v4.js` زي superset2/3/4. علامة البناء: `ceyo-2026-12-27-superset5-single-code`. النشر على مشروع `ceyo` اللي الـproxy بيخدم منه app.ceyo.si، وإثبات نفس build id على app/web/ceyo.si والـorigin قبل أي فحص UI. **ما اتنشرتش.**

## اللي اتصلح (من فحص superset4 الحي)
- **تكرار إنشاء البوت:** حارس الإرسال كان بيتحرر بعد 4 ثواني ثابتة، والإنشاء+إعادة التحميل ممكن يطوّلوا عن كده فالدوسة التانية عملت بوت مكرر (Verify4 + Verify Four). دلوقتي: مشغول لحد تأكيد الأب (`botCreated`/`botSaved`/`botSubmitFailed`)، زرار Create معطّل وبيقول Creating… أثناء الإنشاء، و30 ثانية تحرير أمان بس لو علق. الأب كمان عنده إنشاء واحد in-flight: أي إرسال مزدوج بينضم لنفس الإنشاء بدل insert تاني.
- **الفورم عالق فوق الشات + الرجوع يفتح New Bot فاضي:** `botCreated` كان بيدفع الشات فوق شاشة createBot في الـstack. دلوقتي بيستبدل شاشة الإنشاء بالشات (`nav replace`) وبيقفل أي sheet، فالرجوع من الشات يروح home.
- **Create معطّل بعد تعبئة برمجية:** تعيين قيمة الاسم برمجيًا/أوتوفيل ما بيطلقش oninput بتاع ملف التصميم فالزرار فضل شكله معطّل لحد إعادة الكتابة. دلوقتي مزامنة من قيمة الحقل الحقيقية (زرار + createState) مع فحص دوري خفيف طول ما فورم الإنشاء ظاهر.
- **وميض أبيض في Dark عند دخول `/settings/plans` مباشرة:** `LazyFallback` وشاشة تحميل الجلسة كانوا بخلفية فاتحة ثابتة `#fcfcfc`. دلوقتي سطح boot م themed (`bootStyle`/`bootColors`) — أسود في Dark.

## إثبات محلي (مش live)
- `tsc --noEmit` نضيف. vitest (PreviewShellPage + routeHelpers + AppRoutes + server) = **116/116**، منها اختبار Dark LazyFallback أسود واختبارات superset5. `npm run build` نجح.
- ملف التصميم والتسجيل ما اتلمسوش (md5: preview `ab195a83ec11785886c963c90d8c6bc2`، AuthPage `d5af8f0455ca2b46f95199e94039fc87`).
- حدود: الحكم بعد النشر فحص cloud phone + تأكيد حمزة؛ البوتات المكررة اللي اتعملت في الفحص (Verify4/Verify Four) لسه موجودة — حذفها قرار حمزة.
