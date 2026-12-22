# تدقيق اكتمال قاعدة بيانات Ceyo — 2026-12-22

الحالة: **لم يطبق أي شيء حيًا**. التطبيق الحي يمر عبر **Lovable/المشغل** فقط؛
لا تعديل ولا إضافة في `supabase/migrations/` أو `drizzle/` (قاعدة AGENTS.md).
الملفات الجديدة في `docs/sql/**` فقط:
`20261222-schema-completeness.sql`، `20261222-schema-completeness-verify.sql`، وهذا الملف.

## الجرد (من الكود مقابل migrations + docs/sql)

- جداول يشير إليها الكود مباشرة: **123**.
- جداول منشأة في أي SQL بالريبو: **143** فقط.
- جداول كود بلا أي `CREATE TABLE` في الريبو: **0**:

- `src/integrations/supabase/types.ts` فيه 60 جدولًا و75 function وenum `app_role`؛
  هو snapshot من schema حي سابق، وأقوى مصدر للأعمدة/FKs، لكنه ناقص عن الكود الحالي.
- RPCs يستدعيها الكود: **84** (شاملة `consume_agentsky_free_video` عبر REST).
- RPCs كود بلا تعريف في أي SQL بالريبو: **9**:
- `accept_conversation_invite`، `cleanup_account_data`، `consume_premium_image`، `consume_video_quota`، `get_invite_details`، `open_own_usage_turn`
- `save_wallet_once`، `settle_own_usage_turn`، `wallet_encryption_key`
- buckets: لا يوجد أي `insert into storage.buckets` في الريبو. الكود يستخدم
  `agent-artifacts`، `agent-files`، `agent-workspace`، `people-media`، `public`.
- `public.update_updated_at_column()` و`is_people_member` و`can_add_to_group`
  مستخدمة في migrations وغير معرفة في الريبو — إعادة بناء من الصفر تفشل بدونها.
- migration `20261208015100...PLACEHOLDER_LIMITS.sql` ممنوع تطبيقه كما هو
  (حدود 999999 ودلالات trial قديمة). دوال usage المعرفة فيه فقط تعتبر بلا تعريف آمن.
- جداول Bo الـ17 في `20261219-bo-rls-tighten.sql` لا يشير إليها كود Ceyo الحالي؛
  الملف يفترض وجودها ويفشل إن غابت ويحذف policies قائمة — لا يطبق إلا بعد تأكيد
  أنها في نفس المشروع، وبقرار مشغل منفصل. لم تخترع schema لها هنا.

## ما أضيف في 20261222-schema-completeness.sql

- Transaction واحد، create-if-absent في كل شيء: الحي الموجود يفوز ولا يستبدل.
- لا data updates، لا حذف، لا drop، لا تغيير أسعار/حدود.
- helpers: `update_updated_at_column`، enum `app_role`، trigger تسجيل
  `handle_new_user` (فقط إن غاب).
- 60 جدول core من types.ts + 83 جدول كود/docs/internal
  (منها `trial_notifications` و`usage_rates` و`image_provider_keys`
  و`agentsky_free_video_usage` وجداول desktop/control/contest كـcreate-if-absent).
  المجموع المغطى 143 جدولًا؛ كل جداول الكود مغطاة.
- أعمدة كود ناقصة من types (profiles.plan/trial_ends_at/credits/active_workspace_id،
  subscriptions.status/tier/card_*/cancel_*، payment_orders.attribution،
  agent_jobs lease/checkpoint/...، vault_items.secret_ciphertext، إلخ)
  عبر `ADD COLUMN IF NOT EXISTS`.
- 36 unique index محروس: ينشأ فقط بلا duplicates، وإلا NOTICE وتخطي
  بلا حذف بيانات. indexes بحث عادية محروسة ضد column drift.
- FKs من relationships في types + auth.users FKs، كلها `NOT VALID` ومحروسة.
- RLS على كل جدول مغطى عدا `wallet_operations` (متروك عمدًا: محفظة live-only).
  policies مالك/عضوية تنشأ فقط إن غاب اسمها؛ grants مقيدة؛ anon مسحوب.
  profiles: صف الذات فقط + column grants للأعمدة الآمنة (لا plan/trial/credits)؛
  بحث الأشخاص عبر `search_people` definer.
- buckets الخمسة تنشأ **private** كلها، ومنها `public` عمدًا: AGENTS.md يقول
  public buckets محظورة في هذا الـworkspace. كود edge يستدعي `getPublicUrl('public')`
  ولن يعمل كرابط عام — يحتاج قرار مشغل (روابط موقعة) لا فتحًا صامتًا.
  policies تخزين: agent-artifacts للمالك بأول segment، people-media بعضوية
  thread عبر `people_media_allowed`؛ agent-files/agent-workspace بلا policies عميل.
- realtime: إضافة جداول postgres_changes الحقيقية (12) إلى
  publication `supabase_realtime` بصيغة محروسة.
