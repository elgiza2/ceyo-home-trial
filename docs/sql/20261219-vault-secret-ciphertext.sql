alter table public.vault_items add column if not exists secret_ciphertext text;
comment on column public.vault_items.secret_ciphertext is 'AES-256-GCM encrypted login secret (CEYO_VAULT_KEY server-side). Never select from client.';
