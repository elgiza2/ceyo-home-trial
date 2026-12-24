#!/usr/bin/env node
/**
 * Generate AppSumo redemption codes (codes flow) for one tier.
 *
 * Usage:
 *   node scripts/appsumo-codes.mjs --tier plus --count 1000 --purchaser <owner-user-uuid> --out /tmp/appsumo
 *
 * Writes:
 *   <out>/appsumo-<tier>-codes.csv   one code per row, no header (upload to Partner Portal)
 *   <out>/appsumo-<tier>-seed.sql    paid gift_orders + gift_cards rows (run in Supabase SQL editor)
 *
 * Codes reuse the gift-card format CEYO-XXXXX-XXXXX so the existing atomic
 * redeem_gift_card RPC grants the plan. Interval is yearly: AppSumo deal
 * tiers are one-time purchases, so each code grants one year of the tier.
 * Never commit the generated CSV/SQL — codes are bearer secrets.
 */
import { randomInt } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const args = Object.fromEntries(
  process.argv.slice(2).reduce((acc, cur, i, arr) => {
    if (cur.startsWith("--")) acc.push([cur.slice(2), arr[i + 1]]);
    return acc;
  }, []),
);
const tier = args.tier;
const count = Number(args.count || 1000);
const purchaser = args.purchaser;
const out = args.out || "/tmp/appsumo";
if (!["plus", "pro", "ultra"].includes(tier)) throw new Error("--tier must be plus|pro|ultra");
if (!Number.isInteger(count) || count < 1 || count > 10000) throw new Error("--count must be 1..10000");
if (!/^[0-9a-f-]{36}$/i.test(purchaser || "")) throw new Error("--purchaser must be the owner user uuid");

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const block = () => Array.from({ length: 5 }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");
const codes = new Set();
while (codes.size < count) codes.add(`CEYO-${block()}-${block()}`);
const list = [...codes];

mkdirSync(out, { recursive: true });
writeFileSync(join(out, `appsumo-${tier}-codes.csv`), list.join("\n") + "\n");

const rows = list.map((code, i) => {
  const order = `appsumo_${tier}_${i + 1}_${code.slice(5).replace("-", "").toLowerCase()}`;
  return `('${order}','${purchaser}','${tier}','yearly',0,'USD',0,'appsumo','code',0,'paid','gift'),`;
}).join("\n");
const cards = list.map((code, i) => {
  const order = `appsumo_${tier}_${i + 1}_${code.slice(5).replace("-", "").toLowerCase()}`;
  return `('${code}','${order}','${purchaser}','${tier}','yearly','paid'),`;
}).join("\n");

writeFileSync(join(out, `appsumo-${tier}-seed.sql`), `-- AppSumo ${tier} codes seed — run once in Supabase SQL editor, then upload the CSV to the Partner Portal.
BEGIN;
INSERT INTO public.payment_orders(id,user_id,tier,"interval",amount,currency,usd_amount,provider,method,discount_percent,status,purpose) VALUES
${rows.slice(0, -1)}
ON CONFLICT (id) DO NOTHING;
INSERT INTO public.gift_cards(code,order_id,purchaser_id,tier,"interval",status) VALUES
${cards.slice(0, -1)}
ON CONFLICT (code) DO NOTHING;
COMMIT;
-- VERIFY: SELECT count(*) FROM public.gift_cards WHERE status='paid' AND tier='${tier}';
`);
console.log(`Wrote ${count} ${tier} codes to ${out} (CSV for Partner Portal + seed SQL for Supabase).`);
