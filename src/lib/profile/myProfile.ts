/** @doc The signed-in person's profile (name, username, photo): cached per account for instant display, refreshed from the database, and shared by every screen. */
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { USERNAME_RE, normalizeUsername } from "@/lib/people/peopleApi";
import { getAuthState } from "@/lib/authStore";

export type MyProfile = { id: string; email: string; displayName: string; username: string | null; avatarUrl: string };
const KEY = "ceyo_my_profile_v1";
const EVENT = "ceyo-profile-changed";
const db = supabase as any;

function readCache(): MyProfile | null {
  try { const v = JSON.parse(localStorage.getItem(KEY) || "null"); return v && typeof v.id === "string" && v.id === getAuthState().userId ? v : null; } catch { return null; }
}
function writeCache(p: MyProfile) {
  // Never persist/announce a profile that is no longer the signed-in
  // account (slow fetch finishing after an account switch). A null auth
  // userId means auth has not published yet; the session user that
  // produced this profile is still authoritative then.
  const currentId = getAuthState().userId;
  if (currentId && currentId !== p.id) return;
  const next = JSON.stringify(p);
  let previous: string | null = null;
  try { previous = localStorage.getItem(KEY); localStorage.setItem(KEY, next); } catch { /* cache is optional */ }
  // Every settings mount refetched and re-dispatched the same profile,
  // re-rendering every listener. Only announce real changes.
  if (previous !== next) window.dispatchEvent(new CustomEvent(EVENT, { detail: p }));
}

let inflight: Promise<MyProfile | null> | null = null;
let inflightFor: string | null = null;
let loadedAt = 0;
let loadedFor: string | null = null;
export function loadMyProfile(force = false): Promise<MyProfile | null> {
  // Settings main/account mount this on every visit; a profile fetched
  // seconds ago does not need another session+row round trip per tap.
  if (!force && loadedFor && loadedFor === getAuthState().userId && Date.now() - loadedAt < 60_000) {
    const cached = readCache();
    if (cached) return Promise.resolve(cached);
  }
  // Single-flight per account: a load started for the previous account
  // must not be handed to the next account after a switch.
  const requestedFor = getAuthState().userId;
  if (inflight && inflightFor !== requestedFor) inflight = null;
  inflightFor = requestedFor;
  if (inflight) return inflight;
  const request = (async () => {
    const { data } = await supabase.auth.getSession();
    const user = data.session?.user;
    if (!user) return null;
    if (requestedFor && user.id !== requestedFor) return loadMyProfile(force);
    const meta = (user.user_metadata || {}) as Record<string, string>;
    const { data: row } = await db.from("profiles").select("display_name,username,avatar_url").eq("id", user.id).maybeSingle();
    const p: MyProfile = {
      id: user.id, email: user.email || "",
      displayName: row?.display_name || meta.full_name || meta.name || "",
      username: row?.username ?? null,
      avatarUrl: row?.avatar_url || meta.avatar_url || meta.picture || "",
    };
    const currentId = getAuthState().userId;
    if (currentId && currentId !== p.id) return null;
    loadedAt = Date.now();
    loadedFor = p.id;
    writeCache(p);
    return p;
  })();
  inflight = request;
  void request.finally(() => { if (inflight === request) inflight = null; }).catch(() => {});
  return request;
}

export async function updateMyProfile(patch: { avatarUrl?: string; username?: string; displayName?: string }): Promise<MyProfile> {
  const current = (await loadMyProfile(true)) || null;
  if (!current) throw new Error("Sign in required");
  const row: Record<string, string> = {};
  if (patch.avatarUrl !== undefined) { if (patch.avatarUrl.length > 400_000) throw new Error("This photo is too large"); row.avatar_url = patch.avatarUrl; }
  if (patch.displayName !== undefined) { const n = patch.displayName.trim(); if (n.length < 2 || n.length > 40) throw new Error("Name must be 2–40 characters"); row.display_name = n; }
  if (patch.username !== undefined) { const u = normalizeUsername(patch.username); if (!USERNAME_RE.test(u)) throw new Error("Username: 3–20 lowercase letters, numbers or _"); row.username = u; }
  const r = await db.from("profiles").update(row).eq("id", current.id).select("id");
  if (r.error) throw new Error(/duplicate|unique/i.test(r.error.message) ? "This username is taken" : r.error.message);
  if (!r.data?.length) throw new Error("Sign in required");
  const next: MyProfile = { ...current, ...(row.avatar_url !== undefined ? { avatarUrl: row.avatar_url } : {}), ...(row.display_name ? { displayName: row.display_name } : {}), ...(row.username ? { username: row.username } : {}) };
  writeCache(next);
  return next;
}

/** True when nobody else uses this username (case-insensitive). */
export async function usernameAvailable(value: string): Promise<boolean> {
  const u = normalizeUsername(value);
  if (!USERNAME_RE.test(u)) return false;
  const { data } = await db.rpc("search_people", { p_query: u });
  return !(data || []).some((r: { username: string }) => r.username === u);
}

export function useMyProfile(): MyProfile | null {
  // Start from cache so the account row paints once, with real data,
  // instead of placeholder -> cache -> network (three renders per mount).
  const [p, setP] = useState<MyProfile | null>(() => readCache());
  useEffect(() => {
    const on = (e: Event) => setP((e as CustomEvent<MyProfile>).detail);
    window.addEventListener(EVENT, on);
    void loadMyProfile().then((v) => v && setP(v)).catch(() => {});
    return () => window.removeEventListener(EVENT, on);
  }, []);
  return p;
}

export function clearMyProfileCache() { try { localStorage.removeItem(KEY); } catch { /* optional */ } }
