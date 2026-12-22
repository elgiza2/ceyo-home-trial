import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/** The signed-in profile: load, update validation, username checks, cache. */

const dbState = vi.hoisted(() => ({
  authUserId: "user-1" as string | null,
  sessionUser: null as null | {
    id: string;
    email: string;
    user_metadata: Record<string, string>;
  },
  profileRow: null as null | { display_name: string | null; username: string | null; avatar_url: string | null },
  updateError: null as { message: string } | null,
  updateArgs: null as Record<string, unknown> | null,
  searchRows: [] as Array<{ username: string }>,
  getSessionCalls: 0,
}));

function chain(): any {
  const c: any = {};
  c.select = () => c;
  c.eq = () => c;
  c.maybeSingle = async () => ({ data: dbState.profileRow, error: null });
  c.update = (row: Record<string, unknown>) => {
    dbState.updateArgs = row;
    return { eq: () => ({ select: async () => ({ data: dbState.updateError ? null : [{ id: "user-1" }], error: dbState.updateError }) }) };
  };
  return c;
}
const rpc = vi.hoisted(() => vi.fn(async (name: string) => {
  if (name === "search_people") return { data: dbState.searchRows };
  return { data: null };
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: {
      getSession: async () => {
        dbState.getSessionCalls += 1;
        return { data: { session: dbState.sessionUser ? { user: dbState.sessionUser } : null } };
      },
    },
    rpc,
    from: () => chain(),
  },
}));
vi.mock("@/lib/authStore", () => ({
  getAuthState: () => ({ userId: dbState.authUserId }),
}));

import { clearMyProfileCache, loadMyProfile, updateMyProfile, usernameAvailable } from "./myProfile";

const sessionUser = (over: Partial<{ id: string; email: string; user_metadata: Record<string, string> }> = {}) => ({
  id: "user-1",
  email: "hamza@example.com",
  user_metadata: {},
  ...over,
});

beforeEach(() => {
  localStorage.clear();
  dbState.authUserId = "user-1";
  dbState.sessionUser = sessionUser();
  dbState.profileRow = { display_name: "Hamza", username: "hamza", avatar_url: "av-1" };
  dbState.updateError = null;
  dbState.updateArgs = null;
  dbState.searchRows = [];
  dbState.getSessionCalls = 0;
  rpc.mockClear();
});
afterEach(() => {
  localStorage.clear();
});

describe("loadMyProfile", () => {
  it("returns the merged profile from the row and session", async () => {
    await expect(loadMyProfile()).resolves.toEqual({
      id: "user-1",
      email: "hamza@example.com",
      displayName: "Hamza",
      username: "hamza",
      avatarUrl: "av-1",
    });
  });
  it("falls back to auth metadata when the row is missing", async () => {
    dbState.profileRow = null;
    dbState.sessionUser = sessionUser({
      user_metadata: { full_name: "Hamza Hassan", avatar_url: "meta-av" },
    });
    await expect(loadMyProfile()).resolves.toEqual({
      id: "user-1",
      email: "hamza@example.com",
      displayName: "Hamza Hassan",
      username: null,
      avatarUrl: "meta-av",
    });
  });
  it("prefers meta.name, then meta.picture, then empty strings", async () => {
    dbState.profileRow = { display_name: null, username: null, avatar_url: null };
    dbState.sessionUser = sessionUser({ user_metadata: { name: "H", picture: "pic-1" } });
    const p = await loadMyProfile();
    expect(p?.displayName).toBe("H");
    expect(p?.avatarUrl).toBe("pic-1");
    dbState.sessionUser = sessionUser({ user_metadata: {} });
    localStorage.clear();
    // A fresh load is needed after changing the session; the module caches
    // nothing across calls except the in-flight promise, which is settled.
    const p2 = await loadMyProfile();
    expect(p2?.displayName).toBe("");
    expect(p2?.avatarUrl).toBe("");
    expect(p2?.email).toBe("hamza@example.com");
  });
  it("returns null when signed out", async () => {
    dbState.sessionUser = null;
    await expect(loadMyProfile()).resolves.toBeNull();
  });
  it("returns null when the session has no user", async () => {
    dbState.sessionUser = null;
    await expect(loadMyProfile()).resolves.toBeNull();
  });
  it("writes the profile to the cache and dispatches the change event", async () => {
    const seen: unknown[] = [];
    const on = (e: Event) => seen.push((e as CustomEvent).detail);
    window.addEventListener("ceyo-profile-changed", on);
    const p = await loadMyProfile();
    window.removeEventListener("ceyo-profile-changed", on);
    expect(JSON.parse(localStorage.getItem("ceyo_my_profile_v1") || "null")).toEqual(p);
    expect(seen).toHaveLength(1);
    expect((seen[0] as { id: string }).id).toBe("user-1");
  });
  it("dedupes concurrent loads into one session read", async () => {
    const [a, b] = await Promise.all([loadMyProfile(), loadMyProfile()]);
    expect(a).toEqual(b);
    expect(dbState.getSessionCalls).toBe(1);
  });
  it("uses an empty email when the session has none", async () => {
    dbState.sessionUser = sessionUser({ email: "" });
    const p = await loadMyProfile();
    expect(p?.email).toBe("");
  });
});

