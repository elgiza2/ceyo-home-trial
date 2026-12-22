import { cleanup, render, screen, fireEvent, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter, Routes, Route, useLocation } from "react-router-dom";

const { mockAuth, mockCache, mockPlay, mockSurface, mockZone, mockMfa } = vi.hoisted(() => ({
  mockAuth: { bootstrapAuth: vi.fn(), getAuthState: vi.fn(), subscribeAuthState: vi.fn() },
  mockCache: { cachedOwner: vi.fn() },
  mockPlay: { isPlayApp: vi.fn() },
  mockSurface: { surfaceFor: vi.fn(), isAndroidShell: vi.fn() },
  mockZone: { pathForZone: vi.fn() },
  mockMfa: { getMfaRedirect: vi.fn() },
}));
vi.mock("@/lib/authStore", () => mockAuth);
vi.mock("@/lib/offlineCache", () => mockCache);
vi.mock("@/lib/native/playBilling", () => mockPlay);
vi.mock("@/config/domains", () => mockSurface);
vi.mock("@/lib/zoneRouting", () => mockZone);
vi.mock("@/lib/nextHop", () => ({ prefetchNextHop: vi.fn() }));
vi.mock("@/lib/mfa", () => mockMfa);
vi.mock("@/hooks/useSmartBack", () => ({ useTrackInAppNavigation: vi.fn() }));

import { LazyFallback, ProtectedRoute, ScrollToTop, InternalLinkInterceptor, DeferredRoutes } from "./routeHelpers";

describe("LazyFallback", () => {
  afterEach(cleanup);
  it("shows the branded loading skeleton", () => {
    render(<LazyFallback />);
    expect(screen.getByRole("status", { name: "Loading" })).toBeTruthy();
    expect(screen.getByText("Ceyo")).toBeTruthy();
    expect(screen.getByText("One moment…")).toBeTruthy();
  });
});

