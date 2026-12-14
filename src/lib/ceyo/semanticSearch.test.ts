// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/keys/secrets.server", () => ({
  poolSecret: async (name: string) => process.env[name]?.trim() || null,
}));

import {
  atlasSemanticSearch,
  indexSemanticItems,
  semanticSearchConfigured,
  voyageEmbeddings,
} from "./semanticSearch.server";

afterEach(() => {
  delete process.env.VOYAGE_API_KEY;
  delete process.env.MONGODB_URI;
  vi.unstubAllGlobals();
});

describe("semantic search fail-soft contract", () => {
  it("is unconfigured without secrets and every path returns null/0", async () => {
    expect(await semanticSearchConfigured()).toBe(false);
    expect(await voyageEmbeddings(["hello"], "query")).toBeNull();
    expect(
      await atlasSemanticSearch({ ownerId: "o1", kind: "memory", query: "hi", limit: 5 }),
    ).toBeNull();
    expect(
      await indexSemanticItems({
        ownerId: "o1",
        kind: "memory",
        items: [{ sourceId: "m1", content: "fact" }],
      }),
    ).toBe(0);
  });

  it("parses Voyage embeddings in index order when configured", async () => {
    process.env.VOYAGE_API_KEY = "test-key";
    process.env.MONGODB_URI = "mongodb+srv://example.invalid/ceyo";
    const fetchMock = vi.fn(async () =>
      new Response(
        JSON.stringify({
          data: [
            { index: 1, embedding: [0, 1] },
            { index: 0, embedding: [1, 0] },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);
    expect(await semanticSearchConfigured()).toBe(true);
    expect(await voyageEmbeddings(["a", "b"], "document")).toEqual([
      [1, 0],
      [0, 1],
    ]);
    const [, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(JSON.parse(String(init.body))).toMatchObject({ input_type: "document" });
  });

  it("returns null on Voyage HTTP failure instead of throwing", async () => {
    process.env.VOYAGE_API_KEY = "test-key";
    process.env.MONGODB_URI = "mongodb+srv://example.invalid/ceyo";
    vi.stubGlobal("fetch", vi.fn(async () => new Response("no", { status: 429 })));
    expect(await voyageEmbeddings(["a"], "query")).toBeNull();
  });
});
