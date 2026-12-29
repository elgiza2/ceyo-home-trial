import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({ load: vi.fn(), disconnect: vi.fn(), catalog: vi.fn() }));
vi.mock("@/lib/integrationBackend", () => ({
  integrationSlug: (value: string) => value,
  canonicalAppSlug: (value: string) => value.replace(/_mcp$/, ""),
  sameApp: (a: string, b: string) => a.replace(/_mcp$/, "") === b.replace(/_mcp$/, ""),
  integrationMatchesQuery: (item: any, q: string) => `${item.name} ${item.description} ${item.app}`.toLowerCase().includes(q),
  loadIntegrationConnections: api.load,
  loadToolkitCatalog: api.catalog,
  disconnectIntegration: api.disconnect,
  startIntegrationConnection: vi.fn(),
  startOAuthAppConnection: vi.fn(),
  loadIntegrationPermissions: vi.fn(async () => ({ permissions: {}, autoApproveApps: [] })),
  setIntegrationPermission: vi.fn(async () => {}),
  resolvePermissions: (all: any, slug: string, auto: any) => ({ read: all?.[slug]?.read || 'allow', write: all?.[slug]?.write || (auto?.includes(slug) ? 'allow' : 'ask'), background: all?.[slug]?.background || 'allow' }),
  waitForConnectionRefresh: vi.fn(),
}));
vi.mock("@/lib/authStore", () => ({ getAuthState: () => ({ userId: "owner" }), subscribeAuthState: () => () => {} }));
vi.mock("@/components/chat/integrations/IntegrationRow", () => ({ IntegrationLogo: () => null }));
vi.mock("@/hooks/useSmartBack", () => ({ backToPrevious: (fallback: () => void) => fallback() }));
import CeyoAppsSettings from "./CeyoAppsSettings";
import { integrations as STATIC_CATALOG } from "@/lib/integrationsData";

