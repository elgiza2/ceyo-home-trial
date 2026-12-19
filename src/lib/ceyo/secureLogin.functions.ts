import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { z } from "zod";
import { PERMANENT_PASSWORD_TITLE } from "./secureLogin";

/** Secure account box submit: password goes browser -> server -> encrypted
 *  vault only. Never through chat, model, memory or logs. Fails honestly
 *  when encryption is not configured instead of storing plaintext. */
export const saveSecureVaultLogin = createServerFn({ method: "POST" })
  .inputValidator(z.object({
    mode: z.enum(["add_login", "permanent_password"]).default("add_login"),
    site: z.string().trim().min(1).max(200),
    username: z.string().trim().max(200).default(""),
    password: z.string().min(1).max(500),
  }))
  .handler(async ({ data }) => {
    const { authenticate } = await import("@/lib/ceyo/auth.server");
    const auth = await authenticate(getRequest());
    if (data.mode === "add_login" && !data.username) throw new Error("Enter the email or username.");
    const { encryptVaultSecret } = await import("./vaultCrypto.server");
    const cipher = await encryptVaultSecret(data.password);
    if (!cipher) throw new Error("Secure vault encryption is not configured yet, so nothing was saved. Try again later.");
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const title = data.mode === "permanent_password" ? PERMANENT_PASSWORD_TITLE : data.site;
    const detail = data.mode === "permanent_password" ? "agent-created accounts" : data.username;
    const { data: existing } = await (db as any).from("vault_items").select("id")
      .eq("user_id", auth.userId).eq("kind", "login").eq("title", title).eq("detail", detail).maybeSingle();
    const row = { id: existing?.id || crypto.randomUUID(), user_id: auth.userId, kind: "login", title, detail, secret_ciphertext: cipher };
    const { error } = await (db as any).from("vault_items").upsert(row);
    if (error) throw new Error("Could not save to the secure vault. Nothing was saved; try again.");
    return { saved: true, site: data.site, mode: data.mode };
  });
