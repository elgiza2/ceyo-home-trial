import type { RecordingOrigin } from "@/lib/audio/agentVoice";
/** @doc Live AgentSky session: history + SSE stream, running state, stop, and a send queue
 *  that lets the user type while the agent works (queued messages go out when it finishes).
 *  Phase 3: a failed send stays visible with retry (same client id, so the
 *  retry is idempotent), connection state is surfaced instead of silent
 *  hangs, stream bursts are coalesced per frame, and stop is double-tap safe. */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { agentApi, onSessionChanged, openStream, type AgentRequest, type RawEvent } from "@/lib/agentsky/client";
import { readCache, writeCache } from "@/lib/offlineCache";
import { buildTranscript, threadLanguage, type Lang } from "@/lib/agentsky/transcript";
import { insertLiveEvents, orderHistoryEvents } from "@/lib/agentsky/orderEvents";
import { createTapGuard, reconnectDelayMs, withTimeout } from "@/lib/chat/chatStability";
import { HISTORY_FIRST_PAGE, HISTORY_LIMIT, type HistoryCursor } from "@/lib/agentsky/historyPaging";
import { capHistorySegments, trimHistoryForCache } from "@/lib/agentsky/historyCache";

export type Queued = { id: string; text: string; images: string[] };
export type ConnectionState = "online" | "offline" | "reconnecting";

const NETWORKISH = /fetch|network|timed out|timeout|connection|offline|load failed/i;

