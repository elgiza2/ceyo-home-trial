import { describe, it, expect } from "vitest";
import { htmlVideoJob } from "./htmlVideo";
describe("htmlVideoJob", () => {
  it("keeps the HTML out of the shell and writes to outputs", () => {
    const job = htmlVideoJob({ html: "<div>'; rm -rf / #</div>", name: "promo video.mp4" });
    expect(job.out).toBe("/home/user/outputs/promo-video.mp4");
    expect(job.script).not.toContain("rm -rf");
  });
  it("rejects videos over 90 seconds", () => {
    expect(() => htmlVideoJob({ html: "x", duration: 200 })).toThrow();
  });
});
describe("motion QC", () => {
  it("fails static renders and seeks CSS animations", () => {
    const job = htmlVideoJob({ html: "<div>hi</div>", duration: 30 });
    expect(job.script).toContain("STATIC_VIDEO_QC_FAILED");
    expect(job.script).toContain("getAnimations");
    expect(job.script).toContain("timeScale");
  });
});
