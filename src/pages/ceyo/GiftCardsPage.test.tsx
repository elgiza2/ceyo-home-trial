import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach } from "vitest";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({ list: vi.fn(), redeem: vi.fn() }));
vi.mock("@/lib/payments/giftCards", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/payments/giftCards")>();
  return { ...actual, listGiftCards: api.list, redeemGiftCard: api.redeem };
});
vi.mock("@/components/billing/CheckoutSheet", () => ({ CheckoutSheet: (props: { gift: boolean; tier: string; interval: string }) => <div role="dialog">{`${props.gift}-${props.tier}-${props.interval}`}</div> }));
vi.mock("@/hooks/useSmartBack", () => ({ backToPrevious: (fallback: () => void) => fallback() }));
const play = vi.hoisted(() => ({ app: false, purchase: vi.fn() }));
vi.mock("@/lib/native/playBilling", () => ({ isPlayApp: () => play.app, purchasePlayGift: play.purchase, playGiftUnsupported: (e: unknown) => /not implemented/i.test(String((e as Error)?.message ?? e)) }));
// Stubbed directly: importing the real client throws without Supabase env.
vi.mock("@/integrations/supabase/legacyClient", () => ({
  supabase: { auth: {
    getUser: async () => ({ data: { user: { id: "11111111-2222-3333-4444-555555555555" } } }),
    getSession: async () => ({ data: { session: { access_token: "t" } } }),
  } },
}));
vi.mock("@/hooks/useCredits", () => ({ CREDITS_CHANGED_EVENT: "credits-changed" }));
// effectivePlan subscribes to supabase auth at import; stub it out.
vi.mock("@/lib/effectivePlan", () => ({ invalidateEffectivePlan: vi.fn() }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import GiftCardsPage from "./GiftCardsPage";

const renderPage = () => render(<MemoryRouter><GiftCardsPage /></MemoryRouter>);

/** Pin the browser timezone: Egypt display lock keys off it, so an
 * unpinned suite depends on the runner's timezone. */
function pinTimeZone(timeZone: string) {
  return vi.spyOn(Intl, "DateTimeFormat").mockReturnValue({ resolvedOptions: () => ({ timeZone }) } as never);
}

beforeEach(() => {
  vi.clearAllMocks();
  pinTimeZone("America/New_York");
  play.app = false;
  api.list.mockResolvedValue([]);
  api.redeem.mockResolvedValue({ ok: true, plan: "pro", interval: "yearly", current_period_end: "2027-11-30T00:00:00Z" });
});

describe("gift-card page", () => {
  it("opens gift checkout for the selected plan without starting a purchaser subscription", async () => {
    renderPage();
    fireEvent.click(screen.getByRole("button", { name: /Ceyo Pro/ }));
    fireEvent.click(screen.getByRole("switch", { name: "Gift a full year" }));
    fireEvent.click(screen.getByRole("button", { name: "Buy gift card · $599" }));
    expect(await screen.findByRole("dialog")).toHaveTextContent("true-pro-yearly");
    expect(api.redeem).not.toHaveBeenCalled();
  });

  it("rejects a malformed code before calling the server", async () => {
    renderPage();
    fireEvent.click(screen.getByRole("tab", { name: "Redeem" }));
    fireEvent.change(screen.getByRole("textbox", { name: "Gift card code" }), { target: { value: "BAD" } });
    fireEvent.click(screen.getByRole("button", { name: "Redeem gift card" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Enter a valid code");
    expect(api.redeem).not.toHaveBeenCalled();
  });

  it("redeems a valid code and reports the activated plan", async () => {
    renderPage();
    fireEvent.click(screen.getByRole("tab", { name: "Redeem" }));
    fireEvent.change(screen.getByRole("textbox", { name: "Gift card code" }), { target: { value: "ceyo-ab12c-def34" } });
    fireEvent.click(screen.getByRole("button", { name: "Redeem gift card" }));
    await waitFor(() => expect(api.redeem).toHaveBeenCalledWith("CEYO-AB12C-DEF34"));
    expect(await screen.findByRole("status")).toHaveTextContent("Ceyo Pro is active until");
  });

  it("pays with Google Play only inside the Android app and never opens the web checkout", async () => {
    play.app = true;
    play.purchase.mockResolvedValue("gift-purchase-token");
    const fetchMock = vi.fn(async () => Response.json({ orderId: "play_gift_x" }));
    vi.stubGlobal("fetch", fetchMock);
    renderPage();
    fireEvent.click(screen.getByRole("button", { name: /Ceyo Pro/ }));
    fireEvent.click(screen.getByRole("button", { name: "Buy with Google Play · $60" }));
    await waitFor(() => expect(play.purchase).toHaveBeenCalledWith("ceyo_gift_pro_monthly", "11111111-2222-3333-4444-555555555555"));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledWith("/api/billing", expect.objectContaining({ body: JSON.stringify({ action: "play_gift", tier: "pro", interval: "monthly", purchaseToken: "gift-purchase-token" }) })));
    expect(screen.queryByRole("dialog")).toBeNull();
    vi.unstubAllGlobals();
  });

  it("asks for an app update instead of the web checkout when the installed app has no Google Play gift purchase", async () => {
    play.app = true;
    play.purchase.mockRejectedValue(new Error('"CeyoPlayBilling.purchaseGift()" is not implemented on android'));
    renderPage();
    fireEvent.click(screen.getByRole("button", { name: "Buy with Google Play · $20" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Google Play checkout isn't available right now");
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});

afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

describe("gift-card Egypt price lock (v2, Dec 24)", () => {
  const quoteFetch = (byTier: Record<string, unknown>, status = 200) =>
    vi.fn(async (_url: string, init: { body: string }) => {
      const tier = JSON.parse(init.body).tier as string;
      return Response.json(byTier[tier] ?? {}, { status });
    });

  it("Egyptian display never shows EGP\s1,078: fixed 350/1,050/2,100 and buy blocked on a US quote", async () => {
    pinTimeZone("Africa/Cairo");
    vi.stubGlobal("fetch", quoteFetch({
      plus: { amount: 1078, currency: "EGP", country: "US" },
      pro: { amount: 3234, currency: "EGP", country: "US" },
      ultra: { amount: 6468, currency: "EGP", country: "US" },
    }));
    renderPage();
    expect(await screen.findByRole("button", { name: /Ceyo Plus EGP\s350/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: /Ceyo Pro EGP\s1,050/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: /Ceyo Ultra EGP\s2,100/ })).toBeTruthy();
    expect(document.body.textContent).not.toContain("1,078");
    expect(document.body.textContent).not.toContain("$20");
    await waitFor(() => expect(screen.getByRole("button", { name: /Buy gift card/ })).toBeDisabled());
    expect(screen.getByText(/couldn't confirm your country/)).toBeTruthy();
  });

  it("Egyptian display shows fixed EGP and blocks buy when the quote fails (503)", async () => {
    pinTimeZone("Africa/Cairo");
    vi.stubGlobal("fetch", quoteFetch({}, 503));
    renderPage();
    expect(screen.getByRole("button", { name: /Ceyo Plus EGP\s350/ })).toBeTruthy();
    await waitFor(() => expect(screen.getByRole("button", { name: /Buy gift card · EGP\s350/ })).toBeDisabled());
  });

  it("confirmed Egypt quote shows fixed EGP yearly prices with no currency mix", async () => {
    pinTimeZone("Africa/Cairo");
    vi.stubGlobal("fetch", quoteFetch({
      plus: { amount: 350, currency: "EGP", country: "EG" },
      pro: { amount: 1050, currency: "EGP", country: "EG" },
      ultra: { amount: 2100, currency: "EGP", country: "EG" },
    }));
    renderPage();
    fireEvent.click(screen.getByRole("switch", { name: "Gift a full year" }));
    expect(await screen.findByRole("button", { name: /Buy gift card · EGP\s3,500/ })).toBeEnabled();
    expect(screen.getByRole("button", { name: /Ceyo Pro EGP\s10,500/ })).toBeTruthy();
    expect(document.body.textContent).not.toContain("$");
  });

  it("non-Egypt EGP quotes price every tier in EGP, never mixed with USD buttons", async () => {
    vi.stubGlobal("fetch", quoteFetch({
      plus: { amount: 1078, currency: "EGP", country: "US" },
      pro: { amount: 3234, currency: "EGP", country: "US" },
      ultra: { amount: 6468, currency: "EGP", country: "US" },
    }));
    renderPage();
    expect(await screen.findByRole("button", { name: /Buy gift card · EGP\s1,078/ })).toBeEnabled();
    expect(screen.getByRole("button", { name: /Ceyo Pro EGP\s3,234/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: /Ceyo Ultra EGP\s6,468/ })).toBeTruthy();
  });
});
