import { describe, expect, it } from "vitest";
import { mapTavilyResults } from "./tavilyCore.server";
describe("tavily",()=>{it("maps",()=>{expect(mapTavilyResults({results:[{title:"A",url:"https://a.com",content:"s",published_date:"2026-12-17"},{title:"dup",url:"https://a.com",content:"x"},{title:"bad",url:"ftp://b",content:"y"}]})).toEqual([{title:"A",url:"https://a.com",snippet:"s",date:"2026-12-17"}]);});it("empty",()=>{expect(mapTavilyResults(null)).toEqual([]);});});
