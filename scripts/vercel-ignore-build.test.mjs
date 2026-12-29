import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const script = join(dirname(fileURLToPath(import.meta.url)), "vercel-ignore-build.mjs");

function run(env) {
  return spawnSync(process.execPath, [script], { env: { ...process.env, ...env }, encoding: "utf8" });
}

describe("vercel-ignore-build", () => {
  it("builds production on project ceyo", () => {
    const r = run({ VERCEL_ENV: "production", VERCEL_PROJECT_NAME: "ceyo" });
    assert.equal(r.status, 1);
  });

  it("skips preview builds", () => {
    const r = run({ VERCEL_ENV: "preview", VERCEL_PROJECT_NAME: "ceyo" });
    assert.equal(r.status, 0);
  });

  it("skips the duplicate cosmic-momentum-compass project", () => {
    const r = run({ VERCEL_ENV: "production", VERCEL_PROJECT_NAME: "cosmic-momentum-compass" });
    assert.equal(r.status, 0);
  });
});
