import { describe, expect, it } from "vitest";
import { cleanRefCode, marketerCodeForHost, marketerShare, resolveOperator } from "./rules";

const rows = [
  { username: "eigiza", role: "admin", marketer_code: null },
  { username: "raved01", role: "marketer", marketer_code: "matra" },
];

describe("referral rules", () => {
  it("matra.ceyo.app belongs to marketer matra", () => {
    expect(marketerCodeForHost("matra.ceyo.app")).toBe("matra");
    expect(marketerCodeForHost("ceyo.app")).toBeNull();
  });
  it("marketer gets 50% of each payment", () => {
    expect(marketerShare(300, 50)).toBe(150);
    expect(marketerShare(9.99, 50)).toBe(5);
  });
  it("only @eIgiza is admin", () => {
    expect(resolveOperator("eIgiza", rows)).toEqual({ role: "admin", code: null });
    expect(resolveOperator("@Raved01", rows)).toEqual({ role: "marketer", code: "matra" });
    expect(resolveOperator("someone", rows)).toBeNull();
    expect(resolveOperator(undefined, rows)).toBeNull();
  });
  it("rejects malformed referral codes", () => {
    expect(cleanRefCode("MATRA")).toBe("matra");
    expect(cleanRefCode("x';drop")).toBeNull();
  });
});

import { referralLadder, referralRewardForStage } from "./rules";
describe("unified referral ladder", () => {
  it("counts only paid referrals, 5 per stage", () => {
    expect(referralLadder(0, 0)).toMatchObject({ earnedStages: 0, remaining: 5, inCurrentStep: 0 });
    expect(referralLadder(4, 0)).toMatchObject({ earnedStages: 0, inCurrentStep: 4, remaining: 1 });
    expect(referralLadder(5, 0)).toMatchObject({ earnedStages: 1, claimableStages: 1 });
  });
  it("stage 1 and 2 are 15 free days, then $10 credit", () => {
    expect(referralRewardForStage(1)).toEqual({ kind: "free_days", days: 15 });
    expect(referralRewardForStage(2)).toEqual({ kind: "free_days", days: 15 });
    expect(referralRewardForStage(3)).toEqual({ kind: "credit", usd: 10 });
    expect(referralLadder(10, 1).claimableReward).toEqual({ kind: "free_days", days: 15 });
    expect(referralLadder(15, 2).claimableReward).toEqual({ kind: "credit", usd: 10 });
    expect(referralLadder(15, 2).nextReward).toEqual({ kind: "credit", usd: 10 });
  });
  it("credit is capped at $250 per user", () => {
    expect(referralRewardForStage(30, 250)).toBeNull();
    expect(referralRewardForStage(30, 245)).toEqual({ kind: "credit", usd: 5 });
    // 2 free stages + 25 credit stages = stage 27 max claimable.
    expect(referralLadder(500, 0).claimableStages).toBe(27);
    expect(referralLadder(500, 27, 250).claimableStages).toBe(0);
  });
});
