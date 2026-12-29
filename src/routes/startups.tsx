import { createFileRoute } from "@tanstack/react-router";
import { StartupsPage } from "@/pages/sites/StartupsPage";

export const Route = createFileRoute("/startups")({ component: StartupsPage });
