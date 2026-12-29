import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { BotProfilePage } from "./BotProfilePage";
import { EMPTY_PROFILE_DATA, type BotProfileData } from "./botProfileData";

const agent: any = {
  id: "bot-a", name: "Layla", description: "Fitness coach", color: "rose",
  prompt: "SECRET PERSONA: be a strict coach", isDefault: false, createdAt: "2026-12-01T00:00:00Z",
};
const now = new Date().toISOString();
const full: BotProfileData = {
  activity: [
    { id: "job:1", title: "Build my workout plan", detail: "", at: now, status: "running", kind: "job" },
    { id: "job:2", title: "Old report", detail: "", at: now, status: "completed", kind: "job" },
  ],
  approvals: [{ id: "a1", title: "Browser action on example.com", detail: "Browser · example.com", at: now, status: "pending" }],
  browser: [{ id: "browser:1", title: "example.com", host: "example.com", status: "completed", at: now }],
  scheduled: [{
    id: "r1", title: "Morning brief", detail: "", goal: "Summarize my day",
    nextRunAt: now, recurrence: "Daily at 9:00 AM", state: "scheduled",
    active: true, lastError: "", lastResult: "",
  }],
  soulUpdatedAt: "2026-12-10T00:00:00Z",
  memoryUpdatedAt: "2026-12-11T00:00:00Z",
  memoryCount: 2,
  autoExtract: true,
  morning: {
    settings: null, lastDelivery: null,
    availability: { calendar: true, email: false },
  },
  sourcesFailed: [],
};
const brainPreview = {
  memories: [
    { id: "m1", content: "بيحب الجري الصبح", bot_id: "bot-a", kind: "preference" },
    { id: "m2", content: "Shared fact", bot_id: null, kind: "fact" },
  ],
};

function renderPage(over: Record<string, unknown> = {}) {
  return render(
    <BotProfilePage agent={agent} onBack={vi.fn()} onEdit={vi.fn()} onOpenChat={vi.fn()}
      data={full} brainPreview={brainPreview} langOverride="en" {...over} />,
  );
}

describe("BotProfilePage phase 6", () => {
  it("header: close left, share right, name once, derived working status", () => {
    const { container } = renderPage();
    const head = container.querySelector(".bp-head")!;
    expect(head.getAttribute("dir")).toBe("ltr");
    expect(within(head as HTMLElement).getByRole("button", { name: "Back" })).toBeTruthy();
    expect(within(head as HTMLElement).getByRole("button", { name: "Share identity card" })).toBeTruthy();
    expect(screen.getAllByRole("heading", { name: "Layla" })).toHaveLength(1);
    expect(screen.getByRole("status").textContent).toContain("Working");
    expect(screen.getByText("Library")).toBeTruthy();
    expect(screen.getAllByText("Routines").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Skills").length).toBeGreaterThan(0);
    expect(screen.queryByText("Coding")).toBeNull();
    expect(screen.queryByText(/Slack/)).toBeNull();
    expect(screen.queryByText(/Meetings/)).toBeNull();
    expect(container.querySelector(".bp-status i")).toBeNull();
    expect(container.querySelector(".bp-chip")).toBeNull();
    expect(container.querySelector(".bp-progress")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "More" }));
    fireEvent.click(screen.getAllByRole("button", { name: /Activity/ }).at(-1)!);
    expect(screen.getByText("Build my workout plan")).toBeTruthy();
  });

  it("more sheet opens activity/approvals/browser/routines panels", () => {
    renderPage();
    fireEvent.click(screen.getByRole("button", { name: "More" }));
    fireEvent.click(screen.getAllByRole("button", { name: /Approvals/ }).at(-1)!);
    expect(screen.getByText("Browser action on example.com")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Back" }));
    fireEvent.click(screen.getByRole("button", { name: "More" }));
    fireEvent.click(screen.getByRole("button", { name: /Browser tasks/ }));
    expect(screen.getByText("example.com")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Back" }));
    fireEvent.click(screen.getAllByRole("button", { name: /Routines/ })[0]);
    expect(screen.getByText("Morning brief")).toBeTruthy();
    expect(screen.queryByRole("switch", { name: "Morning record" })).toBeNull();
  });


  it("empty data shows honest empty states", () => {
    renderPage({ data: EMPTY_PROFILE_DATA });
    expect(screen.getByText("No active routine")).toBeTruthy();
    fireEvent.click(screen.getAllByRole("button", { name: /Routines/ })[0]);
    expect(screen.getByText("Nothing scheduled")).toBeTruthy();
  });


  it("identity: Edit wide, SOUL/MEMORY cards with real dates, soul shows own persona only there", () => {
    renderPage({ initialTab: "identity" });
    expect(screen.getByRole("button", { name: "Edit" })).toBeTruthy();
    expect(screen.getByText("SOUL")).toBeTruthy();
    expect(screen.getByText("MEMORY")).toBeTruthy();
    expect(screen.getAllByText("ACCESS WITH CARE")).toHaveLength(2);
    expect(screen.getByText(/Updated Dec 10, 2026/)).toBeTruthy();
    expect(screen.getByText(/Updated Dec 11, 2026/)).toBeTruthy();
    // Persona is not on the identity tab itself…
    expect(screen.queryByText(/SECRET PERSONA/)).toBeNull();
    // …only inside SOUL, for the owner.
    fireEvent.click(screen.getByRole("button", { name: /Soul/ }));
    expect(screen.getByText(/SECRET PERSONA/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Back" }));
    fireEvent.click(screen.getByRole("button", { name: /Memory/ }));
    expect(screen.getByText("بيحب الجري الصبح")).toBeTruthy();
    expect(screen.getByRole("switch", { name: "Automatic memory" }).getAttribute("aria-checked")).toBe("true");
  });

  it("share card carries name + public description, never persona or memory", () => {
    renderPage();
    fireEvent.click(screen.getByRole("button", { name: "Share identity card" }));
    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByText("Fitness coach")).toBeTruthy();
    expect(dialog.textContent).not.toContain("SECRET PERSONA");
    expect(dialog.textContent).not.toContain("بيحب الجري");
    expect(dialog.textContent).not.toContain("bot-a");
  });

  it("Arabic renders RTL with Arabic tab labels and status", () => {
    const { container } = renderPage({ langOverride: "ar" });
    expect(container.querySelector(".bp-page")?.getAttribute("dir")).toBe("rtl");
    expect(screen.getByText("المكتبة")).toBeTruthy();
    expect(screen.getAllByText("الروتينات").length).toBeGreaterThan(0);
    expect(screen.getAllByText("المهارات").length).toBeGreaterThan(0);
    expect(screen.getByRole("status").textContent).toContain("شغال");
  });


  it("scheduled row expands and pause calls the toggle", async () => {
    const onToggleRoutine = vi.fn(async () => true);
    renderPage({ initialTab: "scheduled", onToggleRoutine });
    fireEvent.click(screen.getByText("Morning brief"));
    expect(screen.getByText("Summarize my day")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Pause/ }));
    expect(onToggleRoutine).toHaveBeenCalledTimes(1);
  });
});
