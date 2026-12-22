import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter, Routes, Route } from "react-router-dom";

const mocks = vi.hoisted(() => ({
  getSession: vi.fn(),
  profile: vi.fn(),
  bots: vi.fn(),
  getAuthState: vi.fn(),
  subscribeAuthState: vi.fn(),
  cachedOwner: vi.fn(),
  readCache: vi.fn(),
  writeCache: vi.fn(),
}));
vi.mock("@/lib/authStore", () => ({ getAuthState: mocks.getAuthState, subscribeAuthState: mocks.subscribeAuthState }));
vi.mock("@/lib/offlineCache", () => ({
  cachedOwner: mocks.cachedOwner,
  readCache: mocks.readCache,
  writeCache: mocks.writeCache,
}));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {
  auth: { getSession: mocks.getSession },
  from: (table: string) => table === "profiles"
    ? { select: () => ({ eq: () => ({ maybeSingle: mocks.profile }) }) }
    : { select: () => ({ eq: () => mocks.bots() }) },
} }));

import { OnboardingGate } from "./OnboardingGate";

describe("OnboardingGate — setup states", () => {
  // The gate keeps a module-level Set of completed accounts, so every test
  // uses a fresh user id to avoid leaking completion between tests.
  let userSeq = 0;

  beforeEach(() => {
    vi.clearAllMocks();
    const id = `user-${++userSeq}`;
    mocks.getAuthState.mockReturnValue({ userId: null });
    mocks.subscribeAuthState.mockReturnValue(() => {});
    mocks.cachedOwner.mockReturnValue(null);
    mocks.readCache.mockReturnValue(false);
    mocks.getSession.mockResolvedValue({ data: { session: { user: { id } } }, error: null });
    mocks.profile.mockResolvedValue({ data: { onboarding_completed: false }, error: null });
    mocks.bots.mockResolvedValue({ count: 0 });
  });
  afterEach(cleanup);

  const renderGate = () =>
    render(<MemoryRouter initialEntries={["/"]}><OnboardingGate><div>Workspace loaded</div></OnboardingGate></MemoryRouter>);

  it("shows the preparing skeleton while checking", () => {
    renderGate();
    expect(screen.getByRole("status", { name: "Preparing workspace" })).toBeTruthy();
  });

  it("renders the children when the profile is already completed", async () => {
    mocks.profile.mockResolvedValue({ data: { onboarding_completed: true, username: "tester" }, error: null });
    renderGate();
    await screen.findByText("Workspace loaded");
    expect(mocks.writeCache).toHaveBeenCalledWith("onboarded", true, expect.any(String));
  });

  it("does not treat owning bots as completed setup without the flag", async () => {
    mocks.bots.mockResolvedValue({ count: 3 });
    render(
      <MemoryRouter initialEntries={["/"]}>
        <Routes>
          <Route path="/" element={<OnboardingGate><div>Workspace loaded</div></OnboardingGate>} />
          <Route path="/onboarding" element={<div>Onboarding page</div>} />
        </Routes>
      </MemoryRouter>,
    );
    await screen.findByText("Onboarding page");
  });

  it("redirects to /onboarding when setup is incomplete and no bots exist", async () => {
    render(
      <MemoryRouter initialEntries={["/"]}>
        <Routes>
          <Route path="/" element={<OnboardingGate><div>Workspace loaded</div></OnboardingGate>} />
          <Route path="/onboarding" element={<div>Onboarding page</div>} />
        </Routes>
      </MemoryRouter>,
    );
    await screen.findByText("Onboarding page");
    expect(screen.queryByText("Workspace loaded")).toBeNull();
  });

  it("renders the children when there is no session at all", async () => {
    mocks.getSession.mockResolvedValue({ data: { session: null }, error: null });
    renderGate();
    await screen.findByText("Workspace loaded");
    expect(mocks.profile).not.toHaveBeenCalled();
  });

  it("shows the error view and retries when the session lookup fails", async () => {
    mocks.getSession.mockRejectedValueOnce(new Error("down"));
    renderGate();
    await screen.findByRole("alert");
    expect(screen.getByText("مش قادرين نحمّل حسابك دلوقتي. اتأكد من النت وجرّب تاني.")).toBeTruthy();
    mocks.getSession.mockResolvedValue({ data: { session: null }, error: null });
    screen.getByRole("button", { name: "جرّب تاني" }).click();
    await screen.findByText("Workspace loaded");
  });

  it("redirects to /onboarding when completed but username is missing", async () => {
    mocks.profile.mockResolvedValue({ data: { onboarding_completed: true, username: null }, error: null });
    render(
      <MemoryRouter initialEntries={["/"]}>
        <Routes>
          <Route path="/" element={<OnboardingGate><div>Workspace loaded</div></OnboardingGate>} />
          <Route path="/onboarding" element={<div>Onboarding page</div>} />
        </Routes>
      </MemoryRouter>,
    );
    await screen.findByText("Onboarding page");
    expect(screen.queryByText("Workspace loaded")).toBeNull();
    expect(mocks.writeCache).not.toHaveBeenCalledWith("onboarded", true, expect.any(String));
  });

  it("rechecks onboarding when the account switches while mounted", async () => {
    const firstId = `switch-a-${userSeq}`;
    const secondId = `switch-b-${userSeq}`;
    let listener: ((auth: { userId: string | null }) => void) | null = null;
    mocks.subscribeAuthState.mockImplementation((cb: typeof listener) => { listener = cb; return () => {}; });
    mocks.getSession.mockResolvedValue({ data: { session: { user: { id: firstId } } }, error: null });
    mocks.profile.mockResolvedValue({ data: { onboarding_completed: true, username: "first" }, error: null });
    render(
      <MemoryRouter initialEntries={["/"]}>
        <Routes>
          <Route path="/" element={<OnboardingGate><div>Workspace loaded</div></OnboardingGate>} />
          <Route path="/onboarding" element={<div>Onboarding page</div>} />
        </Routes>
      </MemoryRouter>,
    );
    await screen.findByText("Workspace loaded");
    // Second account has not finished setup: previous "ok" must not carry.
    mocks.getSession.mockResolvedValue({ data: { session: { user: { id: secondId } } }, error: null });
    mocks.profile.mockResolvedValue({ data: { onboarding_completed: false, username: null }, error: null });
    const { act } = await import("@testing-library/react");
    act(() => listener?.({ userId: secondId }));
    await screen.findByText("Onboarding page");
    expect(screen.queryByText("Workspace loaded")).toBeNull();
  });
});
