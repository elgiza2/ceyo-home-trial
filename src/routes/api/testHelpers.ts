/** Shared helpers for API route unit tests. */

type QueryResult = {
  data?: unknown;
  error?: unknown;
  maybeSingle?: unknown;
  single?: unknown;
};

function resultOf(spec: QueryResult, kind: "many" | "maybe" | "single") {
  if (spec.error) return { data: null, error: spec.error };
  if (kind === "maybe") return { data: spec.maybeSingle !== undefined ? spec.maybeSingle : spec.data ?? null, error: null };
  if (kind === "single") return { data: spec.single !== undefined ? spec.single : spec.data ?? null, error: spec.single === null || spec.data === null ? { message: "not found" } : null };
  return { data: spec.data ?? null, error: spec.error ?? null };
}

export function makeQuery(spec: QueryResult = {}) {
  const q: Record<string, unknown> = {};
  const chain = () => q;
  for (const method of ["select", "insert", "update", "upsert", "delete", "eq", "neq", "in", "is", "gt", "gte", "lt", "lte", "like", "ilike", "contains", "order", "limit", "range", "filter", "match", "or", "not"]) {
    q[method] = chain;
  }
  q.maybeSingle = async () => resultOf(spec, "maybe");
  q.single = async () => resultOf(spec, "single");
  q.then = (resolve: (v: unknown) => unknown, reject?: (e: unknown) => unknown) =>
    Promise.resolve(resultOf(spec, "many")).then(resolve, reject);
  return q;
}

export function makeDb(tables: Record<string, QueryResult> = {}) {
  return {
    from: (table: string) => makeQuery(tables[table] ?? {}),
    rpc: async () => ({ data: null, error: null }),
  };
}

export function fakeAuth(db: unknown, userId: string) {
  return { db, userId };
}

export function handlersOf(route: { options?: { server?: { handlers?: Record<string, Function> } }; server?: { handlers?: Record<string, Function> } }) {
  const handlers = route.options?.server?.handlers ?? route.server?.handlers;
  if (!handlers) throw new Error("Route has no server handlers");
  return handlers as Record<string, (ctx: { request: Request }) => Promise<Response> | Response>;
}

export async function post(
  route: Parameters<typeof handlersOf>[0],
  body: unknown,
  opts: { url?: string; headers?: Record<string, string> } = {},
) {
  const headers = new Headers({ "content-type": "application/json", ...(opts.headers ?? {}) });
  const request = new Request(opts.url ?? "https://x/api", {
    method: "POST",
    headers,
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
  return handlersOf(route).POST({ request });
}

export async function get(
  route: Parameters<typeof handlersOf>[0],
  url = "https://x/api",
  headers: Record<string, string> = {},
) {
  const request = new Request(url, { method: "GET", headers });
  return handlersOf(route).GET({ request });
}
