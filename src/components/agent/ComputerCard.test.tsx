import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
vi.mock("@/pages/agent/hub/FilePreview", () => ({ FilePreview: () => null }));
import { ComputerCard } from "./ComputerCard";

describe("ComputerCard done state", () => {
  it("collapses and closes when the task ends", () => {
    const { container, rerender } = render(<ComputerCard data={{ url: "https://live.example/x", site: "example.com", status: "live" }} />);
    expect(screen.getByText("Take control")).toBeTruthy();
    rerender(<ComputerCard data={{ url: "https://live.example/x", site: "example.com", status: "done" }} />);
    expect(screen.queryByText("Take control")).toBeNull();
    expect(container.querySelector("iframe")).toBeNull();
    expect(screen.getByText("-")).toBeTruthy();
    expect(screen.queryByText(/Done|Live now/)).toBeNull();
  });
});
