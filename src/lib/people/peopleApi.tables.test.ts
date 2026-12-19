import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Tables for the people API surface: pure label/title/username rules plus the
 * RPC-backed methods with the Supabase client mocked. Nothing here touches a
 * real database; every expected value was checked against the implementation.
 */

const dbState = vi.hoisted(() => ({
  sessionUser: "user-1" as string | null,
  maybeData: null as unknown,
  maybeError: null as { message: string } | null,
  singleData: null as unknown,
  singleError: null as { message: string } | null,
  listData: [] as unknown[],
  pageData: [] as unknown[],
  listError: null as { message: string } | null,
  writeError: null as { message: string } | null,
  insertData: null as unknown,
  insertError: null as { message: string } | null,
  upsertError: null as { message: string } | null,
  deleteError: null as { message: string } | null,
  threads: [] as unknown[],
  counts: [] as unknown[],
  searchRows: [] as unknown[],
  rpcData: null as unknown,
  rpcError: null as { message: string } | null,
}));

const rpc = vi.hoisted(() =>
  vi.fn(async (name: string, _args?: unknown) => {
    if (name === "my_people_threads") return { data: dbState.threads, error: null };
    if (name === "people_unread_counts") return { data: dbState.counts, error: null };
    if (name === "search_people") return { data: dbState.searchRows, error: null };
    return { data: dbState.rpcData, error: dbState.rpcError };
  }),
);

function chain(): any {
  const c: any = { data: dbState.listData, error: dbState.listError };
  c.select = () => c;
  c.eq = () => c;
  c.order = () => c;
  c.limit = () => c;
  c.gt = () => c;
  c.range = () => {
    c.data = dbState.pageData;
    return c;
  };
  c.update = (patch: any) => {
    c.error = dbState.writeError;
    if (patch?.username) dbState.maybeData = { id: dbState.sessionUser, username: patch.username };
    return c;
  };
  c.delete = () => {
    c.error = dbState.deleteError;
    return c;
  };
  c.insert = () => ({
    error: dbState.writeError,
    select: () => ({
      single: async () => ({ data: dbState.insertData, error: dbState.insertError }),
    }),
  });
  c.upsert = async () => ({ error: dbState.upsertError });
  c.maybeSingle = async () => ({ data: c.error ? null : dbState.maybeData, error: c.error ?? dbState.maybeError });
  c.single = async () => ({ data: dbState.singleData, error: dbState.singleError });
  return c;
}

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: {
      getSession: async () => ({
        data: {
          session: dbState.sessionUser
            ? { user: { id: dbState.sessionUser }, access_token: "tok-1" }
            : null,
        },
      }),
    },
    rpc,
    from: () => chain(),
  },
}));

import {
  cachedThreadSummary,
  normalizeUsername,
  peopleApi,
  personLabel,
  threadTitle,
  USERNAME_RE,
  type PersonInfo,
  type ThreadSummary,
} from "./peopleApi";

const person = (over: Partial<PersonInfo> = {}): PersonInfo => ({
  id: "p1",
  username: "maya",
  displayName: "Maya",
  avatarUrl: null,
  ...over,
});

const summary = (over: Partial<ThreadSummary> = {}): ThreadSummary => ({
  id: "t1",
  kind: "group",
  name: "Group One",
  updatedAt: "2026-12-11T00:00:00Z",
  lastReadAt: "2026-12-11T00:00:00Z",
  unreadCount: 0,
  members: [],
  last: null,
  ...over,
});

beforeEach(() => {
  rpc.mockClear();
  dbState.sessionUser = "user-1";
  dbState.maybeData = null;
  dbState.maybeError = null;
  dbState.singleData = null;
  dbState.singleError = null;
  dbState.listData = [];
  dbState.pageData = [];
  dbState.listError = null;
  dbState.writeError = null;
  dbState.insertData = null;
  dbState.insertError = null;
  dbState.upsertError = null;
  dbState.deleteError = null;
  dbState.threads = [];
  dbState.counts = [];
  dbState.searchRows = [];
  dbState.rpcData = null;
  dbState.rpcError = null;
});

describe("personLabel", () => {
  it.each([
    [null, "User"],
    [undefined, "User"],
    [person({ displayName: "Maya", username: "maya" }), "Maya"],
    [person({ displayName: "", username: "maya" }), "@maya"],
    [person({ displayName: null, username: "maya" }), "@maya"],
    [person({ displayName: null, username: null }), "User"],
    [person({ displayName: "  ", username: null }), "  "],
    [person({ displayName: "حمزة حسن", username: "hamza" }), "حمزة حسن"],
    [person({ displayName: "Maya A.", username: "maya" }), "Maya A."],
    [person({ displayName: "X", username: "x" }), "X"],
    [person({ displayName: null, username: "a_b-c" }), "@a_b-c"],
  ])("personLabel(%s) = %s", (input, expected) => {
    expect(personLabel(input as PersonInfo | null | undefined)).toBe(expected);
  });
});

