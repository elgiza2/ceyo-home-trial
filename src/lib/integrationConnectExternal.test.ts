import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Integration } from "./integrationsData";

const connectFn = vi.hoisted(() => vi.fn());
const connectOAuthFn = vi.hoisted(() => vi.fn());
const external = vi.hoisted(() => ({ native: false, opened: [] as string[] }));

vi.mock("./ceyo/integrations.functions", () => ({
  integrationAccounts: vi.fn(),
  integrationConnect: connectFn,
  integrationConnectOAuthApp: connectOAuthFn,
  integrationDisconnect: vi.fn(),
  integrationPermissions: vi.fn(),
  integrationPermissionSet: vi.fn(),
  integrationToolkits: vi.fn(),
}));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { auth: { getUser: vi.fn() } } }));
vi.mock("./native/externalBrowser", () => ({
  shouldUseExternalBrowser: () => external.native,
  isHttpsUrl: (v: unknown) => typeof v === "string" && v.startsWith("https://"),
  openExternalBrowser: vi.fn(async (url: string) => { external.opened.push(url); return "external" as const; }),
}));

import { startIntegrationConnection, startOAuthAppConnection } from "./integrationBackend";

const gmail = { id: "gmail", name: "Gmail", description: "", category: "Communication", app: "gmail", type: "oauth" } as Integration;

beforeEach(() => {
  vi.clearAllMocks();
  external.native = false;
  external.opened = [];
});

describe("integration connect opening", () => {
  it("Android app: never pre-opens about:blank, opens the real URL in the external browser", async () => {
    external.native = true;
    connectFn.mockResolvedValue({ url: "https://connect.composio.dev/link/abc" });
    const open = vi.spyOn(window, "open");
    const result = await startIntegrationConnection(gmail);
    expect(open).not.toHaveBeenCalled();
    expect(external.opened).toEqual(["https://connect.composio.dev/link/abc"]);
    expect(result).toEqual({ mode: "external", popup: null });
    open.mockRestore();
  });

  it("Android app OAuth-app connect also opens externally with the real URL", async () => {
    external.native = true;
    connectOAuthFn.mockResolvedValue({ url: "https://connect.composio.dev/link/xyz" });
    const open = vi.spyOn(window, "open");
    const result = await startOAuthAppConnection(gmail, "id", "secret");
    expect(open).not.toHaveBeenCalled();
    expect(external.opened).toEqual(["https://connect.composio.dev/link/xyz"]);
    expect(result.mode).toBe("external");
    open.mockRestore();
  });

  it("Android app: missing/invalid connect URL fails instead of opening a blank page", async () => {
    external.native = true;
    connectFn.mockResolvedValue({});
    await expect(startIntegrationConnection(gmail)).rejects.toThrow(/unavailable/);
    expect(external.opened).toEqual([]);
  });

  it("web: pre-opened popup is navigated to the real URL", async () => {
    connectFn.mockResolvedValue({ url: "https://connect.composio.dev/link/web" });
    const popup = { location: { href: "" }, close: vi.fn() } as unknown as Window;
    const result = await startIntegrationConnection(gmail, popup);
    expect((popup as unknown as { location: { href: string } }).location.href).toBe("https://connect.composio.dev/link/web");
    expect(result.mode).toBe("oauth");
  });

  it("web: connect opens a new tab, never this tab", async () => {
    connectFn.mockResolvedValue({ url: "https://connect.composio.dev/link/tab" });
    const popup = { location: { href: "" }, close: vi.fn() } as unknown as Window;
    const open = vi.spyOn(window, "open").mockReturnValue(popup);
    const result = await startIntegrationConnection(gmail);
    expect(open).toHaveBeenCalledWith("about:blank", "_blank");
    expect(result.mode).toBe("oauth");
    open.mockRestore();
  });

  it("web: invalid URL closes the popup instead of stranding it blank", async () => {
    connectFn.mockResolvedValue({ url: "about:blank" });
    const popup = { location: { href: "" }, close: vi.fn() } as unknown as Window;
    await expect(startIntegrationConnection(gmail, popup)).rejects.toThrow(/unavailable/);
    expect((popup as unknown as { close: ReturnType<typeof vi.fn> }).close).toHaveBeenCalled();
  });
});
