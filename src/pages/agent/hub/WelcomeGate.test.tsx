import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { mockAuth } = vi.hoisted(() => ({
  mockAuth: { getAuthState: vi.fn(), subscribeAuthState: vi.fn() },
}));
vi.mock("@/lib/authStore", () => mockAuth);
vi.mock("./WelcomeTour", () => ({ WelcomeTour: () => <div>Welcome tour</div> }));

import { WelcomeGate, WELCOME_AUTH_WAIT_MS } from "./WelcomeGate";

type AuthState = { resolved: boolean; authenticated: boolean; userId: string | null };
const guest: AuthState = { resolved: true, authenticated: false, userId: null };
const signedIn: AuthState = { resolved: true, authenticated: true, userId: "u1" };
const unresolved: AuthState = { resolved: false, authenticated: false, userId: null };

describe("WelcomeGate", () => {
  const replace = vi.fn();
  let locationDescriptor: PropertyDescriptor | undefined;
  let listener: ((s: AuthState) => void) | null;

  const setLocation = (search = "") => {
    locationDescriptor = Object.getOwnPropertyDescriptor(window, "location");
    Object.defineProperty(window, "location", {
      value: { href: `https://web.ceyo.si/welcome${search}`, search, host: "web.ceyo.si", pathname: "/welcome", origin: "https://web.ceyo.si", hash: "", replace, assign: vi.fn() },
      configurable: true,
      writable: true,
    });
  };

  beforeEach(() => {
    vi.clearAllMocks();
    vi.useRealTimers();
    localStorage.clear();
    listener = null;
    mockAuth.getAuthState.mockReturnValue(unresolved);
    mockAuth.subscribeAuthState.mockImplementation((cb: (s: AuthState) => void) => {
      listener = cb;
      return () => { listener = null; };
    });
    setLocation();
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    if (locationDescriptor) Object.defineProperty(window, "location", locationDescriptor);
  });

  it("first-visit guest with no cached session sees the tour without waiting", () => {
    render(<WelcomeGate />);
    expect(screen.getByText("Welcome tour")).toBeTruthy();
    expect(replace).not.toHaveBeenCalled();
  });

  it("returning guest who finished Welcome goes straight to signup", () => {
    localStorage.setItem("ceyo.welcome.v1", "1");
    mockAuth.getAuthState.mockReturnValue(guest);
    render(<WelcomeGate />);
    expect(replace).toHaveBeenCalledWith("/auth?mode=signup");
  });

  // Regression (Dec 24, 2026): a stale cached session (expired/revoked, but
  // megsy_last_user_id left behind) was treated as signed-in, so /welcome
  // bounced to "/" and the guest was sent to /pricing, whose Start button
  // returned to /welcome — a loop. The gate must wait for the real answer.
  it("stale cached session that resolves signed-out goes to signup, not home", () => {
    localStorage.setItem("megsy_last_user_id", "old-user");
    localStorage.setItem("ceyo.welcome.v1", "1");
    render(<WelcomeGate />);
    expect(replace).not.toHaveBeenCalled();
    act(() => listener?.(guest));
    expect(replace).toHaveBeenCalledTimes(1);
    expect(replace).toHaveBeenCalledWith("/auth?mode=signup");
  });

  it("cached session that resolves signed-in goes home", () => {
    localStorage.setItem("megsy_last_user_id", "u1");
    render(<WelcomeGate />);
    expect(replace).not.toHaveBeenCalled();
    act(() => listener?.(signedIn));
    expect(replace).toHaveBeenCalledWith("/");
  });

  it("cached session with a chosen plan goes to that plan once signed in", () => {
    setLocation("?plan=pro&interval=monthly");
    localStorage.setItem("sb-x-auth-token", "{}");
    render(<WelcomeGate />);
    act(() => listener?.(signedIn));
    expect(replace).toHaveBeenCalledWith("/settings/plans?plan=pro&interval=monthly");
  });

  it("a hung session read falls back to the guest decision instead of blanking", () => {
    vi.useFakeTimers();
    localStorage.setItem("megsy_last_user_id", "old-user");
    localStorage.setItem("ceyo.welcome.v1", "1");
    render(<WelcomeGate />);
    expect(replace).not.toHaveBeenCalled();
    act(() => { vi.advanceTimersByTime(WELCOME_AUTH_WAIT_MS); });
    // Stay off signup: a still-valid session that resolved late would
    // otherwise land a signed-in visitor on the signup page. Home lets
    // ProtectedRoute send a truly signed-out visitor to auth.
    expect(replace).toHaveBeenCalledWith("/");
  });

  it("a session landing after the guest tour opened still goes home", () => {
    render(<WelcomeGate />);
    expect(screen.getByText("Welcome tour")).toBeTruthy();
    act(() => listener?.(signedIn));
    expect(replace).toHaveBeenCalledWith("/");
  });
});
