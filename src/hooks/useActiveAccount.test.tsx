import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { mockSupabase, mockProfile } = vi.hoisted(() => ({
  mockSupabase: {
    auth: { getSession: vi.fn(), getUser: vi.fn(), onAuthStateChange: vi.fn() },
  },
  mockProfile: vi.fn(),
}));
vi.mock("@/integrations/supabase/client", () => ({ supabase: mockSupabase }));
vi.mock("@/lib/ownProfile", () => ({ getOwnProfile: mockProfile }));

import { useActiveAccount } from "./useActiveAccount";

const USER = {
  id: "user-1",
  email: "hamza@example.com",
  user_metadata: { display_name: "Hamza", avatar_url: "https://x/avatar.png" },
};

describe("useActiveAccount", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    mockSupabase.auth.getSession.mockResolvedValue({ data: { session: { user: USER } } });
    mockSupabase.auth.getUser.mockResolvedValue({ data: { user: null }, error: null });
    mockSupabase.auth.onAuthStateChange.mockReturnValue({ data: { subscription: { unsubscribe: vi.fn() } } });
    mockProfile.mockResolvedValue({ display_name: "Hamza H.", avatar_url: "https://x/p.png", credits: 250 });
  });
  afterEach(cleanup);

  it("starts from the cached account when it belongs to the last signed-in owner", () => {
    localStorage.setItem("megsy_last_user_id", "ws-1");
    localStorage.setItem("megsy:active-account", JSON.stringify({ kind: "workspace", id: "ws-1", name: "Team", avatarUrl: null, credits: 40 }));
    const { result } = renderHook(() => useActiveAccount());
    expect(result.current).toEqual({ kind: "workspace", id: "ws-1", name: "Team", avatarUrl: null, credits: 40 });
  });

  it("never paints a previous account's cached snapshot", () => {
    localStorage.setItem("megsy_last_user_id", "user-1");
    localStorage.setItem("megsy:active-account", JSON.stringify({ kind: "personal", id: "other-user", name: "Other", avatarUrl: "https://x/o.png", credits: 999 }));
    const { result } = renderHook(() => useActiveAccount());
    expect(result.current).toEqual({ kind: "personal", id: null, name: "", avatarUrl: null, credits: 0 });
  });

  it("falls back to the default account for a corrupt cache", () => {
    localStorage.setItem("megsy:active-account", "{not json");
    const { result } = renderHook(() => useActiveAccount());
    expect(result.current).toEqual({ kind: "personal", id: null, name: "", avatarUrl: null, credits: 0 });
  });

  it("sanitizes a partially-valid cache entry", () => {
    localStorage.setItem("megsy:active-account", JSON.stringify({ kind: "bogus", id: 5, name: 42, avatarUrl: 7, credits: "lots" }));
    const { result } = renderHook(() => useActiveAccount());
    expect(result.current).toEqual({ kind: "personal", id: null, name: "", avatarUrl: null, credits: 0 });
  });

  it("loads the profile name, avatar and credits", async () => {
    const { result } = renderHook(() => useActiveAccount());
    await waitFor(() => expect(result.current.name).toBe("Hamza H."));
    expect(result.current).toEqual({ kind: "personal", id: "user-1", name: "Hamza H.", avatarUrl: "https://x/p.png", credits: 250 });
    const stored = JSON.parse(localStorage.getItem("megsy:active-account")!);
    expect(stored.name).toBe("Hamza H.");
  });

  it("prefers the profile display_name, then username, then full_name", async () => {
    mockProfile.mockResolvedValue({ username: "hamza_eg", credits: 0 });
    const { result } = renderHook(() => useActiveAccount());
    await waitFor(() => expect(result.current.name).toBe("hamza_eg"));
  });

  it("falls back to the auth metadata name when there is no profile", async () => {
    mockProfile.mockResolvedValue(null);
    const { result } = renderHook(() => useActiveAccount());
    await waitFor(() => expect(result.current.name).toBe("Hamza"));
    expect(result.current.avatarUrl).toBe("https://x/avatar.png");
  });

  it("falls back to the email prefix when nothing else names the user", async () => {
    mockSupabase.auth.getSession.mockResolvedValue({
      data: { session: { user: { id: "user-2", email: "sara@example.com", user_metadata: {} } } },
    });
    mockProfile.mockResolvedValue(null);
    const { result } = renderHook(() => useActiveAccount());
    await waitFor(() => expect(result.current.name).toBe("sara"));
  });

  it("fetches the user when the session is empty", async () => {
    mockSupabase.auth.getSession.mockResolvedValue({ data: { session: null } });
    mockSupabase.auth.getUser.mockResolvedValue({ data: { user: USER }, error: null });
    const { result } = renderHook(() => useActiveAccount());
    await waitFor(() => expect(result.current.name).toBe("Hamza H."));
    expect(mockSupabase.auth.getUser).toHaveBeenCalled();
  });

  it("resets to the default account when nobody is signed in", async () => {
    mockSupabase.auth.getSession.mockResolvedValue({ data: { session: null } });
    mockSupabase.auth.getUser.mockResolvedValue({ data: { user: null }, error: new Error("gone") });
    const { result } = renderHook(() => useActiveAccount());
    await waitFor(() => expect(result.current.id).toBeNull());
    expect(result.current).toEqual({ kind: "personal", id: null, name: "", avatarUrl: null, credits: 0 });
  });

  it("keeps the auth-derived values when the profile lookup throws", async () => {
    mockProfile.mockRejectedValue(new Error("profile down"));
    const { result } = renderHook(() => useActiveAccount());
    await waitFor(() => expect(result.current.name).toBe("Hamza"));
    expect(result.current.avatarUrl).toBe("https://x/avatar.png");
  });

  it("resets on an auth sign-out event and unsubscribes on unmount", async () => {
    const unsubscribe = vi.fn();
    let handler: ((event: string, session: unknown) => void) | null = null;
    mockSupabase.auth.onAuthStateChange.mockImplementation((fn: (event: string, session: unknown) => void) => {
      handler = fn;
      return { data: { subscription: { unsubscribe } } };
    });
    const { result, unmount } = renderHook(() => useActiveAccount());
    await waitFor(() => expect(result.current.name).toBe("Hamza H."));
    act(() => handler?.("SIGNED_OUT", null));
    expect(result.current).toEqual({ kind: "personal", id: null, name: "", avatarUrl: null, credits: 0 });
    unmount();
    expect(unsubscribe).toHaveBeenCalledTimes(1);
  });
});