- 53 RPC معاد بناؤها create-if-absent من دلالات الكود + vault credential
  RPCs محروسة بوجود vault وبـallowlist أسماء فقط، service-role فقط:
- `add_credits`، `agent_usage_status`، `can_add_to_group`، `can_send_people`، `cancel_my_card_billing`، `cancel_my_trial`
- `charge_agent_usage`، `charge_credits_once`، `charge_own_credits`، `claim_agent_browser`، `claim_agent_routines`، `claim_due_card_charges`
- `claim_team_agent`، `complete_onboarding`، `consume_agentsky_free_video`، `consume_channel_pairing`، `consume_free_wan_image`، `create_people_group`
- `deduct_credits`، `delete_people_thread_for_all`، `edit_people_message`، `finish_card_charge`، `finish_routine_run`، `get_credit_overview`
- `get_image_provider_key`، `grant_user_credits`، `has_paid_plan`، `has_role`، `is_people_member`، `join_people_invite`
- `leave_people_thread`، `mark_people_read`، `my_card_billing`، `my_people_threads`، `my_trial_tokens_today`، `next_provider_key`
- `open_bot_thread`، `open_direct_thread`، `people_group_invite`، `people_media_allowed`، `people_read_state`، `people_unread_counts`
- `preview_people_invite`، `record_trial_tokens`، `redeem_gift_card`، `refund_credits_once`، `reserve_agentphone_call`، `reserve_free_video_call_minute`
- `save_bot_group`، `search_people`، `start_pro_trial`، `take_agentsky_key`، `update_people_group`
- trial: `start_pro_trial` تجربة Plus واحدة مدى الحياة 7 أيام بلا بطاقة،
  advisory lock، لا خفض لخطة مدفوعة أعلى؛ `cancel_my_trial` يلغي النشطة فقط
  ويبقي الاستهلاك. usage: `agent_usage_status` invoker-rights،
  `charge_agent_usage`/`record_trial_tokens` service-only وidempotent،
  والحد من `plan_daily_token_limit` النهائية (لا أرقام جديدة هنا).

## ما لم يعاد بناؤه ولماذا (يحتاج تعريفًا حيًا مصدرًا من المشغل)

- `save_wallet_once`، `wallet_encryption_key`: محفظة live-only محفوظة بقرار Hamza؛
  لا إعادة اختراع. `wallet_operations` لم يلمس RLS/grants له.
- `accept_conversation_invite`، `get_invite_details`: لا جدول invites/members
  ولا كود إنشاء دعوة في الريبو؛ لا تخترع schema.
- `cleanup_account_data`: حذف بيانات حساب؛ نسخة ناقصة تترك بيانات وكاملة قد
  تحذف سجلات مالية. يحتاج تعريفًا حيًا أو قرار retention صريح.
- `consume_premium_image`، `consume_video_quota`: quota/cost غير مؤكدة؛
  لا تخترع أسعارًا.
- `open_own_usage_turn`، `settle_own_usage_turn`: أسعار usage-turns غير مؤكدة؛
  أنشئ جدولا `usage_turns`/`usage_rates` فارغين بلا seed أسعار، ولا RPCs.
- `begin_card_trial`، `start_card_trial`: trial بطاقة legacy وجدولة خصم غير مؤكدة؛
  إعادة بنائه قد تحيي نموذجًا ملغيًا أو تسبب خصمًا.
- `ensure_agent_trial`، `ensure_my_agent_trial`: دلالات legacy غير مؤكدة.
- `finish_agent_job`، `platform_touch_key_limits`، `platform_user_entitlement`،
  `tg_notify`، `tg_notify_role`: في types فقط بلا كود مباشر؛ دلالات غير مؤكدة.
- ملف verify (قسم 5) يصدر تعريفات هذه الدوال حية بـ`pg_get_functiondef`
  ليعيدها المشغل إلى الريبو كملف docs/sql مؤرخ جديد.

## مخاطر التطبيق

- Drift حي: جدول/عمود بنوع مختلف، أو RPC موجود بتوقيع مختلف — create-if-absent
  بالاسم يبقي الحي كما هو، فقد يبقى overload خاطئ. verify يكشف الغياب لا التوقيع؛
  راجع قسمي 3 و10 وقارن التوقيعات عند الشك.
- إضافة policy ضيقة لا تضيق policy حية واسعة (permissive OR). قسم 8 في verify
  يسرد كل policies الحية؛ حذف الواسعة قرار مشغل صريح، لم يحذف شيء هنا.
- Unique/FK: duplicates تمنع unique (NOTICE فقط)، وFK `NOT VALID` يفرض على
  الكتابات الجديدة رغم عدم التحقق من القديم؛ orphans تظهر عند VALIDATE لاحقًا.
