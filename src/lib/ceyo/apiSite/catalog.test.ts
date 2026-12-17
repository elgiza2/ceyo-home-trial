import {describe,it,expect} from "vitest";
import {MODELS,PLANS,STARTUP,isApiHost,newApiKey,hashKey} from "./catalog";
describe("ceyo api",()=>{
 it("models cover text voice image video",()=>expect(MODELS.map(m=>m.kind)).toEqual(["text","voice","image","video"]));
 it("pricing 20/60/120 no token numbers",()=>{expect(PLANS.map(p=>p.price)).toEqual([20,60,120]);expect(JSON.stringify(PLANS)).not.toMatch(/token/i)});
 it("host gate",()=>{expect(isApiHost("api.ceyo.si")).toBe(true);expect(isApiHost("ceyo.si")).toBe(false)});
 it("startup grant",()=>expect(STARTUP.credits).toBe(150000));
 it("keys hashed",async()=>{const k=newApiKey();expect(k).toMatch(/^ceyo_live_/);expect(await hashKey(k)).toHaveLength(64);expect(await hashKey(k)).not.toContain(k)});
});
