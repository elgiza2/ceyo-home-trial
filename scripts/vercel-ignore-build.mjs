#!/usr/bin/env node
/**
 * Vercel Ignored Build Step.
 * Exit 0 = skip this build, exit 1 = build.
 *
 * Production deploys on project `ceyo` always run. Preview builds are skipped
 * to stay inside the Hobby daily limit. The duplicate project
 * `cosmic-momentum-compass` is skipped entirely so it cannot publish a second
 * production alias of this repo.
 */
const project = (process.env.VERCEL_PROJECT_NAME || "").trim();
const env = (process.env.VERCEL_ENV || "").trim();

if (project === "cosmic-momentum-compass") {
  console.log("Skipping duplicate Vercel project cosmic-momentum-compass");
  process.exit(0);
}
// The old `ceyo` project shares the real one's name, so only its team slug in
// the deployment URL tells them apart. Missing URL variables mean "build".
const urls = `${process.env.VERCEL_URL || ""} ${process.env.VERCEL_BRANCH_URL || ""}`;
if (urls.includes("-hello-95395439")) {
  console.log("Skipping duplicate Vercel team hello-95395439");
  process.exit(0);
}
if (env === "preview" && process.env.VERCEL_GIT_COMMIT_REF !== "xmas-latest") {
  console.log("Skipping preview deployment to conserve the daily build limit");
  process.exit(0);
}
process.exit(1);
