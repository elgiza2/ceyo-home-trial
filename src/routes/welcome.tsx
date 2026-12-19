import { createFileRoute } from "@tanstack/react-router";
import { WelcomeGate } from "@/pages/agent/hub/WelcomeGate";

export const Route = createFileRoute("/welcome")({
  ssr: false,
  component: WelcomeGate,
  head: () => ({
    meta: [
      { title: "Welcome to Ceyo" },
      { name: "description", content: "A quick tour of what Ceyo can do for you: tasks, daily routines and app integrations." },
      { property: "og:title", content: "Welcome to Ceyo" },
      { property: "og:description", content: "A quick tour of Ceyo: tasks, routines and integrations." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});
