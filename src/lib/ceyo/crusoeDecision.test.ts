import { describe, expect, it, vi } from "vitest";
vi.mock("@/lib/keys/providerKey.server", () => ({ getProviderKeyChoice: async () => null, isKeyFailure: () => false, markProviderKeyFailed: async () => {}, markProviderKeyOk: async () => {} }));
import { parseDecision, crusoeDecide } from "./crusoeDecision.server";
const opts=[{id:"search",label:"Search"},{id:"chat",label:"Chat"}];
describe("crusoe decision",()=>{
 it("parses scores",()=>{expect(parseDecision('{"choice":"search","scores":{"search":0.9,"chat":0.1}}',opts)).toEqual({choice:"search",scores:{search:0.9,chat:0.1},confidence:0.9});});
 it("rejects junk",()=>{expect(parseDecision("hello",opts)).toBeNull();});
 it("fail-soft no key",async()=>{expect(await crusoeDecide("x","q",opts)).toBeNull();});
});
