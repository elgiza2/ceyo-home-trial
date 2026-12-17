/** Build real iOS & Android apps: generates a complete Expo (React Native) project the
 *  bot can write into its computer workspace, then EAS Build produces store binaries.
 *  Generation is pure/deterministic; the build itself runs on EAS free tier or the
 *  user's own Expo account (BYOK), so Ceyo pays $0. */
export interface AppSpec { name: string; slug: string; bundleId: string; description?: string; primaryColor?: string; }
export function validateAppSpec(spec: Partial<AppSpec>): { ok: boolean; errors: string[]; spec?: AppSpec } {
  const errors: string[] = [];
  const name = String(spec.name ?? "").trim();
  if (!name) errors.push("App name is required");
  const slug = String(spec.slug ?? name).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  if (!slug) errors.push("Slug is required");
  const bundleId = String(spec.bundleId ?? `si.ceyo.${slug.replace(/-/g, "")}`).toLowerCase();
  if (!/^[a-z][a-z0-9]*(\.[a-z][a-z0-9]*)+$/.test(bundleId)) errors.push("bundleId must look like com.company.app");
  if (errors.length) return { ok: false, errors };
  return { ok: true, errors, spec: { name, slug, bundleId, description: spec.description, primaryColor: spec.primaryColor ?? "#ec4899" } };
}
export function scaffoldFiles(spec: AppSpec): Record<string, string> {
  const appJson = { expo: { name: spec.name, slug: spec.slug, version: "1.0.0", orientation: "portrait", icon: "./assets/icon.png", scheme: spec.slug, userInterfaceStyle: "automatic", splash: { image: "./assets/splash.png", resizeMode: "contain", backgroundColor: "#ffffff" }, ios: { supportsTablet: true, bundleIdentifier: spec.bundleId }, android: { package: spec.bundleId, adaptiveIcon: { foregroundImage: "./assets/adaptive-icon.png", backgroundColor: "#ffffff" } }, plugins: ["expo-router"], experiments: { typedRoutes: true } } };
  const pkg = { name: spec.slug, version: "1.0.0", main: "expo-router/entry", scripts: { start: "expo start", android: "expo start --android", ios: "expo start --ios", "build:android": "eas build -p android --profile production", "build:ios": "eas build -p ios --profile production" }, dependencies: { expo: "~52.0.0", "expo-router": "~4.0.0", "expo-status-bar": "~2.0.0", react: "18.3.1", "react-native": "0.76.5", "@supabase/supabase-js": "^2.0.0" }, devDependencies: { "@babel/core": "^7.25.0", typescript: "^5.3.0" }, private: true };
  const eas = { cli: { version: ">= 12.0.0" }, build: { development: { developmentClient: true, distribution: "internal" }, preview: { distribution: "internal", android: { buildType: "apk" } }, production: { autoIncrement: true } }, submit: { production: {} } };
  return {
    "app.json": JSON.stringify(appJson, null, 2),
    "package.json": JSON.stringify(pkg, null, 2),
    "eas.json": JSON.stringify(eas, null, 2),
    "app/_layout.tsx": `import { Stack } from "expo-router";\nexport default function Layout() { return <Stack />; }\n`,
    "app/index.tsx": `import { View, Text, StyleSheet } from "react-native";\nexport default function Home() {\n  return (<View style={styles.c}><Text style={styles.t}>${spec.name}</Text><Text>${spec.description ?? "Built with Ceyo"}</Text></View>);\n}\nconst styles = StyleSheet.create({ c: { flex: 1, alignItems: "center", justifyContent: "center", gap: 8 }, t: { fontSize: 32, fontWeight: "700", color: "${spec.primaryColor}" } });\n`,
    "lib/backend.ts": `// Built-in Ceyo backend (database, auth, storage) for this app.\nimport { createClient } from "@supabase/supabase-js";\nexport const backend = createClient(process.env.EXPO_PUBLIC_CEYO_BACKEND_URL!, process.env.EXPO_PUBLIC_CEYO_BACKEND_ANON_KEY!);\n`,
    "README.md": `# ${spec.name}\n\nBuilt by your Ceyo bot. Run: npm install && npx expo start. Store builds: npx eas build -p android / -p ios.\n`,
  };
}
export const buildCommands = (platform: "android" | "ios" | "both") =>
  platform === "both" ? ["eas build -p android --profile production", "eas build -p ios --profile production"] : [`eas build -p ${platform} --profile production`];
