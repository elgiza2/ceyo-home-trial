// Operator-only: send ONE test ops alert to prove Telegram/webhook wiring.
//   ALERT_TELEGRAM_BOT_TOKEN=... ALERT_TELEGRAM_CHAT_ID=... node scripts/alert-test.mjs
//   (or ALERT_WEBHOOK_URL=...)
// Prints only sent/not-sent. Never prints tokens or the webhook URL.
const text = "[Ceyo alert] alert-test: wiring check (ignore)";

async function main() {
  const jobs = [];
  const { ALERT_TELEGRAM_BOT_TOKEN, ALERT_TELEGRAM_CHAT_ID, ALERT_WEBHOOK_URL } = process.env;
  if (ALERT_TELEGRAM_BOT_TOKEN && ALERT_TELEGRAM_CHAT_ID) {
    jobs.push(fetch(`https://api.telegram.org/bot${ALERT_TELEGRAM_BOT_TOKEN}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: ALERT_TELEGRAM_CHAT_ID, text }),
      signal: AbortSignal.timeout(10_000),
    }));
  }
  if (ALERT_WEBHOOK_URL) {
    jobs.push(fetch(ALERT_WEBHOOK_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, source: "alert-test", at: new Date().toISOString() }),
      signal: AbortSignal.timeout(10_000),
    }));
  }
  if (jobs.length === 0) {
    console.error("No alert channel configured: set ALERT_TELEGRAM_BOT_TOKEN+ALERT_TELEGRAM_CHAT_ID or ALERT_WEBHOOK_URL.");
    process.exit(1);
  }
  const results = await Promise.allSettled(jobs);
  const sent = results.some((r) => r.status === "fulfilled" && r.value.ok);
  console.log(sent ? "Test alert delivered to at least one channel." : "Test alert FAILED on every channel.");
  if (!sent) process.exit(1);
}

main().catch(() => { console.error("Test alert FAILED."); process.exit(1); });
