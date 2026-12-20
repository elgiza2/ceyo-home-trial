# Ceyo Telegram Contest Mini App
- Mini app: public/contest/index.html -> ceyo.si/contest (set as bot WebApp URL in BotFather)
- API: GET/POST /api/contest/state (signed-in Ceyo user; link_telegram validates initData HMAC; claim_ref attributes ?ref= signup)
- Server: src/lib/ceyo/contest.server.ts (points 1/3/20, prizes 50/30/20 GRAM, leaderboard, awardEvent first_task/plus exactly once)
- SQL: docs/sql/20261220-contest-referral.sql (apply in Supabase kcrssdgsefhpzoidlhhm)
- Secret needed: TELEGRAM_CONTEST_BOT_TOKEN (Lovable server secret, from BotFather bot)
- Remaining wiring: capture ?ref= on landing/signup and POST claim_ref after signup; call awardEvent(userId,'first_task') on first completed task and awardEvent(userId,'plus') on paid Plus; create bot in BotFather + set WebApp URL + announce. Do not announce prize until GRAM wallet balance confirmed.
