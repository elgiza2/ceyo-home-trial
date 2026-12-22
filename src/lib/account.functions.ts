import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { z } from "zod";

export const deleteOwnAccount = createServerFn({ method: "POST" })
  .inputValidator(z.object({ confirmation: z.literal("DELETE"), password: z.string().max(256).optional() }))
  .handler(async ({ data }) => {
    const { authenticate } = await import("@/lib/ceyo/auth.server");
    const auth = await authenticate(getRequest());
    const { data: identity } = await auth.db.auth.getUser();
    if (!identity.user) throw new Error("Please sign in again.");
    // OAuth-only accounts (Google/GitHub/Telegram/Apple) have no password to
    // re-enter: the authenticated session + typed DELETE confirmation is the
    // reauthentication. Password accounts must still verify their password.
    const providers = (identity.user.identities ?? []).map((i) => i.provider);
    // Telegram auto-registered accounts are created server-side with a
    // synthetic email and no password (see telegramAccount.server), yet
    // they carry an "email" identity — requiring a password made deletion
    // impossible for them. Same reauthentication as OAuth-only accounts:
    // live session (MFA-gated in authenticate) + typed DELETE.
    const appProvider = (identity.user.app_metadata as { provider?: string } | undefined)?.provider;
    const isTelegramAccount = appProvider === "telegram" || /@telegram\.ceyo\.si$/i.test(identity.user.email ?? "");
    const hasPasswordIdentity = !isTelegramAccount && (!providers.length || providers.includes("email"));
    if (hasPasswordIdentity) {
      if (!identity.user.email || !data.password) throw new Error("Incorrect password.");
      const { data: verified, error } = await auth.db.auth.signInWithPassword({ email: identity.user.email, password: data.password });
      if (error || verified.user?.id !== auth.userId) throw new Error("Incorrect password.");
    }
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    // Storage objects must be removed before Supabase can delete an owning auth user.
    for (let batch = 0; batch < 100; batch++) {
      const { data: artifacts, error: listError } = await db.from("agent_artifacts").select("id,storage_path").eq("user_id", auth.userId).limit(100);
      if (listError) throw new Error("Could not read your files. Please try again.");
      if (!artifacts?.length) break;
      const { error: storageError } = await db.storage.from("agent-artifacts").remove(artifacts.map((a) => a.storage_path));
      if (storageError) throw new Error("Could not remove your files. Please try again.");
      const { error: rowError } = await db.from("agent_artifacts").delete().eq("user_id", auth.userId).in("id", artifacts.map((a) => a.id));
      if (rowError) throw new Error("Could not remove your files. Please try again.");
      if (batch === 99) throw new Error("File removal needs another attempt. Please try again.");
    }
    // Some user files are not registered in agent_artifacts (morning-record
    // audio, workspace files). Remove every object under the user's own
    // prefix in each user-namespaced bucket, recursively.
    const removeUserPrefix = async (bucket: string, prefix: string): Promise<void> => {
      for (let page = 0; page < 100; page++) {
        const { data: entries, error: listError } = await db.storage.from(bucket).list(prefix, { limit: 100, offset: 0 });
        if (listError) {
          if (/bucket.*not found|not found|does not exist/i.test(listError.message)) return;
          throw new Error("Could not remove your files. Please try again.");
        }
        if (!entries?.length) return;
        const files: string[] = [];
        for (const entry of entries) {
          const path = `${prefix}/${entry.name}`;
          if (entry.id) files.push(path);
          else await removeUserPrefix(bucket, path);
        }
        if (files.length) {
          const { error: removeError } = await db.storage.from(bucket).remove(files);
          if (removeError) throw new Error("Could not remove your files. Please try again.");
        }
        if (entries.length < 100) return;
      }
      throw new Error("File removal needs another attempt. Please try again.");
    };
    for (const bucket of ["agent-artifacts", "agent-workspace", "agent-files"]) {
      await removeUserPrefix(bucket, auth.userId);
    }
    const { error: cleanupError } = await db.rpc("cleanup_account_data", { p_user: auth.userId });
    if (cleanupError) throw new Error("Could not finish removing account data. Please try again.");
    const { error: deleteError } = await db.auth.admin.deleteUser(auth.userId);
    if (deleteError) throw new Error("Could not finish deleting your account. Please try again.");
    return { deleted: true };
  });
