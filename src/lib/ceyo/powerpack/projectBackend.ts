/** Built-in database, auth & storage for every bot project.
 *  Per house rules this uses prefixed tables inside the existing Supabase projects
 *  (2/2 free limit, no new project), RLS owner-scoped, plus a private storage bucket
 *  prefix. SQL is generated here and applied via docs/sql, never auto-applied. */
export function projectPrefix(projectId: string): string {
  const clean = projectId.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 12);
  if (!clean) throw new Error("projectId required");
  return `pp_${clean}_`;
}
export interface TableSpec { name: string; columns: { name: string; type: string }[]; }
const SAFE_TYPE = /^(text|int|bigint|boolean|timestamptz|jsonb|numeric|uuid)$/;
export function generateProjectSql(projectId: string, tables: TableSpec[]): string {
  const prefix = projectPrefix(projectId);
  const out: string[] = [`-- Ceyo project backend ${projectId} (generated, review before applying)`];
  for (const t of tables) {
    const table = `${prefix}${t.name.toLowerCase().replace(/[^a-z0-9_]/g, "_")}`;
    const cols = t.columns.filter((c) => SAFE_TYPE.test(c.type)).map((c) => `  "${c.name.replace(/[^a-z0-9_]/g, "_")}" ${c.type}`).join(",\n");
    out.push(`create table if not exists public."${table}" (\n  id uuid primary key default gen_random_uuid(),\n  owner_id uuid not null,\n${cols ? cols + ",\n" : ""}  created_at timestamptz not null default now()\n);`);
    out.push(`alter table public."${table}" enable row level security;`);
    out.push(`create policy "${table}_owner" on public."${table}" for all using (owner_id = auth.uid()) with check (owner_id = auth.uid());`);
  }
  out.push(`-- Storage: private bucket prefix "${prefix}" (create bucket in dashboard, owner-only policies).`);
  out.push(`-- Auth: Supabase Auth email + Google, shared with Ceyo accounts; apps use the anon key + RLS.`);
  return out.join("\n\n");
}
export const storagePath = (projectId: string, userId: string, file: string) =>
  `${projectPrefix(projectId)}${userId}/${file.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