describe("updateMyProfile", () => {
  it("updates the display name (trimmed) and returns the merged profile", async () => {
    const next = await updateMyProfile({ displayName: "  Hamza Hassan  " });
    expect(next.displayName).toBe("Hamza Hassan");
    expect(dbState.updateArgs).toEqual({ display_name: "Hamza Hassan" });
  });
  it("updates the username normalized to lowercase", async () => {
    const next = await updateMyProfile({ username: "  @New_Name " });
    expect(next.username).toBe("new_name");
    expect(dbState.updateArgs).toEqual({ username: "new_name" });
  });
  it("updates the avatar url", async () => {
    const next = await updateMyProfile({ avatarUrl: "data:image/jpeg;base64,abc" });
    expect(next.avatarUrl).toBe("data:image/jpeg;base64,abc");
    expect(dbState.updateArgs).toEqual({ avatar_url: "data:image/jpeg;base64,abc" });
  });
  it("updates several fields at once", async () => {
    const next = await updateMyProfile({ displayName: "Hassan", username: "hassan" });
    expect(next).toMatchObject({ displayName: "Hassan", username: "hassan" });
    expect(dbState.updateArgs).toEqual({ display_name: "Hassan", username: "hassan" });
  });
  it("accepts a 2-char and a 40-char name", async () => {
    await expect(updateMyProfile({ displayName: "Ha" })).resolves.toMatchObject({ displayName: "Ha" });
    await expect(updateMyProfile({ displayName: "H".repeat(40) })).resolves.toMatchObject({
      displayName: "H".repeat(40),
    });
  });
  it.each(["H", "H".repeat(41), "   ", ""])("rejects display name %s", async (name) => {
    await expect(updateMyProfile({ displayName: name as string })).rejects.toThrow(
      "Name must be 2–40 characters",
    );
  });
  it.each(["ab", "a".repeat(21), "has space", "UPPER name!", ""])(
    "rejects username %s",
    async (name) => {
      await expect(updateMyProfile({ username: name as string })).rejects.toThrow(
        "Username: 3–20 lowercase letters, numbers or _",
      );
    },
  );
  it("rejects an avatar over 400,000 chars", async () => {
    await expect(updateMyProfile({ avatarUrl: "x".repeat(400_001) })).rejects.toThrow(
      "This photo is too large",
    );
    await expect(updateMyProfile({ avatarUrl: "x".repeat(400_000) })).resolves.toBeTruthy();
  });
  it("maps a duplicate username error to 'taken'", async () => {
    dbState.updateError = { message: "duplicate key value" };
    await expect(updateMyProfile({ username: "taken" })).rejects.toThrow("This username is taken");
    dbState.updateError = { message: "Unique constraint failed" };
    await expect(updateMyProfile({ username: "taken" })).rejects.toThrow("This username is taken");
  });
  it("passes other update errors through", async () => {
    dbState.updateError = { message: "db down" };
    await expect(updateMyProfile({ displayName: "Hamza" })).rejects.toThrow("db down");
  });
  it("throws when signed out", async () => {
    dbState.sessionUser = null;
    await expect(updateMyProfile({ displayName: "Hamza" })).rejects.toThrow("Sign in required");
  });
  it("writes the new profile to the cache", async () => {
    await updateMyProfile({ displayName: "New Name" });
    expect(JSON.parse(localStorage.getItem("ceyo_my_profile_v1") || "{}").displayName).toBe("New Name");
  });
});

describe("usernameAvailable", () => {
  it("returns true when nobody has the name", async () => {
    dbState.searchRows = [{ username: "other" }];
    await expect(usernameAvailable("maya")).resolves.toBe(true);
    expect(rpc).toHaveBeenCalledWith("search_people", { p_query: "maya" });
  });
  it("returns false when the name is taken (exact match)", async () => {
    dbState.searchRows = [{ username: "maya" }, { username: "maya2" }];
    await expect(usernameAvailable("maya")).resolves.toBe(false);
  });
  it("normalizes case before checking", async () => {
    dbState.searchRows = [{ username: "maya" }];
    await expect(usernameAvailable("  @MAYA ")).resolves.toBe(false);
    expect(rpc).toHaveBeenCalledWith("search_people", { p_query: "maya" });
  });
  it("returns true when the search returns nothing", async () => {
    dbState.searchRows = [];
    await expect(usernameAvailable("maya")).resolves.toBe(true);
  });
  it.each(["ab", "a".repeat(21), "has space", ""])("returns false for invalid %s", async (name) => {
    await expect(usernameAvailable(name as string)).resolves.toBe(false);
  });
});

describe("clearMyProfileCache", () => {
  it("removes the cached profile", async () => {
    await loadMyProfile();
    expect(localStorage.getItem("ceyo_my_profile_v1")).not.toBeNull();
    clearMyProfileCache();
    expect(localStorage.getItem("ceyo_my_profile_v1")).toBeNull();
  });
  it("is safe when nothing is cached", () => {
    expect(() => clearMyProfileCache()).not.toThrow();
  });
});
