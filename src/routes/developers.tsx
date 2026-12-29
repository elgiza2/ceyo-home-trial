import { createFileRoute } from "@tanstack/react-router";
import { DevelopersPage } from "@/pages/sites/DevelopersPage";

export const Route = createFileRoute("/developers")({ component: DevelopersPage });