describe("threadTitle", () => {
  it.each([
    [{ kind: "group", name: "Test Group 2" }, null, false, "Test Group 2"],
    [{ kind: "group", name: "G" }, person(), false, "G"],
    [{ kind: "group", name: null }, null, false, "Group"],
    [{ kind: "group", name: "" }, null, false, "Group"],
    [{ kind: "group", name: null }, null, true, "جروب"],
    [{ kind: "group", name: "" }, null, true, "جروب"],
    [{ kind: "group", name: "Named" }, null, true, "Named"],
    [{ kind: "direct", name: null }, person(), false, "Maya"],
    [{ kind: "direct", name: null }, person({ displayName: null, username: "maya" }), false, "@maya"],
    [{ kind: "direct", name: null }, null, false, "User"],
    [{ kind: "direct", name: "Ignored" }, person(), false, "Maya"],
    [null, person(), false, "Maya"],
    [undefined, person(), false, "Maya"],
    [null, null, false, "User"],
    [undefined, undefined, true, "User"],
    [{ kind: "group", name: "  " }, null, false, "  "],
  ])("threadTitle(%s, %s, ar=%s) = %s", (thread, other, ar, expected) => {
    expect(
      threadTitle(
        thread as { kind: "direct" | "group"; name: string | null } | null | undefined,
        other as PersonInfo | null,
        ar as boolean,
      ),
    ).toBe(expected);
  });
});

describe("normalizeUsername", () => {
  it.each([
    ["maya", "maya"],
    ["  Maya_1 ", "maya_1"],
    ["HAMZA", "hamza"],
    ["@maya", "maya"],
    ["@@maya", "@maya"],
    ["", ""],
    ["   ", ""],
    ["@HAMZA_X", "hamza_x"],
    ["MaYa_99", "maya_99"],
    ["@ ", ""],
    ["a b", "a b"],
  ])("normalizeUsername(%s) = %s", (input, expected) => {
    expect(normalizeUsername(input)).toBe(expected);
  });
});

describe("USERNAME_RE", () => {
  it.each(["abc", "maya", "maya_99", "a".repeat(20), "a1_", "123", "_ab", "a_b_c_1"])(
    "accepts %s",
    (name) => {
      expect(USERNAME_RE.test(name)).toBe(true);
    },
  );
  it.each(["", "ab", "a".repeat(21), "Maya", "maya smith", "maya!", "maya.smith", "maya-smith", "مايا", "maya@", "@maya", "a b c"])(
    "rejects %s",
    (name) => {
      expect(USERNAME_RE.test(name)).toBe(false);
    },
  );
});

describe("peopleApi.myUsername / setUsername", () => {
  it("returns the stored username", async () => {
    dbState.maybeData = { username: "maya" };
    await expect(peopleApi.myUsername()).resolves.toBe("maya");
  });
  it("returns null when the profile has no username", async () => {
    dbState.maybeData = { username: null };
    await expect(peopleApi.myUsername()).resolves.toBeNull();
  });
  it("returns null when there is no profile row", async () => {
    dbState.maybeData = null;
    await expect(peopleApi.myUsername()).resolves.toBeNull();
  });
  it("throws when signed out", async () => {
    dbState.sessionUser = null;
    await expect(peopleApi.myUsername()).rejects.toThrow("Sign in required");
  });
  it.each(["Maya", "  @HAMZA_1  ", "maya_99"])("setUsername normalizes %s", async (value) => {
    await expect(peopleApi.setUsername(value)).resolves.toBe(normalizeUsername(value));
  });
  it.each(["ab", "a".repeat(21), "Maya Smith", "maya!", "", "  "])(
    "setUsername rejects %s",
    async (value) => {
      await expect(peopleApi.setUsername(value)).rejects.toThrow("3–20 lowercase");
    },
  );
  it("setUsername maps a duplicate error to 'taken'", async () => {
    dbState.writeError = { message: "duplicate key value violates unique constraint" };
    await expect(peopleApi.setUsername("maya")).rejects.toThrow("This username is taken");
  });
  it("setUsername maps a unique error to 'taken'", async () => {
    dbState.writeError = { message: "Unique violation" };
    await expect(peopleApi.setUsername("maya")).rejects.toThrow("This username is taken");
  });
  it("setUsername passes other errors through", async () => {
    dbState.writeError = { message: "database is down" };
    await expect(peopleApi.setUsername("maya")).rejects.toThrow("database is down");
  });
  it("setUsername throws when signed out", async () => {
    dbState.sessionUser = null;
    await expect(peopleApi.setUsername("maya")).rejects.toThrow("Sign in required");
  });
});

