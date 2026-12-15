import { beforeEach, describe, expect, it } from "vitest";
import { mentionedBots } from "./people/mentions";
import { mergeMessages } from "./people/messageState";
import type { PeopleMessage } from "./people/peopleApi";
import { parseAttachments, withAttachments } from "./people/peopleMediaText";
import { delegationKey, planGroupTurn } from "./ceyo/teamWork";
import { createTapGuard, reconnectDelayMs } from "./chat/chatStability";
import { locationLine } from "./chat/composerActions";
import { quoteFor } from "./chat/replyQuote";
import { reportPayload } from "./chat/contentReports";
import { normalizeChatHistory, sanitizeStoredContent } from "./ceyo/chatHistory";
import { getPostAuthPath } from "./authNavigation";
import { groupTranscript, loadHubLocal, saveHubLocal, EMPTY_HUB_LOCAL } from "@/pages/agent/hub/hubStorage";
import { agentColorFor, lookFor, setBotLook } from "@/pages/agent/hub/botLooks";
import { groupActivityByDay } from "@/pages/agent/hub/botProfileData";
import { loadScroll, saveScroll } from "@/pages/agent/hub/chatComfort";

describe("audit: group mentions", () => {
  it("an empty bot name does not match every @", () => {
    expect(mentionedBots("@ hi", [{ name: "" }, { name: "  " }])).toEqual([]);
    expect(mentionedBots("@novabot hi", [{ name: "Nova" }])).toHaveLength(1);
  });
  it("team routing ignores empty member names", () => {
    const members = [
      { id: "1", name: "", instructions: null },
      { id: "2", name: "Alice", instructions: null },
    ];
    expect(planGroupTurn(members, "2", "hello everyone").speakers.map((m) => m.id)).toContain("2");
  });
  it("delegation keys cannot collide across part boundaries", () => {
    expect(delegationKey(["a:b", "c"])).not.toBe(delegationKey(["a", "b:c"]));
  });
});

describe("audit: people messages", () => {
  const msg = (p: Partial<PeopleMessage>): PeopleMessage => ({
    id: "m1", thread_id: "t", sender_id: "u", bot_id: null, content: "hi",
    created_at: "2026-12-13T10:00:00.000Z", ...p,
  });
  it("a tombstone older than a later edit does not resurrect or hide it", () => {
    const edited = msg({ content: "edited", edited_at: "2026-12-13T10:05:00.000Z" });
    const staleTombstone = msg({ content: "", deleted_at: "2026-12-13T10:02:00.000Z" });
    expect(mergeMessages([edited], [staleTombstone])[0].content).toBe("edited");
  });
  it("sorts equal timestamps deterministically by id", () => {
    const out = mergeMessages([msg({ id: "b" })], [msg({ id: "a" })]);
    expect(out.map((m) => m.id)).toEqual(["a", "b"]);
  });
  it("attachment paths cannot break out of the marker", () => {
    const text = withAttachments([{ path: "t/x|evil]]\n[[file:y", name: "a.png", type: "image/png" }], "cap");
    const parsed = parseAttachments(text);
    expect(parsed.files).toHaveLength(1);
    expect(parsed.text).toBe("cap");
  });
});

describe("audit: chat primitives", () => {
  it("a stale tap-guard release does not free a later claim", () => {
    const guard = createTapGuard(0);
    const first = guard.claimAsync("send");
    first?.();
    const second = guard.claimAsync("send");
    first?.();
    expect(guard.isBusy("send")).toBe(true);
    second?.();
    expect(guard.isBusy("send")).toBe(false);
  });
  it("reconnect delay survives NaN inputs", () => {
    expect(reconnectDelayMs(Number.NaN)).toBe(1000);
    expect(reconnectDelayMs(3)).toBe(8000);
  });
  it("locationLine rejects impossible coordinates", () => {
    expect(locationLine({ latitude: Number.NaN, longitude: 0 })).toBe("");
    expect(locationLine({ latitude: 91, longitude: 0 })).toBe("");
    expect(locationLine({ latitude: 30, longitude: 31 })).toContain("30, 31");
  });
  it("quote truncation never splits a surrogate pair", () => {
    const q = quoteFor("😀".repeat(200));
    expect(q.endsWith("…")).toBe(true);
    expect(Array.from(q)).toHaveLength(140);
  });
  it("report details are measured after trimming", () => {
    expect(reportPayload({}, "other", `  ${"x".repeat(1000)}  `, "u").details).toHaveLength(1000);
  });
  it("stored-content cap works for small budgets without overlap", () => {
    const out = sanitizeStoredContent("a".repeat(500), 100);
    expect(out.length).toBeLessThanOrEqual(100);
  });
  it("action results do not leak speaker markers into history", () => {
    const rows = [
      { role: "assistant", content: "[[speaker: Planner]] done", metadata: { action_result: "ok" } },
      { role: "user", content: "go", metadata: null },
    ];
    const history = normalizeChatHistory(rows);
    expect(JSON.stringify(history)).not.toContain("[[speaker:");
  });
});