describe("ProtectedRoute", () => {
  const replace = vi.fn();
  let locationDescriptor: PropertyDescriptor | undefined;
  const Child = () => <div>Secret page</div>;

  beforeEach(() => {
    vi.clearAllMocks();
    mockAuth.bootstrapAuth.mockImplementation(() => {});
    mockAuth.subscribeAuthState.mockReturnValue(() => {});
    mockAuth.getAuthState.mockReturnValue({ resolved: true, authenticated: true, userId: "u1" });
    mockCache.cachedOwner.mockReturnValue(null);
    mockPlay.isPlayApp.mockReturnValue(false);
    mockSurface.surfaceFor.mockReturnValue("web");
    mockSurface.isAndroidShell.mockReturnValue(false);
    mockZone.pathForZone.mockImplementation((p: string) => p);
    mockMfa.getMfaRedirect.mockResolvedValue(null);
    // jsdom's Location.replace is non-configurable, so stub window.location.
    locationDescriptor = Object.getOwnPropertyDescriptor(window, "location");
    const loc = window.location;
    Object.defineProperty(window, "location", {
      value: { href: loc.href, search: loc.search, host: loc.host, pathname: loc.pathname, origin: loc.origin, hash: loc.hash, replace },
      configurable: true,
      writable: true,
    });
  });
  afterEach(() => {
    cleanup();
    if (locationDescriptor) Object.defineProperty(window, "location", locationDescriptor);
  });

  const renderAt = (path: string, guestEntry?: string) =>
    render(
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="*" element={<ProtectedRoute guestEntry={guestEntry}><Child /></ProtectedRoute>} />
          <Route path="/auth" element={<div>Auth page</div>} />
          <Route path="/auth/mfa" element={<div>MFA page</div>} />
          <Route path="/pricing" element={<div>Pricing page</div>} />
        </Routes>
      </MemoryRouter>,
    );

  it("renders the children when authenticated", () => {
    renderAt("/");
    expect(screen.getByText("Secret page")).toBeTruthy();
    expect(mockAuth.bootstrapAuth).toHaveBeenCalled();
  });

  it("redirects an authenticated aal1 session to the MFA challenge", async () => {
    mockMfa.getMfaRedirect.mockResolvedValue("/auth/mfa?redirect=%2Fsettings");
    renderAt("/settings");
    expect(await screen.findByText("MFA page")).toBeTruthy();
    expect(mockMfa.getMfaRedirect).toHaveBeenCalledWith("/settings");
  });

  it("renders the children immediately when unresolved but the owner is cached", () => {
    mockAuth.getAuthState.mockReturnValue({ resolved: false, authenticated: false, userId: null });
    mockCache.cachedOwner.mockReturnValue("u1");
    renderAt("/");
    expect(screen.getByText("Secret page")).toBeTruthy();
  });

  it("shows the session skeleton when unresolved and nothing is cached", () => {
    mockAuth.getAuthState.mockReturnValue({ resolved: false, authenticated: false, userId: null });
    renderAt("/");
    expect(screen.getByRole("status", { name: "Loading your session" })).toBeTruthy();
    expect(screen.queryByText("Secret page")).toBeNull();
  });

  it("subscribes to auth state and unsubscribes on unmount", () => {
    const unsubscribe = vi.fn();
    mockAuth.subscribeAuthState.mockReturnValue(unsubscribe);
    const { unmount } = renderAt("/");
    expect(mockAuth.subscribeAuthState).toHaveBeenCalledTimes(1);
    unmount();
    expect(unsubscribe).toHaveBeenCalledTimes(1);
  });

  it("navigates to the guest entry when unauthenticated and already on an auth path", () => {
    mockAuth.getAuthState.mockReturnValue({ resolved: true, authenticated: false, userId: null });
    renderAt("/auth", "/auth?mode=signup");
    expect(screen.getByText("Auth page")).toBeTruthy();
    expect(replace).not.toHaveBeenCalled();
  });

  it.each(["/login", "/signup"])("navigates to the guest entry from %s without touching pricing", (path) => {
    mockAuth.getAuthState.mockReturnValue({ resolved: true, authenticated: false, userId: null });
    renderAt(path, "/auth?mode=signup");
    expect(replace).not.toHaveBeenCalled();
  });

  it("sends a web guest to pricing instead of the guest entry", () => {
    mockAuth.getAuthState.mockReturnValue({ resolved: true, authenticated: false, userId: null });
    renderAt("/settings", "/auth?mode=signup");
    expect(replace).toHaveBeenCalledWith("/pricing");
    expect(screen.queryByText("Secret page")).toBeNull();
  });

  it("keeps the query string when sending a guest to pricing", () => {
    mockAuth.getAuthState.mockReturnValue({ resolved: true, authenticated: false, userId: null });
    renderAt("/settings?tab=bots", "/auth?mode=signup");
    expect(replace).toHaveBeenCalledWith("/pricing?tab=bots");
  });

  it("does not send a Play app guest to pricing", () => {
    mockAuth.getAuthState.mockReturnValue({ resolved: true, authenticated: false, userId: null });
    mockPlay.isPlayApp.mockReturnValue(true);
    renderAt("/settings", "/auth?mode=signup");
    expect(replace).not.toHaveBeenCalled();
  });

  it("does not send an Android-surface guest to pricing", () => {
    mockAuth.getAuthState.mockReturnValue({ resolved: true, authenticated: false, userId: null });
    mockSurface.surfaceFor.mockReturnValue("android");
    renderAt("/settings", "/auth?mode=signup");
    expect(replace).not.toHaveBeenCalled();
  });

  // The Android shell loads a web-surface host, so host alone would send
  // app guests to web pricing; the shell check must also block it.
  it("does not send an Android-shell guest to pricing", () => {
    mockAuth.getAuthState.mockReturnValue({ resolved: true, authenticated: false, userId: null });
    mockSurface.isAndroidShell.mockReturnValue(true);
    renderAt("/settings", "/auth?mode=signup");
    expect(replace).not.toHaveBeenCalled();
  });

  it("navigates to /auth with a redirect param when there is no guest entry", () => {
    mockAuth.getAuthState.mockReturnValue({ resolved: true, authenticated: false, userId: null });
    renderAt("/settings?tab=bots");
    expect(screen.getByText("Auth page")).toBeTruthy();
    expect(replace).not.toHaveBeenCalled();
  });

  it("encodes the return path in the redirect param", () => {
    mockAuth.getAuthState.mockReturnValue({ resolved: true, authenticated: false, userId: null });
    mockZone.pathForZone.mockReturnValue("/auth");
    const ShowSearch = () => {
      const loc = useLocation();
      return <div>{loc.search}</div>;
    };
    render(
      <MemoryRouter initialEntries={["/settings/referrals"]}>
        <Routes>
          <Route path="*" element={<ProtectedRoute><Child /></ProtectedRoute>} />
          <Route path="/auth" element={<ShowSearch />} />
        </Routes>
      </MemoryRouter>,
    );
    expect(screen.getByText("?redirect=%2Fsettings%2Freferrals")).toBeTruthy();
  });
});