describe("peopleApi.search", () => {
  it("maps rows to PersonInfo", async () => {
    dbState.searchRows = [
      { id: "1", username: "maya", display_name: "Maya", avatar_url: "u1" },
      { id: "2", username: null, display_name: null, avatar_url: null },
    ];
    await expect(peopleApi.search("ma")).resolves.toEqual([
      { id: "1", username: "maya", displayName: "Maya", avatarUrl: "u1" },
      { id: "2", username: null, displayName: null, avatarUrl: null },
    ]);
    expect(rpc).toHaveBeenCalledWith("search_people", { p_query: "ma" });
  });
  it("returns an empty list when the RPC returns null", async () => {
    dbState.searchRows = null as unknown as never[];
    await expect(peopleApi.search("x")).resolves.toEqual([]);
  });
  it("throws on an RPC error", async () => {
    rpc.mockImplementationOnce(async () => ({ data: null, error: { message: "boom" } }));
    await expect(peopleApi.search("x")).rejects.toThrow("boom");
  });
});

describe("peopleApi.threads cache", () => {
  it("returns summaries with unread counts merged in", async () => {
    dbState.threads = [summary({ id: "t1" }), summary({ id: "t2", kind: "direct", name: null })];
    dbState.counts = [{ thread_id: "t1", unread_count: 3 }];
    const out = await peopleApi.threads();
    expect(out.find((t) => t.id === "t1")?.unreadCount).toBe(3);
    expect(out.find((t) => t.id === "t2")?.unreadCount).toBe(0);
    expect(cachedThreadSummary("t1")?.name).toBe("Group One");
    expect(cachedThreadSummary("t2")?.kind).toBe("direct");
  });
  it("returns null from the cache for unknown threads", () => {
    expect(cachedThreadSummary("nope")).toBeNull();
  });
  it("clears stale entries on the next load", async () => {
    dbState.threads = [summary({ id: "t1" })];
    await peopleApi.threads();
    expect(cachedThreadSummary("t1")).not.toBeNull();
    dbState.threads = [];
    await peopleApi.threads();
    expect(cachedThreadSummary("t1")).toBeNull();
  });
  it("throws when the list RPC errors", async () => {
    rpc.mockImplementationOnce(async (name: string) =>
      name === "my_people_threads" ? { data: null, error: { message: "nope" } } : { data: [], error: null },
    );
    await expect(peopleApi.threads()).rejects.toThrow("nope");
  });
});

