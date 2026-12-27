import { describe, expect, it } from "vitest";
import { PLAN_PRICES, EGYPT_INTRO_LADDERS_EGP, egyptIntroStepEgp } from "./plans";
describe("superset6 pricing guards", () => {
  it("annual stays 199/599/999, never monthly*10", () => {
    expect([PLAN_PRICES.plus.yearly, PLAN_PRICES.pro.yearly, PLAN_PRICES.ultra.yearly]).toEqual([199,599,999]);
  });
  it("Egypt intro fixed EGP, never FX 54/270/540", () => {
    expect(EGYPT_INTRO_LADDERS_EGP.plus[0]).toBe(18);
    expect(egyptIntroStepEgp("pro",1)).toBe(88);
    expect(egyptIntroStepEgp("ultra",1)).toBe(175);
    expect(Object.values(EGYPT_INTRO_LADDERS_EGP).flat()).not.toContain(54);
  });
});
