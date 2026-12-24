// Node-only checks for the pure TS modules (no vitest needed):
//   node --test scripts/package-checks.test.mjs
import assert from "node:assert/strict";
import { test } from "node:test";
import { chatCostGuard } from "../src/lib/ceyo/costGuard.ts";
import { alertConfigured, alertTelegramTargets, sendOpsAlert } from "../src/lib/observability/alert.server.ts";

test("cost guard defaults, pauses, empty-env fallback", () => {
  assert.deepEqual(chatCostGuard(false, {}), { paused: false, burstPer5Min: 30 });
  assert.deepEqual(chatCostGuard(true, {}), { paused: false, burstPer5Min: 120 });
  assert.equal(chatCostGuard(false, { CEYO_FREE_CHAT_PAUSED: "1" }).paused, true);
  assert.equal(chatCostGuard(true, { CEYO_FREE_CHAT_PAUSED: "1" }).paused, false);
  assert.equal(chatCostGuard(true, { CEYO_CHAT_PAUSED_ALL: "1" }).paused, true);
  assert.equal(chatCostGuard(false, { CEYO_FREE_CHAT_BURST_PER_5MIN: "" }).burstPer5Min, 30);
  assert.equal(chatCostGuard(false, { CEYO_FREE_CHAT_BURST_PER_5MIN: "9999" }).burstPer5Min, 120);
});

test("alert targets: primary, admin alias, unconfigured", async () => {
  assert.equal(alertConfigured({}), false);
  assert.deepEqual(
    alertTelegramTargets({ TELEGRAM_BOT_TOKEN: "t", TELEGRAM_ADMIN_IDS: "1, 2,1" }),
    { token: "t", chatIds: ["1", "2"] });
  const calls = [];
  const ok = async (url) => { calls.push(url); return new Response("{}", { status: 200 }); };
  const r = await sendOpsAlert("pkg-check", "x",
    { ALERT_TELEGRAM_BOT_TOKEN: "t", ALERT_TELEGRAM_CHAT_ID: "1,2" }, ok, 9_000_000);
  assert.equal(r.sent, true);
  assert.equal(calls.length, 2);
  const again = await sendOpsAlert("pkg-check", "x",
    { ALERT_TELEGRAM_BOT_TOKEN: "t", ALERT_TELEGRAM_CHAT_ID: "1" }, ok, 9_060_000);
  assert.deepEqual(again, { sent: false, reason: "throttled" });
});