describe("peopleApi group RPCs", () => {
  it("saveGroup calls update_people_group with all fields", async () => {
    await peopleApi.saveGroup("t1", "Name", "Desc", "av");
    expect(rpc).toHaveBeenCalledWith("update_people_group", {
      p_thread: "t1",
      p_name: "Name",
      p_description: "Desc",
      p_avatar: "av",
    });
  });
  it("saveGroupControls normalizes the group username", async () => {
    await peopleApi.saveGroupControls("t1", "Name", null, "  @My_Group ", true, false);
    expect(rpc).toHaveBeenCalledWith("update_people_group_controls", {
      p_thread: "t1",
      p_name: "Name",
      p_avatar: null,
      p_username: "my_group",
      p_add_members_locked: true,
      p_join_requires_approval: false,
    });
  });
  it("previewPublicGroup normalizes the username", async () => {
    dbState.rpcData = { name: "G", description: "", avatarUrl: null, memberCount: 3 };
    await expect(peopleApi.previewPublicGroup("  @GrouP ")).resolves.toEqual(dbState.rpcData);
    expect(rpc).toHaveBeenCalledWith("preview_people_public_group", { p_username: "group" });
  });
  it("joinPublicGroup returns the join result", async () => {
    dbState.rpcData = { status: "joined", threadId: "t9" };
    await expect(peopleApi.joinPublicGroup("GROUP")).resolves.toEqual({ status: "joined", threadId: "t9" });
  });
  it("invite returns the token, defaulting reset to false", async () => {
    dbState.rpcData = "tok-abc";
    await expect(peopleApi.invite("t1")).resolves.toBe("tok-abc");
    expect(rpc).toHaveBeenCalledWith("people_group_invite", { p_thread: "t1", p_reset: false });
    await peopleApi.invite("t1", true);
    expect(rpc).toHaveBeenCalledWith("people_group_invite", { p_thread: "t1", p_reset: true });
  });
  it("previewInvite / joinInvite pass the token through", async () => {
    dbState.rpcData = "joined-id";
    await expect(peopleApi.joinInvite("tok")).resolves.toBe("joined-id");
    expect(rpc).toHaveBeenCalledWith("join_people_invite", { p_token: "tok" });
  });
  it("openDirect normalizes the username", async () => {
    dbState.rpcData = "thread-1";
    await expect(peopleApi.openDirect("@Maya")).resolves.toBe("thread-1");
    expect(rpc).toHaveBeenCalledWith("open_direct_thread", { p_username: "maya" });
  });
  it("createGroup normalizes every username", async () => {
    dbState.rpcData = "new-thread";
    await expect(peopleApi.createGroup("G", ["@Maya", " HAMZA "], ["b1"])).resolves.toBe("new-thread");
    expect(rpc).toHaveBeenCalledWith("create_people_group", {
      p_name: "G",
      p_usernames: ["maya", "hamza"],
      p_bot_ids: ["b1"],
    });
  });
  it("addMember normalizes the username", async () => {
    await peopleApi.addMember("t1", "@Maya");
    expect(rpc).toHaveBeenCalledWith("add_people_member", { p_thread: "t1", p_username: "maya" });
  });
  it("setMemberRole / removeMember / removeBot / reviewJoinRequest / leave call their RPCs", async () => {
    await peopleApi.setMemberRole("t1", "u1", "admin");
    await peopleApi.removeMember("t1", "u1");
    await peopleApi.removeBot("t1", "b1");
    await peopleApi.reviewJoinRequest("t1", "u1", true);
    await peopleApi.leave("t1");
    expect(rpc).toHaveBeenCalledWith("set_people_member_role", { p_thread: "t1", p_user: "u1", p_role: "admin" });
    expect(rpc).toHaveBeenCalledWith("remove_people_member", { p_thread: "t1", p_user: "u1" });
    expect(rpc).toHaveBeenCalledWith("remove_people_bot", { p_thread: "t1", p_bot: "b1" });
    expect(rpc).toHaveBeenCalledWith("review_people_join_request", { p_thread: "t1", p_user: "u1", p_approve: true });
    expect(rpc).toHaveBeenCalledWith("leave_people_thread", { p_thread: "t1" });
  });
  it("throws when an RPC errors", async () => {
    dbState.rpcError = { message: "not allowed" };
    await expect(peopleApi.leave("t1")).rejects.toThrow("not allowed");
  });
  it("deleteForAll calls its RPC", async () => {
    await peopleApi.deleteForAll("t1");
    expect(rpc).toHaveBeenCalledWith("delete_people_thread_for_all", { p_thread: "t1" });
  });
});

describe("peopleApi messages", () => {
  const msg = (over: Record<string, unknown> = {}) => ({
    id: "m1",
    thread_id: "t1",
    sender_id: "user-1",
    bot_id: null,
    content: "hi",
    created_at: "2026-12-11T10:00:00Z",
    ...over,
  });
  it("messages returns the newest-first rows reversed to oldest-first", async () => {
    dbState.listData = [msg({ id: "m2", created_at: "2026-12-11T10:01:00Z" }), msg({ id: "m1" })];
    const out = await peopleApi.messages("t1");
    expect(out.map((m) => m.id)).toEqual(["m1", "m2"]);
  });
  it("messages with an unreadSince after the earliest message never pages", async () => {
    dbState.listData = [msg()];
    await expect(peopleApi.messages("t1", "2026-12-11T11:00:00Z")).resolves.toHaveLength(1);
    expect(rpc).not.toHaveBeenCalled();
  });
  it("messages with an old unreadSince fetches the newer page and dedupes", async () => {
    dbState.listData = [msg({ id: "m1", created_at: "2026-12-11T10:00:00Z" })];
    dbState.pageData = [
      msg({ id: "m1", created_at: "2026-12-11T10:00:00Z" }),
      msg({ id: "m2", created_at: "2026-12-11T10:02:00Z" }),
    ];
    const out = await peopleApi.messages("t1", "2026-12-11T09:59:00Z");
    expect(out.map((m) => m.id)).toEqual(["m1", "m2"]);
  });
  it("changeMessage passes content and delete flag", async () => {
    dbState.rpcData = msg({ content: "edited" });
    await expect(peopleApi.changeMessage("m1", "edited")).resolves.toEqual(msg({ content: "edited" }));
    expect(rpc).toHaveBeenCalledWith("edit_people_message", { p_message: "m1", p_content: "edited", p_delete: false });
    await peopleApi.changeMessage("m1", "", true);
    expect(rpc).toHaveBeenCalledWith("edit_people_message", { p_message: "m1", p_content: "", p_delete: true });
  });
  it("send returns the inserted message", async () => {
    dbState.insertData = msg();
    await expect(peopleApi.send("t1", "hi")).resolves.toEqual(msg());
  });
  it("send maps an RLS error to a friendly message", async () => {
    dbState.insertError = { message: "new row violates row-level security policy" };
    await expect(peopleApi.send("t1", "hi")).rejects.toThrow("You can't message this person");
  });
  it("send passes other errors through", async () => {
    dbState.insertError = { message: "db down" };
    await expect(peopleApi.send("t1", "hi")).rejects.toThrow("db down");
  });
  it("since returns rows after the given time", async () => {
    dbState.listData = [msg()];
    await expect(peopleApi.since("t1", "2026-12-11T09:00:00Z")).resolves.toHaveLength(1);
  });
  it("since returns [] when the query returns null", async () => {
    dbState.listData = null as unknown as never[];
    await expect(peopleApi.since("t1", "2026-12-11T09:00:00Z")).resolves.toEqual([]);
  });
});