describe("ScrollToTop", () => {
  afterEach(cleanup);
  it("scrolls to the top and clears scroll locks on mount", () => {
    const scrollTo = vi.fn();
    window.scrollTo = scrollTo;
    document.body.style.overflow = "hidden";
    document.body.style.position = "fixed";
    document.body.style.top = "-100px";
    document.body.style.pointerEvents = "none";
    document.body.setAttribute("data-scroll-locked", "true");
    document.documentElement.classList.add("lenis-stopped");
    render(<MemoryRouter initialEntries={["/settings"]}><ScrollToTop /></MemoryRouter>);
    expect(scrollTo).toHaveBeenCalledWith({ top: 0, left: 0, behavior: "auto" });
    expect(document.body.style.overflow).toBe("");
    expect(document.body.style.position).toBe("");
    expect(document.body.style.top).toBe("");
    expect(document.body.style.pointerEvents).toBe("");
    expect(document.body.hasAttribute("data-scroll-locked")).toBe(false);
    expect(document.documentElement.classList.contains("lenis-stopped")).toBe(false);
  });

  it("renders nothing", () => {
    const { container } = render(<MemoryRouter initialEntries={["/"]}><ScrollToTop /></MemoryRouter>);
    expect(container.innerHTML).toBe("");
  });
});

describe("InternalLinkInterceptor", () => {
  afterEach(cleanup);
  it("navigates on an internal link click", async () => {
    const { container } = render(
      <MemoryRouter initialEntries={["/"]}>
        <InternalLinkInterceptor />
        <Routes>
          <Route path="/" element={<a href="/settings">Settings</a>} />
          <Route path="/settings" element={<div>Settings page</div>} />
        </Routes>
      </MemoryRouter>,
    );
    fireEvent.click(container.querySelector("a")!);
    await waitFor(() => expect(screen.getByText("Settings page")).toBeTruthy());
  });

  it.each([
    ["external link", '<a href="https://example.com/other">x</a>'],
    ["hash link", '<a href="#section">x</a>'],
    ["mailto link", '<a href="mailto:a@b.c">x</a>'],
    ["tel link", '<a href="tel:+201234567890">x</a>'],
    ["javascript link", '<a href="javascript:void(0)">x</a>'],
    ["download link", '<a href="/file.pdf" download>x</a>'],
    ["new-tab link", '<a href="/settings" target="_blank">x</a>'],
  ])("ignores a %s", async (_label, html) => {
    const { container } = render(
      <MemoryRouter initialEntries={["/"]}>
        <InternalLinkInterceptor />
        <Routes>
          <Route path="/" element={<div dangerouslySetInnerHTML={{ __html: html }} />} />
          <Route path="/settings" element={<div>Settings page</div>} />
        </Routes>
      </MemoryRouter>,
    );
    fireEvent.click(container.querySelector("a")!);
    expect(screen.queryByText("Settings page")).toBeNull();
  });

  it("ignores a click on the current path", async () => {
    const { container } = render(
      <MemoryRouter initialEntries={["/settings"]}>
        <InternalLinkInterceptor />
        <Routes>
          <Route path="/settings" element={<a href="/settings">Same</a>} />
        </Routes>
      </MemoryRouter>,
    );
    fireEvent.click(container.querySelector("a")!);
    expect(container.querySelector("a")).toBeTruthy();
  });

  it("ignores a click with a modifier key", async () => {
    const { container } = render(
      <MemoryRouter initialEntries={["/"]}>
        <InternalLinkInterceptor />
        <Routes>
          <Route path="/" element={<a href="/settings">Settings</a>} />
          <Route path="/settings" element={<div>Settings page</div>} />
        </Routes>
      </MemoryRouter>,
    );
    fireEvent.click(container.querySelector("a")!, { ctrlKey: true });
    expect(screen.queryByText("Settings page")).toBeNull();
  });

  it("renders nothing", () => {
    const { container } = render(<MemoryRouter initialEntries={["/"]}><InternalLinkInterceptor /></MemoryRouter>);
    expect(container.innerHTML).toBe("");
  });
});

describe("DeferredRoutes", () => {
  afterEach(cleanup);
  it("renders the child route and clears the pending attribute", async () => {
    render(
      <MemoryRouter initialEntries={["/"]}>
        <DeferredRoutes>
          <Route path="/" element={<div>Home page</div>} />
        </DeferredRoutes>
      </MemoryRouter>,
    );
    expect(screen.getByText("Home page")).toBeTruthy();
    await waitFor(() => expect(document.documentElement.getAttribute("data-nav-pending")).toBeNull());
  });
});
