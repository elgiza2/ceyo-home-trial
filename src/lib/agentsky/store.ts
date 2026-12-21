/** @doc Tiny shared store for the agent workspace: agents, plan tier, media models and recent sessions. */
import { useEffect, useSyncExternalStore } from "react";
import { supabase } from "@/integrations/supabase/client";
import { cachedOwner, readCache, writeCache } from "@/lib/offlineCache";
import { agentApi, type AgentInfo, type MediaModelInfo, type SessionInfo } from "./client";
import { dedupeById, mergeSessions, sortSessions } from "./chatOrder";
import { withTimeout } from "@/lib/chat/chatStability";

type State = {
  ready: boolean;
  error: string | null;
  agents: AgentInfo[];
  tier: "free" | "pro";
  models: MediaModelInfo[];
  sessions: SessionInfo[];
};

const emptyState = (): State => ({
  ready: false,
  error: null,
  agents: [],
  tier: "free",
  models: [],
  sessions: [],
});
type CachedWs = Pick<State, "agents" | "tier" | "models" | "sessions">;
/** Cached sessions are untrusted JSON from an older build: keep only rows
 *  that still carry every SessionInfo field, so a stale cache can never
 *  paint rows with undefined title/agent/status. */
const cachedSessions = (value: unknown): SessionInfo[] =>
  sortSessions(
    (Array.isArray(value) ? value : []).filter(
      (s): s is SessionInfo =>
        !!s && typeof s === "object" &&
        typeof (s as SessionInfo).id === "string" && !!(s as SessionInfo).id &&
        typeof (s as SessionInfo).agentId === "string" &&
        typeof (s as SessionInfo).title === "string" &&
        typeof (s as SessionInfo).status === "string" &&
        typeof (s as SessionInfo).createdAt === "string",
    ),
  );
const fromCache = (owner: string | null): State | null => {
  const c = readCache<CachedWs>("workspace", owner);
  return c && Array.isArray(c.agents) ? { ...emptyState(), ...c, ready: true, sessions: cachedSessions(c.sessions) } : null;
};
// Paint the last known workspace instantly; the network refresh replaces it.
let state: State = fromCache(cachedOwner()) ?? emptyState();
const subs = new Set<() => void>();
const set = (p: Partial<State>) => {
  state = { ...state, ...p };
  if (state.ready && !state.error && workspaceOwner) {
    writeCache("workspace", { agents: state.agents, tier: state.tier, models: state.models, sessions: state.sessions.slice(0, 60) }, workspaceOwner);
  }
  subs.forEach((f) => f());
};

let loading: Promise<void> | null = null;
let loadGeneration = 0;
let lastLoadedAt = 0;
/** Non-forced loads inside this window reuse the snapshot: mounting the hub
 *  asked for the workspace three times (page effect, store effect, groups
 *  refresh), each refetching bots+sessions and competing with the chat
 *  history fetch on open. Forced loads (mutations, retry, account switch)
 *  always refetch. */
const WORKSPACE_FRESH_MS = 15_000;
let workspaceOwner: string | null | undefined;
let authSyncStarted = false;

/** Bots vanishing from the home list (owner report Dec 21, 2026): one
 *  transient bootstrap failure — session still restoring (401), a hung
 *  Supabase read, or an empty result from an RLS/session race — used to
 *  settle the store ready with zero agents and nothing ever retried, so
 *  the list stayed blank until the app was reopened. Bootstrap is now
 *  time-bounded and retried, an empty result is retried too, and a
 *  previously known roster is never replaced by an empty one. */
export const BOOTSTRAP_ATTEMPTS = 3;
export const bootstrapRetryDelayMs = (attempt: number) => 700 * 2 ** attempt;
export const keepKnownAgents = (fresh: AgentInfo[], known: AgentInfo[]) =>
  fresh.length ? fresh : known;

async function bootstrapWithRetry(generation: number) {
  let lastError: unknown = null;
  for (let attempt = 0; attempt < BOOTSTRAP_ATTEMPTS; attempt++) {
    if (attempt > 0) {
      await new Promise((r) => setTimeout(r, bootstrapRetryDelayMs(attempt - 1)));
      if (generation !== loadGeneration) throw lastError ?? new Error("superseded");
    }
    try {
      const b = await withTimeout(agentApi.bootstrap(), 12_000, "Loading your bots timed out");
      // Empty can be a session/RLS race right after sign-in; only accept
      // it after the last attempt (a genuinely bot-less account).
      if (b.agents.length || attempt === BOOTSTRAP_ATTEMPTS - 1) return b;
      lastError = new Error("No bots returned yet");
    } catch (e) {
      lastError = e;
      if (attempt === BOOTSTRAP_ATTEMPTS - 1) throw e;
    }
  }
  throw lastError ?? new Error("Could not load");
}

