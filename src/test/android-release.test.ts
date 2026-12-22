import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Version unified 22 Dec 2026 with the latest known Android source
// (~/workspace/ceyo-android/app-gradle: 1.7.13 / versionCode 57; last
// shipped APK was 1.7.11 / 55). Keep this in step with that source.
describe("Android 1.7.13 release", () => {
  const gradle = readFileSync("android/app/build.gradle", "utf8");

  it("uses the current release name", () => {
    expect(gradle).toContain(
      'versionName (System.getenv("CEYO_ANDROID_TRY") == "1" ? "1.7.13-try" : "1.7.13")',
    );
  });

  it("defaults the upload code to 57 (1.7.13), beyond shipped 55 (1.7.11)", () => {
    expect(gradle).toContain(
      "versionCode = (System.getenv('CEYO_ANDROID_VERSION_CODE') ?: '57').toInteger()",
    );
  });
});
