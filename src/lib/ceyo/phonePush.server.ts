/** Sends high-priority data pushes to the user's Ceyo Android phones through FCM HTTP v1.
 *  The Firebase service account lives in Supabase Vault (CEYO_FCM_SERVICE_ACCOUNT); device
 *  tokens live in the service-only native_push_tokens table. Never throws: a failed push must
 *  not fail the task that produced the reply. */
import { runtimeCredential } from "./runtimeCredentials.server";
import { googleAccessToken, parseServiceAccount } from "./googleServiceAccount";
import { pushPayload, type PhonePush } from "./phonePush";

export async function sendPhonePush(userId: string, push: PhonePush): Promise<number> {
  try {
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const { data: rows } = await db.from("native_push_tokens").select("token").eq("user_id", userId).limit(10);
    if (!rows?.length) return 0;
    const sa = parseServiceAccount(await runtimeCredential("CEYO_FCM_SERVICE_ACCOUNT"));
    if (!sa) { console.error("Phone push skipped: Firebase service account is not configured"); return 0; }
    const access = await googleAccessToken(sa, "https://www.googleapis.com/auth/firebase.messaging");
    const data = pushPayload(push);
    // Parallel with a hard timeout per device: one hung FCM request must
    // never hold up delivery of the task result that triggered the push.
    const results = await Promise.all(rows.map(async ({ token }) => {
      try {
        const res = await fetch(`https://fcm.googleapis.com/v1/projects/${sa.project_id}/messages:send`, {
          method: "POST",
          headers: { Authorization: `Bearer ${access}`, "Content-Type": "application/json" },
          body: JSON.stringify({ message: { token, data, android: { priority: "HIGH", ttl: "3600s" } } }),
          signal: AbortSignal.timeout(8_000),
        });
        if (res.ok) return 1;
        const body = await res.text();
        // Stale tokens (app uninstalled / data cleared) are removed instead of retried.
        if (res.status === 404 || /UNREGISTERED|registration-token-not-registered/.test(body)) await db.from("native_push_tokens").delete().eq("token", token);
        else console.error(`Phone push failed [${res.status}]: ${body.slice(0, 300)}`);
        return 0;
      } catch (e) {
        console.error("Phone push device failed:", e instanceof Error ? e.message : "unknown error");
        return 0;
      }
    }));
    return results.reduce((a, b) => a + b, 0);
  } catch (e) {
    console.error("Phone push failed:", e instanceof Error ? e.message : "unknown error");
    return 0;
  }
}