- RLS: تفعيلها قد يكسر مسارات عميل تعتمد وصولًا مباشرًا غير مكتشف؛ profiles
  بصف الذات قد يخفي أسماء أعضاء workspace في إعادة بناء نظيفة؛ جداول MCP
  service-only قد تكسر gateway إن كان يستخدم JWT مستخدم لا admin.
- Bucket `public` private قد يكسر `getPublicUrl`؛ جعله public يكشف ملفات
  agent-runs. قرار مشغل، موثق أعلاه.
- دلالات RPC غير مؤكدة تمامًا: people contacts/مغادرة owner/حذف للكل/موافقة
  دعوة، وretry خصم البطاقة (التصميم fail-closed: فشل معروف يوقف التجديد بدل
  إعادة خصم غامض)، وأسماء أسرار vault، ومدد leases. كلها create-if-absent:
  إن وجد تعريف حي بقي هو.
- Credits legacy قد يتعارض مع نموذج daily tokens؛ أعيد بناؤه auth-own/service
  فقط لأنه ما زال مستدعى في الكود.
- Transaction ضخم: drift واحد أو lock timeout يرجع بالكل. عند الفشل أصلح
  المسمى أو قسم بالأقسام بنفس الترتيب، لا تعيد الترتيب.
- ملفات موجودة فيها data updates عند تطبيقها: phase2 (حالات agent_jobs)،
  discount (إفشال pending قديمة)، premium (backfill profiles.plan)،
  review hardening (`ceyo_api_keys.plan='free'`). ملف completeness نفسه بلا أي منها.
- لا اكتمال 100% مطلق من الريبو وحده حتى تصدير التعريفات الحية أعلاه.

## ترتيب التطبيق والتحقق الحي (Lovable/المشغل)

1. شغل `20261222-schema-completeness-verify.sql` قبل أي تغيير (baseline read-only)،
   واحفظ مخرجاته، خصوصًا قسم 5 (تصدير تعريفات RPCs غير المعاد بناؤها) وقسم 8 (policies).
2. طبق `20261222-schema-completeness.sql` عبر Lovable/المشغل.
3. ملفات phase/docs بحسب الاعتماد (كثير منها يصبح no-op جزئيًا بعد completeness):
   task-slices-agent-plans، task-reliability-phase2، chat-stability-phase3،
   voice-phase4، team-phase5، bot-profile-phase6، scale-phase7 (indexes عادية
   قد تقفل كتابات مؤقتًا)، morning-record، whatsapp-keiki، ceyo-api،
   api-startups-sites، contest-referral، control-link، control-live-stream،
   desktop-pairing، vault-secret-ciphertext.
4. `20261213-paid-daily-limit-fix.sql` (يثبت `_plan_for_user` لكن حدّه قديم مؤقتًا).
5. `20261215-discount-pending-lock-fix.sql` (settle فيه أقدم؛ لا يكون أخيرًا).
6. تخط `20261219-free-daily-limit-500k.sql` (superseded) أو طبقه قبل premium فقط؛
   **أبدًا بعده**.
7. `20261219-premium-free-limit-fix.sql` (الحد النهائي + backfill profiles.plan).
8. `20261222-attribution-and-cancel.sql` (index attribution يبقى مهمًا).
9. `20261222-review-loop-hardening.sql` أخيرًا تقريبًا (guards + settle النهائي
   no-downgrade + rate limiters)، بعد التأكد من جداوله/أعمدته.
10. `20261212-security-rls-verify.sql` (ليس read-only بالكامل؛ يفعّل RLS على جداول أسرار)،
    ثم `20261219-db-audit-readonly.sql`.
11. `20261219-bo-rls-tighten.sql` فقط إن تأكد وجود جداول Bo في نفس المشروع،
    وبقرار منفصل لأنه يحذف policies قائمة.
12. أعد تشغيل verify الجديد بعد التطبيق؛ المتوقع: لا جداول كود مفقودة،
    لا RPCs مفقودة عدا قائمة غير المعاد بناؤها إن غابت حيًا، buckets خاصة،
    RLS مفعلة عدا wallet_operations، لا placeholder limit حي.
13. اختبارات حية بحسابات اختبار anon/authenticated/service-role: تسجيل وonboarding،
    trial بدء/إلغاء/عدم تكرار، usage حد يومي، people دعوة/انضمام/رسائل/وسائط،
    دفع وتسوية، حذف حساب. لا يقال إن شيئًا يعمل حيًا قبل تنفيذها فعليًا.
14. راجع orphans ثم `VALIDATE CONSTRAINT` للـFKs بقرار مشغل، واحذف أي policy
    حية واسعة ظهرت في verify قسم 8 بقرار صريح.

تحذير نافذة التطبيق: ترتيب paid/discount/premium/review قد يترك settle/الحد
مؤقتًا بنسخة أقدم بين الخطوات؛ طبق متتابعًا بسرعة أو في نافذة صيانة، ولا تفتح
حركة دفع/usage بينها. لا يطبق placeholder أبدًا، ولا تعدل migrations يدويًا.