export function loadWorkspace(force = false) {
  if (loading && !force) return loading;
  if (!force && state.ready && !state.error && state.agents.length && Date.now() - lastLoadedAt < WORKSPACE_FRESH_MS) return Promise.resolve();
  const generation = ++loadGeneration;
  const request = (async () => {
    try {
      // A transient sessions failure must not blank the agents directory.
      const [bootstrapResult, sessionsResult] = await Promise.allSettled([
        bootstrapWithRetry(generation),
        withTimeout(agentApi.sessions(), 12_000, "Loading chats timed out"),
      ]);
      if (generation !== loadGeneration) return;
      if (bootstrapResult.status === "rejected") throw bootstrapResult.reason;
      const b = bootstrapResult.value;
      lastLoadedAt = Date.now();
      const sessions = sessionsResult.status === "fulfilled" ? mergeSessions<SessionInfo>(state.sessions, sessionsResult.value.sessions) : state.sessions;
      set({
        ready: true,
        error: null,
        agents: keepKnownAgents(dedupeById(b.agents), state.agents),
        tier: b.tier,
        models: b.models,
        sessions,
      });
    } catch (e: unknown) {
      if (generation === loadGeneration) {
        // Offline/failed refresh keeps the cached workspace on screen.
        if (state.agents.length) { set({ ready: true, error: null }); return; }
        set({ ready: true, error: e instanceof Error ? e.message : "Could not load" });
      }
    } finally {
      // A completed request must not remain cached as `loading`; later visits
      // should refetch instead of reusing a stale, already-resolved promise.
      if (generation === loadGeneration) loading = null;
    }
  })();
  loading = request;
  return request;
}

function syncWorkspaceOwner(userId: string | null) {
  if (workspaceOwner === userId) return;
  workspaceOwner = userId;
  loadGeneration++;
  sessionsGeneration++;
  loading = null;
  lastLoadedAt = 0;
  state = fromCache(userId) ?? emptyState();
  subs.forEach((f) => f());
  if (userId) void loadWorkspace(true);
}

function startAuthSync() {
  if (authSyncStarted) return;
  authSyncStarted = true;
  const {
    data: { subscription },
  } = supabase.auth.onAuthStateChange((_event, session) => {
    syncWorkspaceOwner(session?.user.id ?? null);
  });
  // Supabase also emits INITIAL_SESSION, but getSession covers clients where
  // that event fires before this listener is installed.
  void supabase.auth
    .getSession()
    .then(({ data }) => {
      if (workspaceOwner === undefined) syncWorkspaceOwner(data.session?.user.id ?? null);
    })
    .catch(() => {
      if (workspaceOwner === undefined) syncWorkspaceOwner(null);
    });
  void subscription;
}

let sessionsGeneration = 0;
export async function refreshSessions() {
  const generation = ++sessionsGeneration;
  const owner = workspaceOwner;
  try {
    const s = await agentApi.sessions();
    // A slower older refresh (or another account's) must not overwrite newer state.
    if (generation !== sessionsGeneration || owner !== workspaceOwner) return;
    set({ sessions: mergeSessions<SessionInfo>(state.sessions, s.sessions) });
  } catch {
    /* keep last list */
  }
}

export const workspace = {
  upsertSession(s: SessionInfo) {
    set({ sessions: sortSessions([{ ...s, updatedAt: s.updatedAt || new Date().toISOString() }, ...state.sessions.filter((x) => x.id !== s.id)]) });
  },
  removeSession(id: string) {
    set({ sessions: state.sessions.filter((x) => x.id !== id) });
  },
  addAgent(a: AgentInfo) {
    set({ agents: dedupeById([...state.agents.filter((x) => x.id !== a.id), a]) });
  },
  updateAgent(a: AgentInfo) {
    set({ agents: state.agents.map((x) => (x.id === a.id ? a : x)) });
  },
  removeAgent(id: string) {
    set({ agents: state.agents.filter((x) => x.id !== id) });
  },
  agent(id?: string | null) {
    return (
      state.agents.find((a) => a.id === id) ??
      state.agents.find((a) => a.isDefault) ??
      state.agents[0]
    );
  },
};

export function useWorkspaceStore(): State {
  const s = useSyncExternalStore(
    (f) => {
      subs.add(f);
      return () => subs.delete(f);
    },
    () => state,
    () => state,
  );
  useEffect(() => {
    startAuthSync();
    if (workspaceOwner) void loadWorkspace();
  }, []);
  return s;
}