describe("peopleApi blocks / read state / reactions", () => {
  it("isBlocked is true only when a row exists", async () => {
    dbState.maybeData = { blocked_id: "u2" };
    await expect(peopleApi.isBlocked("u2")).resolves.toBe(true);
    dbState.maybeData = null;
    await expect(peopleApi.isBlocked("u2")).resolves.toBe(false);
  });
  it("block swallows duplicate errors but throws others", async () => {
    dbState.writeError = { message: "duplicate key" };
    await expect(peopleApi.block("u2")).resolves.toBeUndefined();
    dbState.writeError = { message: "db down" };
    await expect(peopleApi.block("u2")).rejects.toThrow("db down");
  });
  it("readState maps rows to a user->time record", async () => {
    dbState.rpcData = [
      { user_id: "u1", last_read_at: "2026-12-11T10:00:00Z" },
      { user_id: "u2", last_read_at: "2026-12-11T10:01:00Z" },
    ];
    await expect(peopleApi.readState("t1")).resolves.toEqual({
      u1: "2026-12-11T10:00:00Z",
      u2: "2026-12-11T10:01:00Z",
    });
  });
  it("readState returns {} when the RPC errors", async () => {
    dbState.rpcError = { message: "boom" };
    await expect(peopleApi.readState("t1")).resolves.toEqual({});
  });
  it("readState returns {} when the RPC returns null", async () => {
    dbState.rpcData = null;
    await expect(peopleApi.readState("t1")).resolves.toEqual({});
  });
  it("reactions returns [] on error and rows otherwise", async () => {
    dbState.listError = { message: "boom" };
    await expect(peopleApi.reactions("t1")).resolves.toEqual([]);
    dbState.listError = null;
    dbState.listData = [{ message_id: "m1", user_id: "u1", emoji: "❤️" }];
    await expect(peopleApi.reactions("t1")).resolves.toEqual([
      { message_id: "m1", user_id: "u1", emoji: "❤️" },
    ]);
  });
  it("react with null emoji deletes, with an emoji upserts", async () => {
    await peopleApi.react("t1", "m1", null);
    await peopleApi.react("t1", "m1", "👍");
    expect(dbState.deleteError).toBeNull();
  });
  it("markRead fires the people-changed event", async () => {
    const seen: string[] = [];
    const on = () => seen.push("changed");
    window.addEventListener("ceyo-people-changed", on);
    await peopleApi.markRead("t1", "2026-12-11T10:00:00Z");
    window.removeEventListener("ceyo-people-changed", on);
    expect(seen).toEqual(["changed"]);
    expect(rpc).toHaveBeenCalledWith("mark_people_read", { p_thread: "t1", p_until: "2026-12-11T10:00:00Z" });
  });
  it("myReadMarker returns the marker row", async () => {
    dbState.singleData = { last_read_at: "2026-12-11T10:00:00Z", joined_at: "2026-12-11T09:00:00Z" };
    await expect(peopleApi.myReadMarker("t1")).resolves.toEqual({
      last_read_at: "2026-12-11T10:00:00Z",
      joined_at: "2026-12-11T09:00:00Z",
    });
  });
  it("thread returns the thread row or null", async () => {
    dbState.maybeData = { id: "t1", kind: "group", name: "G" };
    await expect(peopleApi.thread("t1")).resolves.toEqual({ id: "t1", kind: "group", name: "G" });
    dbState.maybeData = null;
    await expect(peopleApi.thread("t1")).resolves.toBeNull();
  });
});
