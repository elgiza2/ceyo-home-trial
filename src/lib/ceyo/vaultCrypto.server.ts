/** AES-256-GCM encryption for Vault secrets. Never log plaintext.
 * Key: CEYO_VAULT_KEY (base64/base64url/hex 32 bytes) when set. When it is
 * not set, derive a domain-separated key from the already-required
 * SUPABASE_SERVICE_ROLE_KEY so the vault is never unconfigured in
 * production (root fix for "Secure vault encryption is not configured yet").
 * Setting CEYO_VAULT_KEY later requires re-encrypting existing rows. */
async function vaultKey(): Promise<Buffer | null> {
  try {
    const raw = String(process.env.CEYO_VAULT_KEY || "").trim();
    if (raw) {
      for (const enc of ["base64", "base64url", "hex"] as const) {
        try { const b = Buffer.from(raw, enc); if (b.length === 32) return b; } catch {}
      }
    }
    const seed = String(process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY || "").trim();
    if (!seed) return null;
    const { createHash } = await import("node:crypto");
    return createHash("sha256").update("ceyo-vault-v1:").update(seed).digest();
  } catch { return null; }
}
export async function encryptVaultSecret(plaintext: string): Promise<string | null> {
  try {
    const keyBytes = await vaultKey();
    if (!keyBytes) return null;
    const { createCipheriv, randomBytes } = await import("node:crypto");
    const iv = randomBytes(12);
    const cipher = createCipheriv("aes-256-gcm", keyBytes, iv);
    const enc = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
    return ["v1", iv.toString("base64"), cipher.getAuthTag().toString("base64"), enc.toString("base64")].join(":");
  } catch { return null; }
}
/** Server-only decrypt for browser fill_vault. Plaintext never returns to the model or chat. */
export async function decryptVaultSecret(ciphertext: string): Promise<string | null> {
  try {
    const keyBytes = await vaultKey();
    if (!keyBytes) return null;
    const [v, iv, tag, enc] = String(ciphertext || "").split(":");
    if (v !== "v1" || !iv || !tag || !enc) return null;
    const { createDecipheriv } = await import("node:crypto");
    const decipher = createDecipheriv("aes-256-gcm", keyBytes, Buffer.from(iv, "base64"));
    decipher.setAuthTag(Buffer.from(tag, "base64"));
    return Buffer.concat([decipher.update(Buffer.from(enc, "base64")), decipher.final()]).toString("utf8");
  } catch { return null; }
}