describe("audit: auth navigation", () => {
  it("keeps source=pwa before the hash and checks the real param", () => {
    expect(getPostAuthPath("/chat#top", "?source=pwa")).toBe("/chat?source=pwa#top");
    expect(getPostAuthPath("/chat?xsource=1", "?source=pwa")).toBe("/chat?xsource=1&source=pwa");
    expect(getPostAuthPath("/chat?source=web", "?source=pwa")).toBe("/chat?source=web");
  });
});

describe("audit: bots and groups storage", () => {
  beforeEach(() => { localStorage.clear(); sessionStorage.clear(); });
  it("loadHubLocal never returns the shared empty object", () => {
    const a = loadHubLocal("nobody");
    a.groups.push({ id: "g", name: "G", coordinatorId: "c", memberIds: [], category: "", createdAt: "" });
    expect(EMPTY_HUB_LOCAL.groups).toHaveLength(0);
    expect(loadHubLocal("nobody").groups).toHaveLength(0);
  });
  it("loadHubLocal drops non-string map values and repairs group fields", () => {
    localStorage.setItem("megsy_agent_hub_v2:u1", JSON.stringify({
      groups: [{ id: "g", name: "Team", coordinatorId: "c", memberIds: ["a", "a", "b"] }],
      categories: { "bot:a": "Work", "bot:b": 3 },
      seen: { "bot:a": "2026-12-13", "bot:b": null },
      hidden: [], voices: [], pinned: [], unread: [],
    }));
    const local = loadHubLocal("u1");
    expect(local.groups[0].memberIds).toEqual(["a", "b"]);
    expect(local.groups[0].category).toBe("Unassigned");
    expect(local.categories).toEqual({ "bot:a": "Work" });
    expect(local.seen).toEqual({ "bot:a": "2026-12-13" });
    expect(local.voices).toEqual({});
    saveHubLocal("u1", local);
  });
  it("groupTranscript keeps text before the first speaker marker", () => {
    const parts = groupTranscript("intro line\n[[speaker: Planner]] hello");
    expect(parts).toEqual([
      { speaker: "", text: "intro line" },
      { speaker: "Planner", text: "hello" },
    ]);
  });
  it("bot look falls back when the stored hex is invalid, colour match is case-insensitive", () => {
    setBotLook("bot-1", { shape: "heart", hex: "not-a-colour" });
    expect(lookFor({ id: "bot-1", name: "B", color: "ocean" })).toEqual({ shape: "heart", hex: "#ec4899" });
    expect(agentColorFor("#FF2D46")).toBe("ember");
  });
  it("future activity groups with today, not earlier", () => {
    const now = Date.parse("2026-12-13T12:00:00");
    const groups = groupActivityByDay(
      [{ id: "1", title: "t", detail: "", at: "2026-12-14T09:00:00", status: "running", kind: "job" }],
      now,
    );
    expect(groups[0].key).toBe("today");
  });
  it("scroll cache evicts least-recently-saved, keeping a re-saved chat", () => {
    for (let i = 0; i < 30; i++) saveScroll(`chat-${i}`, { top: i, pinned: false });
    saveScroll("chat-0", { top: 999, pinned: true });
    saveScroll("chat-new", { top: 1, pinned: false });
    expect(loadScroll("chat-0")).toEqual({ top: 999, pinned: true });
    expect(loadScroll("chat-1")).toBeNull();
  });
});
