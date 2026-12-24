// Operator-only: send ONE test ops alert to prove Telegram/webhook wiring.
//   ALERT_TELEGRAM_BOT_TOKEN=... ALERT_TELEGRAM_CHAT_ID=... node scripts/alert-test.mjs
//   (or ALERT_WEBHOOK_URL=...)
// Prints only sent/not-sent. Never prints tokens or the webhook URL.
const text = "[Ceyo alert] alert-test: wiring check (ignore)";

async function main() {
  const jobs = [];
  const { ALERT_WEBHOOK_URL } = process.env;
  const chatIds = [...new Set(
    `${process.env.ALERT_TELEGRAM_CHAT_ID ?? ""},${process.env.TELEGRAM_ADMIN_IDS ?? ""}`
      .split(",").map((s) => s.trim()).filter(Boolean))];
  const token = process.env.ALERT_TELEGRAM_BOT_TOKEN ||
    (process.env.TELEGRAM_ADMIN_IDS ? process.env.TELEGRAM_BOT_TOKEN : undefined);
  if (token) for (const chatId of chatIds) {
    jobs.push(fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: chatId, text }),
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
    console.error("No alert channel configured: set ALERT_TELEGRAM_BOT_TOKEN+ALERT_TELEGRAM_CHAT_ID (or TELEGRAM_BOT_TOKEN+TELEGRAM_ADMIN_IDS) or ALERT_WEBHOOK_URL.");
    process.exit(1);
  }
  const results = await Promise.allSettled(jobs);
  const sent = results.some((r) => r.status === "fulfilled" && r.value.ok);
  console.log(sent ? "Test alert delivered to at least one channel." : "Test alert FAILED on every channel.");
  if (!sent) process.exit(1);
}

main().catch(() => { console.error("Test alert FAILED."); process.exit(1); });
