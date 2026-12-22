import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ select: vi.fn(), result: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { auth: { onAuthStateChange: vi.fn() }, from: () => ({ select: mocks.select }) } }));
import { getOwnProfile, invalidateOwnProfile } from "./ownProfile";
describe("current account schema", () => {
  beforeEach(() => { invalidateOwnProfile(); mocks.select.mockReturnValue({ eq: () => ({ maybeSingle: mocks.result }) }); });
  it("reads account identity without nonexistent credit or plan columns", async () => {
    mocks.result.mockResolvedValue({ data: { id: "owner", display_name: "Test", avatar_url: null }, error: null });
    expect((await getOwnProfile("owner"))?.display_name).toBe("Test");
    expect(mocks.select).toHaveBeenCalledWith("id, display_name, avatar_url");
  });
  it("never caches the previous account's row under the next account", async () => {
    let resolveA: (v: unknown) => void = () => {};
    mocks.result
      .mockImplementationOnce(() => new Promise((r) => { resolveA = r; }))
      .mockResolvedValueOnce({ data: { id: "account-b", display_name: "B", avatar_url: null }, error: null });
    const aPromise = getOwnProfile("account-a");
    await expect(getOwnProfile("account-b")).resolves.toMatchObject({ display_name: "B" });
    resolveA({ data: { id: "account-a", display_name: "A", avatar_url: null }, error: null });
    await expect(aPromise).resolves.toMatchObject({ display_name: "A" });
    // Fresh-cache read for B must still be B, not A's late completion.
    await expect(getOwnProfile("account-b")).resolves.toMatchObject({ display_name: "B" });
  });
  it("allows retry after a failed account read", async () => {
    mocks.result.mockResolvedValueOnce({ data: null, error: { message: "offline" } }).mockResolvedValueOnce({ data: { id: "owner", display_name: "Recovered", avatar_url: null }, error: null });
    await expect(getOwnProfile("owner")).rejects.toThrow("Could not load account");
    expect((await getOwnProfile("owner"))?.display_name).toBe("Recovered");
  });
});