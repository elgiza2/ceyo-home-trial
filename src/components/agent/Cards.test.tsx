import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ mediaStatus: vi.fn() }));
vi.mock("@/lib/agentsky/client", () => ({
  mediaStatus: mocks.mediaStatus,
  agentApi: {},
  AgentApiError: class AgentApiError extends Error {},
}));

import { MediaCard, PlanCard } from "./Cards";
import type { MediaPayload } from "@/lib/agentsky/transcript";

const base: MediaPayload = {
  type: "megsy.media",
  kind: "image",
  runId: "run-1",
  token: "tok-1",
  status: "COMPLETED",
  urls: ["https://example.com/bad.png"],
  model: "img-fast",
  prompt: "a cat",
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.mediaStatus.mockResolvedValue({ status: "COMPLETED", urls: ["https://example.com/good.png"] });
});

/** A generated image whose signed link fails must never sit as a broken icon. */
describe("MediaCard image failures", () => {
  it("re-polls for fresh URLs after a failed load and shows the new image", async () => {
    render(<MediaCard media={base} lang="en" />);
    const img = document.querySelector("img")!;
    expect(img).toHaveAttribute("src", "https://example.com/bad.png");
    fireEvent.error(img);
    await waitFor(() => expect(document.querySelector("img")!).toHaveAttribute("src", "https://example.com/good.png"));
    expect(mocks.mediaStatus).toHaveBeenCalledTimes(1);
  });

  it("shows only the image: no buttons, links, or text", () => {
    const { container } = render(<MediaCard media={base} lang="en" onAction={() => {}} />);
    expect(container.querySelector("img")).toBeTruthy();
    expect(container.querySelectorAll("button, a")).toHaveLength(0);
    expect(container.textContent).toBe("");
  });

  it("shows a clean placeholder instead of a broken icon when fresh URLs fail too", async () => {
    mocks.mediaStatus.mockResolvedValue({ status: "COMPLETED", urls: ["https://example.com/bad.png"] });
    const { container } = render(<MediaCard media={base} lang="en" />);
    fireEvent.error(document.querySelector("img")!);
    await waitFor(() => expect(container.querySelector("[data-img-generating]")).toBeTruthy());
    expect(container.querySelectorAll("button, a")).toHaveLength(0);
    expect(container.textContent).toBe("");
    expect(mocks.mediaStatus).toHaveBeenCalledTimes(1);
  });
});

describe("PlanCard direction 1 timeline", () => {
  const steps = [
    { title: "Open site", status: "done" },
    { title: "Sign in", status: "in_progress" },
    { title: "Finish", status: "pending" },
  ];
  it("renders thin timeline without card box, with progress count", () => {
    const { container } = render(<PlanCard title="Plan" steps={steps} lang="en" />);
    expect(container.querySelector(".ag-plan--timeline")).toBeTruthy();
    expect(container.querySelector(".ag-card")).toBeNull();
    expect(screen.getByText("1/3")).toBeInTheDocument();
    expect(container.querySelectorAll(".ag-plan__step")).toHaveLength(3);
    expect(container.querySelector(".is-running .ag-plan__spin")).toBeTruthy();
  });
  it("failed step shows retry and calls onRetry", () => {
    const onRetry = vi.fn();
    render(<PlanCard title="Plan" steps={[{ title: "Open", status: "done" }, { title: "Pay", status: "failed" }]} lang="en" onRetry={onRetry} />);
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
  it("collapse toggles steps", () => {
    const { container } = render(<PlanCard title="Plan" steps={steps} lang="ar" />);
    fireEvent.click(screen.getByRole("button", { name: "اطوي الخطة" }));
    expect(container.querySelector(".is-collapsed")).toBeTruthy();
  });
  it("all done shows Done", () => {
    render(<PlanCard title="Plan" steps={[{ title: "A", status: "done" }]} lang="en" />);
    expect(screen.getByText("Done")).toBeInTheDocument();
  });
});