/** Known English operational errors get a clear Arabic line in Arabic chats. */
export function localizeChatError(message: string, lang: Lang): string {
  if (lang !== "ar") return message;
  if (/connection dropped|fetch failed|network|offline/i.test(message)) return "الاتصال وقع لحظة. رسالتك محفوظة — دوس إعادة المحاولة وهكمل من حيث وقفت.";
  if (/timed out|timeout|stalled/i.test(message)) return "الرد أخد وقت طويل والاتصال وقف. رسالتك محفوظة — دوس إعادة المحاولة.";
  if (/something went wrong|couldn't finish|could not/i.test(message)) return "حصلت مشكلة ومقدرتش أكمل الرد ده. رسالتك محفوظة — دوس إعادة المحاولة.";
  return message;
}

export function useAgentSession(sessionId: string | null, lang: Lang, botIdHint?: string | null) {
  const [events, setEvents] = useState<RawEvent[]>([]);
  const [running, setRunning] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [queue, setQueue] = useState<Queued[]>([]);
  const [requests, setRequests] = useState<AgentRequest[]>([]);
  const [stopping, setStopping] = useState(false);
  const [connection, setConnection] = useState<ConnectionState>(() => (typeof navigator !== "undefined" && navigator.onLine === false ? "offline" : "online"));
  const seen = useRef(new Set<string>());
  const generation = useRef(0);
  const historyRequest = useRef(0);
  const sidRef = useRef(sessionId);
  sidRef.current = sessionId;
  const tapGuard = useRef(createTapGuard(700));
  const failedPayloads = useRef(new Map<string, { text: string; images: string[]; origin: RecordingOrigin }>());
  const lastEventAt = useRef(Date.now());

  const botHintRef = useRef(botIdHint);
  botHintRef.current = botIdHint;
  const reloadFlight = useRef<{ key: string; promise: Promise<void>; dirty: boolean; dirtyFull: boolean } | null>(null);
  const olderCancel = useRef<(() => void) | null>(null);

  /** Cache a complete history snapshot; when it exceeds the cache cap keep
   *  the newest complete segments that fit instead of dropping the cache
   *  entirely (long chats then still open instantly). */
  const cacheHistory = useCallback((sid: string, snapshot: RawEvent[]) => {
    // Never poison the cache with an empty snapshot: one bad/empty history
    // response used to erase the whole chat on screen AND on next open.
    if (!snapshot.length) return;
    if (writeCache("events:v3:" + sid, snapshot)) return;
    for (const budget of [380, 300, 200]) {
      const trimmed = trimHistoryForCache(snapshot, budget * 1024);
      if (trimmed.length && trimmed !== snapshot && writeCache("events:v3:" + sid, trimmed)) return;
    }
  }, []);

  const applyHistory = useCallback((sid: string, r: { events: RawEvent[]; status: string; hasMore?: boolean; oldest?: HistoryCursor | null }, mode: "first" | "full") => {
    setConnection((c) => (navigator.onLine === false ? "offline" : "online"));
    setEvents((previous) => {
      // An empty snapshot never replaces a chat already on screen (bad
      // thread selection / transient empty read made the whole chat vanish).
      if (!r.events.length && previous.length) return previous;
      const ids = new Set(r.events.map((e) => e.id));
      // A history request can finish before a just-sent message is persisted.
      // Failed sends are retained too: they are the user's words, never dropped.
      // Only unconfirmed sends survive a snapshot: a confirmed user row
      // missing from fresh history was deleted or fell out of the window —
      // retaining it resurrects stale/duplicate bubbles forever.
      const retained = previous.filter((e) => e.type === "user.message" && !ids.has(e.id) && ((e as any).delivery === "sending" || (e as any).delivery === "failed"));
      let next: RawEvent[];
      if (r.status === "running" && previous.length) {
        // While running, never replace the live stream with an older database snapshot.
        next = orderHistoryEvents([...previous, ...r.events.filter((e) => !previous.some((p) => p.id === e.id))]);
      } else if (mode === "first" && r.hasMore && previous.length) {
        // First page only: keep the older history already on screen (the
        // cached snapshot) ahead of the fresh page; the background older
        // page then replaces it with the real thing. Once idle the page is
        // final for its range — live copies inside it are dropped, as in a
        // full reload, so a reply never replays under different ids.
        const cut = previous.findIndex((e) => ids.has(e.id));
        const keptOlder = (cut === -1 ? previous : previous.slice(0, cut)).filter((e) => !ids.has(e.id));
        next = capHistorySegments(orderHistoryEvents([...keptOlder, ...r.events, ...retained]), HISTORY_LIMIT + 10);
      } else {
        // Once idle, the database snapshot is final: previous live events carry different
        // ids than their persisted copies, so keeping them would replay the whole reply.
        next = orderHistoryEvents([...r.events, ...retained]);
      }
      seen.current = new Set(next.map((e) => e.id));
      return next;
    });
    setRunning(r.status === "running");
    // Cache complete history, never the last N stream chunks: cutting a reply
    // drops its opening text, cards and message identity on the next mount.
    // A first page with more behind it is cached only once the background
    // page completes the snapshot (see scheduleOlder).
    if (r.status !== "running" && (mode === "full" || !r.hasMore)) cacheHistory(sid, r.events);
  }, [cacheHistory]);

  /** Background completion of an initial first page: fetch the older
   *  messages on idle so first paint and scrolling are never competing
   *  with a 110-message payload, then merge and cache the full snapshot. */
  const scheduleOlder = useCallback((sid: string, opened: number, first: { events: RawEvent[]; status: string; oldest?: HistoryCursor | null }) => {
    if (!first.oldest) return;
    olderCancel.current?.();
    let cancelled = false;
    const run = () => {
      if (cancelled) return;
      void (async () => {
        try {
          const older = await withTimeout(agentApi.events(sid, { limit: HISTORY_LIMIT - HISTORY_FIRST_PAGE, before: first.oldest!, botIdHint: botHintRef.current }), 30_000, "Loading the chat timed out");
          if (cancelled || sidRef.current !== sid || generation.current !== opened) return;
          setEvents((previous) => {
            const next = capHistorySegments(orderHistoryEvents([...older.events, ...previous]), HISTORY_LIMIT + 10);
            seen.current = new Set(next.map((e) => e.id));
            return next;
          });
          if (first.status !== "running") cacheHistory(sid, orderHistoryEvents([...older.events, ...first.events]));
        } catch { /* the first page is already usable; a later reload retries */ }
      })();
    };
    if (typeof requestIdleCallback === "function") {
      const handle = requestIdleCallback(run, { timeout: 1500 });
      olderCancel.current = () => { cancelled = true; cancelIdleCallback(handle); };
    } else {
      const handle = setTimeout(run, 300);
      olderCancel.current = () => { cancelled = true; clearTimeout(handle); };
    }
  }, [cacheHistory]);

  const reload = useCallback((sid: string, mode: "first" | "full" = "full"): Promise<void> => {
    // Coalesce reloads: idle + background-job + action-completed + online
    // often fire together and each used to refetch the whole history.
    // Callers joining an in-flight reload mark it dirty so exactly one
    // trailing fetch runs with the newest state; a full request upgrades
    // a first-page flight's trailing fetch to full.
    const opened = generation.current;
    const key = sid + ":" + opened;
    const flight = reloadFlight.current;
    if (flight && flight.key === key) {
      flight.dirty = true;
      if (mode === "full") flight.dirtyFull = true;
      return flight.promise;
    }
    const entry: { key: string; promise: Promise<void>; dirty: boolean; dirtyFull: boolean } = { key, promise: Promise.resolve(), dirty: false, dirtyFull: false };
    entry.promise = (async () => {
      let nextMode = mode;
      for (let attempt = 0; ; attempt++) {
        try {
          const request = ++historyRequest.current;
          const r = await withTimeout(agentApi.events(sid, { limit: nextMode === "first" ? HISTORY_FIRST_PAGE : HISTORY_LIMIT, botIdHint: botHintRef.current }), 30_000, "Loading the chat timed out");
          if (sidRef.current === sid && generation.current === opened && historyRequest.current === request) {
            applyHistory(sid, r, nextMode);
            if (nextMode === "first" && r.hasMore) scheduleOlder(sid, opened, r);
          }
        } catch (e) {
          if (attempt === 0) throw e;
          /* trailing refresh failed: history on screen stays, next trigger retries */
        }
        if (!entry.dirty) break;
        entry.dirty = false;
        nextMode = entry.dirtyFull ? "full" : nextMode;
        entry.dirtyFull = false;
        if (sidRef.current !== sid || generation.current !== opened) break;
      }
    })().finally(() => { if (reloadFlight.current === entry) reloadFlight.current = null; });
    reloadFlight.current = entry;
    return entry.promise;
  }, [applyHistory, scheduleOlder]);

  const loadRequests = useCallback(async (sid: string) => {
    const opened = generation.current;
    try {
      const r = await agentApi.requests(sid);
      if (sidRef.current === sid && generation.current === opened) setRequests(r.requests);
    } catch {
      /* optional */
    }
  }, []);

  // Browser online/offline: show it, and resume (history catch-up) the moment
  // the network returns instead of waiting for the next poll.
  useEffect(() => {
    const onOnline = () => {
      setConnection("reconnecting");
      const sid = sidRef.current;
      if (sid) void reload(sid).then(() => setConnection("online")).catch(() => setConnection("reconnecting"));
      else setConnection("online");
    };
    const onOffline = () => setConnection("offline");
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => { window.removeEventListener("online", onOnline); window.removeEventListener("offline", onOffline); };
  }, [reload]);

  useEffect(() => {
    generation.current++;
    // Show the last saved conversation instantly, then refresh in the background.
    const cached = sessionId ? readCache<RawEvent[]>("events:v3:" + sessionId) : null;
    const initial = Array.isArray(cached) ? cached.filter((e) => e && typeof e.id === "string") : [];
    setEvents(initial);
    setRunning(false);
    setQueue([]);
    setRequests([]);
    setError(null);
    seen.current = new Set(initial.map((e) => e.id));
    setLoading(false);
    if (!sessionId) return;
    const sid = sessionId;
    const ctl = new AbortController();
    let retry = 0;
    setLoading(true);
    reload(sid, "first")
      .catch((e) => {
        if (ctl.signal.aborted) return;
        setError(localizeChatError(e.message, lang));
        if (NETWORKISH.test(e.message || "")) setConnection(navigator.onLine === false ? "offline" : "reconnecting");
      })
      .finally(() => { if (!ctl.signal.aborted) setLoading(false); });
    void loadRequests(sid);

    // Stream bursts (token chunks) coalesce into one state update per frame;
    // a lone event still lands immediately.
    let pending: RawEvent[] = [];
    let frame = 0;
    let lastFlush = 0;
    const flushPending = () => {
      frame = 0;
      lastFlush = Date.now();
      if (!pending.length) return;
      const batch = pending;
      pending = [];
      setEvents((prev) => insertLiveEvents(prev, batch));
    };
    const queueEvent = (e: RawEvent) => {
      pending.push(e);
      if (Date.now() - lastFlush >= 16) { flushPending(); return; }
      if (!frame) frame = requestAnimationFrame(flushPending);
    };

    const loop = async () => {
      while (!ctl.signal.aborted) {
        try {
          await openStream(
            sid,
            (e) => {
              if (ctl.signal.aborted || sidRef.current !== sid) return;
              retry = 0;
              lastEventAt.current = Date.now();
              if (e.type === "session.reconnecting") { setConnection("reconnecting"); return; }
              if (!e.id) return;
              // Status toggles apply even for an already-seen id: history can
              // contain the synthesized idle copy first, and dropping the
              // live terminal event left "thinking" under a finished reply.
              if (e.type === "session.status_running") setRunning(true);
              if (seen.current.has(e.id)) {
                if (e.type === "session.status_idle" || e.type === "session.error") { setRunning(false); setStopping(false); }
                return;
              }
              if (e.type === "session.error") setError(localizeChatError(typeof (e as any).message === "string" ? (e as any).message : "The agent could not reply. Your message is saved.", lang));
              if (e.type === "session.status_idle" || e.type === "session.error") {
                setRunning(false);
                setStopping(false);
                setConnection(navigator.onLine === false ? "offline" : "online");
                setTimeout(() => {
                  if (ctl.signal.aborted || sidRef.current !== sid) return;
                  void reload(sid).catch(() => {});
                  void loadRequests(sid);
                }, 600);
              }
              seen.current.add(e.id);
              queueEvent(e);
            },
            ctl.signal,
          );
        } catch {
          if (ctl.signal.aborted) return;
        }
        retry++;
        if (navigator.onLine === false) setConnection("offline");
        else if (retry > 1) setConnection("reconnecting");
        await new Promise((r) => setTimeout(r, reconnectDelayMs(retry)));
        if (!ctl.signal.aborted) await reload(sid).catch(() => {});
      }
    };
    void loop();
    return () => {
      generation.current++;
      olderCancel.current?.();
      ctl.abort();
      if (frame) cancelAnimationFrame(frame);
      pending = [];
    };
  }, [sessionId, reload, loadRequests, lang]);

  // Typing-indicator watchdog: a running reply emits events (text, tool
  // calls, 20s progress heartbeats). 90s of total silence means the stream
  // died without a terminal event — reload history, which sets running
  // from the server's real status and clears the indicator if it finished.
  useEffect(() => {
    if (!running || !sessionId) return;
    lastEventAt.current = Date.now();
    const timer = window.setInterval(() => {
      if (Date.now() - lastEventAt.current < 90_000) return;
      lastEventAt.current = Date.now();
      const sid = sidRef.current;
      if (sid) void reload(sid).catch(() => { setRunning(false); setStopping(false); });
    }, 15_000);
    return () => window.clearInterval(timer);
  }, [running, sessionId, reload]);

  // A background job finished for this chat: show its result.
  useEffect(() => onSessionChanged((sid) => { if (sid === sidRef.current) void reload(sid).catch(() => {}); }), [reload]);
  useEffect(() => {
    const refresh = () => { const sid = sidRef.current; if (sid) void reload(sid).catch(() => {}); };
    window.addEventListener("ceyo-action-completed", refresh);
    return () => window.removeEventListener("ceyo-action-completed", refresh);
  }, [reload]);

  const sendNow = useCallback(async (text: string, images: string[] = [], origin: RecordingOrigin = {}, existingId?: string) => {
    const sid = sidRef.current;
    if (!sid) return;
    const id = existingId ?? crypto.randomUUID();
    const optimistic: RawEvent = {
      id, type: "user.message", ...origin, at: new Date().toISOString(), delivery: "sending",
      content: [{ type: "text", text }, ...images.map((url) => ({ type: "image", source: { type: "url", url } }))],
    };
    if (!existingId) {
      seen.current.add(id);
      setEvents((previous) => insertLiveEvents(previous, [optimistic]));
    } else {
      setEvents((previous) => previous.map((e) => (e.id === id ? optimistic : e)));
    }
    setError(null);
    setRunning(true);
    try {
      const saved = await agentApi.send(sid, text, images, id, origin);
      failedPayloads.current.delete(id);
      if (sidRef.current !== sid) return;
      seen.current.delete(id);
      seen.current.add(saved.id);
      setEvents((previous) => orderHistoryEvents(previous.flatMap((event) => {
        if (event.id === id) return [{ ...saved, id, delivery: undefined }];
        if (event.id === saved.id) return [];
        return [event];
      })));
    } catch (e: any) {
      // The message stays on screen, marked failed, with its payload kept for
      // an idempotent retry (same client id — no duplicate if it did land).
      failedPayloads.current.set(id, { text, images, origin });
      if (sidRef.current !== sid) return;
      setEvents((previous) => previous.map((event) => (event.id === id ? { ...event, delivery: "failed" as const } : event)));
      setRunning(false);
      setError(localizeChatError(e.message || "Could not send", lang));
      if (NETWORKISH.test(e.message || "")) setConnection(navigator.onLine === false ? "offline" : "reconnecting");
    }
  }, [lang]);

  /** While running, messages wait in the queue and go out automatically when the agent finishes. */
  const send = useCallback(
    (text: string, images: string[] = [], origin: RecordingOrigin = {}) => {
      // Messages sent while the bot works go straight in and steer the same run.
      void sendNow(text, images, origin);
    },
    [sendNow],
  );

  /** Retry a failed send with its original client id (idempotent). */
  const retrySend = useCallback((id: string) => {
    const payload = failedPayloads.current.get(id);
    if (!payload) return;
    const release = tapGuard.current.claimAsync(`retry:${id}`);
    if (!release) return;
    void sendNow(payload.text, payload.images, payload.origin, id).finally(release);
  }, [sendNow]);

  const discardFailed = useCallback((id: string) => {
    failedPayloads.current.delete(id);
    seen.current.delete(id);
    setEvents((previous) => previous.filter((e) => e.id !== id));
  }, []);

  useEffect(() => {
    if (running || stopping || !queue.length) return;
    const [next, ...rest] = queue;
    setQueue(rest);
    void sendNow(next.text, next.images);
  }, [running, stopping, queue, sendNow]);

  const stop = useCallback(async () => {
    const sid = sidRef.current;
    if (!sid) return;
    const release = tapGuard.current.claimAsync(`stop:${sid}`);
    if (!release) return;
    setStopping(true);
    try {
      await agentApi.interrupt(sid);
    } catch (e: any) {
      setError(localizeChatError(e.message || "Could not stop", lang));
    } finally {
      release();
    }
    // the idle event clears running; fall back if it never arrives
    setTimeout(() => {
      setStopping(false);
      setRunning(false);
    }, 8000);
  }, [lang]);

  const unqueue = (id: string) => setQueue((q) => q.filter((x) => x.id !== id));

  const sendInternal = useCallback(async (text: string) => {
    const sid = sidRef.current;
    if (!sid) return;
    setError(null);
    setRunning(true);
    try { await agentApi.sendInternal(sid, text); }
    catch (e) {
      if (sidRef.current !== sid) return;
      setRunning(false);
      setError(localizeChatError(e instanceof Error ? e.message : "Could not continue the task", lang));
    }
  }, [lang]);

  /** Safe retry of the reply itself: no new user message, no duplicate run. */
  const retryReply = useCallback(async () => {
    const sid = sidRef.current;
    if (!sid) return;
    const release = tapGuard.current.claimAsync(`retry-reply:${sid}`);
    if (!release) return;
    setError(null);
    setRunning(true);
    try {
      const r = await agentApi.retryReply(sid);
      if (r.status === "idle") { setRunning(false); void reload(sid).catch(() => {}); }
    } catch (e) {
      setRunning(false);
      setError(localizeChatError(e instanceof Error ? e.message : "Could not retry", lang));
    } finally {
      release();
    }
  }, [lang, reload]);

  /** Edit/delete the user's own message, optimistic with rollback on failure. */
  const editMessage = useCallback(async (id: string, text: string) => {
    const release = tapGuard.current.claimAsync(`edit:${id}`);
    if (!release) return;
    const before = events;
    setEvents((previous) => previous.map((e) => (e.id === id && e.type === "user.message"
      ? { ...e, edited: true, content: [{ type: "text", text }, ...(e.content || []).filter((c: any) => c.type === "image")] }
      : e)));
    try {
      await agentApi.editMessage(id, text);
    } catch (e) {
      setEvents(before);
      setError(localizeChatError(e instanceof Error ? e.message : "Could not edit", lang));
      throw e;
    } finally {
      release();
    }
  }, [events, lang]);

  const deleteMessage = useCallback(async (id: string) => {
    const release = tapGuard.current.claimAsync(`delete:${id}`);
    if (!release) return;
    const before = events;
    setEvents((previous) => previous.map((e) => (e.id === id && e.type === "user.message"
      ? { ...e, deleted: true, content: [{ type: "text", text: "" }] }
      : e)));
    try {
      await agentApi.deleteMessage(id);
    } catch (e) {
      setEvents(before);
      setError(localizeChatError(e instanceof Error ? e.message : "Could not delete", lang));
      throw e;
    } finally {
      release();
    }
  }, [events, lang]);

  const turns = useMemo(() => buildTranscript(events, threadLanguage(events, lang), running), [events, lang, running]);

  return { turns, running, loading, error, queue, unqueue, send, sendInternal, stop, stopping, requests, setRequests, connection, retrySend, discardFailed, retryReply, editMessage, deleteMessage };
}
