import { describe, expect, it } from "vitest";
import { mapKeenableResults } from "./keenableCore.server";
describe("keenable",()=>{it("maps",()=>{expect(mapKeenableResults({results:[{title:"A",url:"https://a.com",snippet:"s",published_at:"2026-12-17"}]})).toEqual([{title:"A",url:"https://a.com",snippet:"s",date:"2026-12-17"}]);});});