beforeEach(() => { api.catalog.mockReset(); api.catalog.mockImplementation(async () => STATIC_CATALOG.slice(0, 103)); localStorage.clear(); });
it("catalogue failure shows error and Retry, never a blank page (owner Dec 29)", async () => {
  api.load.mockImplementation(async () => ({ connectedApps: {}, accounts: [] }));
  api.catalog.mockRejectedValue(new Error("provider down"));
  render(<MemoryRouter initialEntries={["/settings/apps"]}><CeyoAppsSettings /></MemoryRouter>);
  expect(await screen.findByText(/App connections are not available/, {}, { timeout: 8000 })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Retry" })).toBeInTheDocument();
});
it("disconnects only the selected account and refreshes the remaining accounts", async () => {
  let accounts = [{ id: "work", app: "gmail", label: "work@example.com", status: "ACTIVE" }, { id: "personal", app: "gmail", label: "personal@example.com", status: "ACTIVE" }];
  api.load.mockImplementation(async () => ({ connectedApps: { gmail: true }, accounts: [...accounts] }));
  api.disconnect.mockImplementation(async (_item: unknown, id: string) => { accounts = accounts.filter((account) => account.id !== id); });
  render(<MemoryRouter initialEntries={["/settings/apps/gmail"]}><CeyoAppsSettings /></MemoryRouter>);
  fireEvent.click(await screen.findByRole("button", { name: "Account options work@example.com" }));
  fireEvent.click(await screen.findByRole("button", { name: "Disconnect work@example.com" }));
  await waitFor(() => expect(api.disconnect).toHaveBeenCalledWith(expect.objectContaining({ app: "gmail" }), "work"));
  await waitFor(() => expect(screen.queryByText("work@example.com")).not.toBeInTheDocument());
  expect(screen.getByText("personal@example.com")).toBeInTheDocument();
  expect(accounts.map((account) => account.id)).toEqual(["personal"]);
});
describe("connectors home", () => {
  it("connectors home: Available/Connected tabs, Featured + sections, no counter, row opens detail", async () => {
    api.load.mockImplementation(async () => ({ connectedApps: {}, accounts: [] }));
    render(<MemoryRouter initialEntries={["/settings/apps"]}><CeyoAppsSettings /></MemoryRouter>);
    expect(await screen.findByText("Connectors")).toBeInTheDocument();
    expect(screen.getByText("Available")).toBeInTheDocument();
    expect(screen.queryByText(/\/10 connected/)).not.toBeInTheDocument();
    expect(screen.getByText("Featured")).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Connected" })).toBeInTheDocument();
    const rows = document.querySelectorAll("button.cn-row");
    expect(rows.length).toBeGreaterThan(0);
    fireEvent.click(rows[0]);
    expect(await screen.findByRole("button", { name: /Connect / })).toBeInTheDocument();
  });
  it("detail starts at top even when the home list was scrolled", async () => {
    api.load.mockImplementation(async () => ({ connectedApps: {}, accounts: [] }));
    const { container } = render(<MemoryRouter initialEntries={["/settings/apps"]}><CeyoAppsSettings /></MemoryRouter>);
    const available = await screen.findByText("Available");
    const scroller = available.closest(".cn-scroll") as HTMLElement;
    scroller.scrollTop = 900;
    fireEvent.scroll(scroller);
    const row = scroller.querySelector("button.cn-row") as HTMLElement;
    fireEvent.click(row);
    expect(await screen.findByRole("button", { name: /Connect / })).toBeInTheDocument();
    expect((container.querySelector(".cn-scroll") as HTMLElement).scrollTop).toBe(0);
    expect(container.querySelector(".cn-detail-hero")).toBeInTheDocument();
  });
});
describe("connected state honesty", () => {
  beforeEach(() => { api.load.mockReset(); api.disconnect.mockReset(); });
  it("never-connected app shows Connect only, no Accounts card or fake row", async () => {
    api.load.mockImplementation(async () => ({ connectedApps: {}, accounts: [] }));
    render(<MemoryRouter initialEntries={["/settings/apps/gmail"]}><CeyoAppsSettings /></MemoryRouter>);
    expect(await screen.findByRole("button", { name: "Connect Gmail" })).toBeInTheDocument();
    expect(screen.queryByLabelText("Accounts")).not.toBeInTheDocument();
    expect(screen.queryByText("Add new account")).not.toBeInTheDocument();
    expect(screen.queryByText("Connected")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Disconnect" })).not.toBeInTheDocument();
  });
  it("abandoned INITIATED account is not shown as connected", async () => {
    api.load.mockImplementation(async () => ({
      connectedApps: {},
      accounts: [{ id: "stale", app: "gmail", label: "gmail-ab12cd34", status: "INITIATED" }],
    }));
    render(<MemoryRouter initialEntries={["/settings/apps/gmail"]}><CeyoAppsSettings /></MemoryRouter>);
    expect(await screen.findByRole("button", { name: "Connect Gmail" })).toBeInTheDocument();
    expect(screen.queryByLabelText("Accounts")).not.toBeInTheDocument();
    expect(screen.queryByText(/gmail-ab12cd34/)).not.toBeInTheDocument();
  });
  it("detail is one page: permissions + bottom Disconnect; selector offers Deny", async () => {
    api.load.mockImplementation(async () => ({
      connectedApps: { gmail: true },
      accounts: [{ id: "work", app: "gmail", label: "work@example.com", status: "ACTIVE" }],
    }));
    render(<MemoryRouter initialEntries={["/settings/apps/gmail"]}><CeyoAppsSettings /></MemoryRouter>);
    expect(await screen.findByText("work@example.com")).toBeInTheDocument();
    expect(screen.getByLabelText("Read permissions")).toBeInTheDocument();
    expect(screen.getByLabelText("Write and delete permissions")).toBeInTheDocument();
    expect(screen.getByLabelText("Background actions")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Disconnect" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Access data" }));
    expect(screen.getByRole("menuitemradio", { name: /Allow/ })).toBeInTheDocument();
    expect(screen.getByRole("menuitemradio", { name: /Ask/ })).toBeInTheDocument();
    expect(screen.getByRole("menuitemradio", { name: /Deny/ })).toBeInTheDocument();
  });
});
