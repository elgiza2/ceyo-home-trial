import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter, Route, Routes } from "react-router-dom";

const { mocks } = vi.hoisted(() => ({
  mocks: { nav: vi.fn(), invoke: vi.fn() },
}));
vi.mock("react-router-dom", async (importOriginal) => {
  const actual = await importOriginal<typeof import("react-router-dom")>();
  return { ...actual, useNavigate: () => mocks.nav };
});
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { functions: { invoke: mocks.invoke } },
}));

import OAuthCallbackPage from "./OAuthCallbackPage";

function renderAt(path: string) {
  // The page reads window.location.search directly, not the router params.
  window.history.pushState({}, "", path);
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes><Route path="/auth/callback/:provider" element={<OAuthCallbackPage />} /></Routes>
    </MemoryRouter>,
  );
}

describe("OAuthCallbackPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.invoke.mockResolvedValue({ data: { ok: true }, error: null });
  });
  afterEach(cleanup);

  it("starts in the working state", () => {
    renderAt("/auth/callback/github?code=c&state=s");
    expect(screen.getByText("Connecting...")).toBeTruthy();
  });

  it("reports GitHub success", async () => {
    renderAt("/auth/callback/github?code=c123&state=s456");
    await waitFor(() => expect(screen.getByText("GitHub connected successfully")).toBeTruthy());
    expect(mocks.invoke).toHaveBeenCalledWith("oauth-github-connect", {
      body: { code: "c123", state: "s456", redirect_origin: "http://localhost:3000" },
    });
  });

  it("reports Supabase success for other providers", async () => {
    renderAt("/auth/callback/supabase?code=c&state=s");
    await waitFor(() => expect(screen.getByText("Supabase connected successfully")).toBeTruthy());
    expect(mocks.invoke).toHaveBeenCalledWith("oauth-supabase-connect", expect.anything());
  });

  it("reports missing parameters", async () => {
    renderAt("/auth/callback/github?code=c123");
    await waitFor(() => expect(screen.getByText("Missing parameters")).toBeTruthy());
    expect(mocks.invoke).not.toHaveBeenCalled();
  });

  it("prefers the provider error description", async () => {
    renderAt("/auth/callback/github?error_description=Access+denied+by+user");
    await waitFor(() => expect(screen.getByText("Access denied by user")).toBeTruthy());
  });

  it("shows the server error when the function fails", async () => {
    mocks.invoke.mockResolvedValue({ data: { error: "Bad code" }, error: null });
    renderAt("/auth/callback/github?code=c&state=s");
    await waitFor(() => expect(screen.getByText("Bad code")).toBeTruthy());
  });

  it("shows the invoke error message", async () => {
    mocks.invoke.mockResolvedValue({ data: null, error: new Error("Function crashed") });
    renderAt("/auth/callback/github?code=c&state=s");
    await waitFor(() => expect(screen.getByText("Function crashed")).toBeTruthy());
  });

  it("shows a generic message when the invoke throws", async () => {
    mocks.invoke.mockRejectedValue(new Error("network down"));
    renderAt("/auth/callback/github?code=c&state=s");
    await waitFor(() => expect(screen.getByText("network down")).toBeTruthy());
  });

  it("shows the back button on error and navigates", async () => {
    renderAt("/auth/callback/github?code=c");
    await waitFor(() => expect(screen.getByText("Missing parameters")).toBeTruthy());
    fireEvent.click(screen.getByText("Back to Programming"));
    expect(mocks.nav).toHaveBeenCalledWith("/integrations");
  });

  it("reports pipedream success without an invoke", async () => {
    renderAt("/auth/callback/pipedream?success=true");
    await waitFor(() => expect(screen.getByText("Integration connected successfully")).toBeTruthy());
    expect(mocks.invoke).toHaveBeenCalledWith("pipedream-connect", { body: { action: "list_accounts" } });
  });

  it("reports a pipedream failure from the error param", async () => {
    renderAt("/auth/callback/pipedream?success=false&error=User+cancelled");
    await waitFor(() => expect(screen.getByText("User cancelled")).toBeTruthy());
  });

  it("reports a pipedream failure from success=false alone", async () => {
    renderAt("/auth/callback/pipedream?success=false");
    await waitFor(() => expect(screen.getByText("Connection failed")).toBeTruthy());
  });

  it("still reports pipedream success when the sync fails, but says sync is pending", async () => {
    mocks.invoke.mockRejectedValue(new Error("sync down"));
    renderAt("/auth/callback/pipedream?success=true");
    await waitFor(() => expect(screen.getByText(/Integration connected\. Sync is still finishing/)).toBeTruthy());
  });
});
