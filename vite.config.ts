// @lovable.dev/vite-tanstack-config already includes the following — do NOT add them manually
// or the app will break with duplicate plugins:
//   - TanStack devtools (dev-only, first), tanstackStart, viteReact, tailwindcss, tsConfigPaths,
//     nitro (build-only using cloudflare as a default target), VITE_* env injection, @ path alias,
//     React/TanStack dedupe, error logger plugins, and sandbox detection (port/host/strictPort).
// You can pass additional config via defineConfig({ vite: { ... }, etc... }) if needed.
import path from "node:path";
import { loadEnv } from "vite";
import { defineConfig } from "@lovable.dev/vite-tanstack-config";

// Server routes need non-VITE secrets too. The config package still handles
// VITE_* client injection separately; never add these values to envDefine.
const serverEnv = loadEnv(process.env["NODE_ENV"] ?? "development", process.cwd(), "");
Object.assign(process.env, serverEnv);

export default defineConfig({
  // Vercel builds use its server adapter; Lovable preview keeps its managed preset.
  ...(process.env.VERCEL === "1" ? { nitro: { preset: "vercel" } } : {}),
  // Email rendering must use the hoisted entities 4.5.0 copy for its legacy `entities/lib/*` imports.
  // Match the root exactly: newer packages (htmlparser2 10) import `entities/decode` from their own v7 copy.
  vite: {
    // Which commit and Vercel project built this page (view source: ceyo-build).
    define: {
      __CEYO_BUILD__: JSON.stringify(
        `${(process.env.VERCEL_GIT_COMMIT_SHA ?? "local").slice(0, 7)} ` +
        `${process.env.VERCEL_PROJECT_PRODUCTION_URL ?? ""}`,
      ),
    },
    resolve: {
      alias: [
        { find: "entities/lib/decode.js", replacement: path.resolve(__dirname, "node_modules/entities/lib/decode.js") },
        { find: "entities/lib/encode.js", replacement: path.resolve(__dirname, "node_modules/entities/lib/encode.js") },
        { find: /^entities$/, replacement: path.resolve(__dirname, "node_modules/entities") },
        // worker-mailer imports cloudflare:sockets (SMTP); stub it out on Vercel,
        // where HTTP mail providers are used instead.
        ...(process.env.VERCEL === "1"
          ? [{ find: "cloudflare:sockets", replacement: path.resolve(__dirname, "src/lib/compat/cloudflare-sockets.stub.ts") }]
          : []),
      ],
    },
  },
  tanstackStart: {
    // Redirect TanStack Start's bundled server entry to src/server.ts (our SSR error wrapper).
    // nitro/vite builds from this
    server: { entry: "server" },
  },
});
