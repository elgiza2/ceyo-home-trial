export type CompanySlug = "about" | "research" | "advisors" | "news" | "contact";

export const COMPANY_PAGES: Record<CompanySlug, { title: string; description: string }> = {
  about: { title: "About", description: "Ceyo by Megsy is the personal AI bot team platform built by founder Hamza Hassan Elgzairy — AI infrastructure from Egypt, for the world." },
  research: { title: "Research", description: "The Ceyo system paper: agent loop, tools, browser and computer use, memory, skills, multi-bot teams, safety gates and voice." },
  advisors: { title: "Advisory Board", description: "Ceyo's advisory board — founder-led today, with open seats for operators in AI, product and growth." },
  news: { title: "News", description: "Ceyo company news and milestones: launches, startup programs and product updates from the personal AI bot team platform." },
  contact: { title: "Contact", description: "Contact Ceyo — hello@ceyo.si for support, billing, privacy and partnerships, plus our public channels." },
};
