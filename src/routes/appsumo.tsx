import { createFileRoute } from "@tanstack/react-router";
import AppSumoRedeemPage from "@/pages/ceyo/AppSumoRedeemPage";

/** ceyo.si/appsumo — public AppSumo code redemption (codes flow). */
export const Route = createFileRoute("/appsumo")({
  ssr: false,
  component: AppSumoRedeemPage,
  head: () => ({
    meta: [
      { title: "Redeem your AppSumo code — Ceyo" },
      { name: "description", content: "Create your Ceyo account and redeem the code from your AppSumo purchase." },
      { name: "robots", content: "noindex" },
    ],
  }),
});
