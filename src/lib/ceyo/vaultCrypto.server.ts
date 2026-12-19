/** AES-256-GCM encryption for Vault secrets. Key: CEYO_VAULT_KEY (base64 32 bytes) in server env/Supabase secrets. Never log plaintext. */
export async function encryptVaultSecret(plaintext: string): Promise<string | null> {
  const raw = process.env.CEYO_VAULT_KEY;
  if (!raw) return null;
  try {
    const keyBytes = Buffer.from(raw, "base64");
    if (keyBytes.length !== 32) return null;
    const { createCipheriv, randomBytes } = await import("node:crypto");
    const iv = randomBytes(12);
    const cipher = createCipheriv("aes-256-gcm", keyBytes, iv);
    const enc = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
    return ["v1", iv.toString("base64"), cipher.getAuthTag().toString("base64"), enc.toString("base64")].join(":");
  } catch { return null; }
}

/** Server-only decrypt for browser fill_vault. Plaintext never returns to the model or chat. */
export async function decryptVaultSecret(ciphertext: string): Promise<string | null> {
  const raw = process.env.CEYO_VAULT_KEY;
  if (!raw) return null;
  try {
    const keyBytes = Buffer.from(raw, "base64");
    if (keyBytes.length !== 32) return null;
    const [v, iv, tag, enc] = String(ciphertext || "").split(":");
    if (v !== "v1" || !iv || !tag || !enc) return null;
    const { createDecipheriv } = await import("node:crypto");
    const decipher = createDecipheriv("aes-256-gcm", keyBytes, Buffer.from(iv, "base64"));
    decipher.setAuthTag(Buffer.from(tag, "base64"));
    return Buffer.concat([decipher.update(Buffer.from(enc, "base64")), decipher.final()]).toString("utf8");
  } catch { return null; }
}
