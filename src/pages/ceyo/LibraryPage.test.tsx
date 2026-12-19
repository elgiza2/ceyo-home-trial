import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { mocks } = vi.hoisted(() => ({
  mocks: { goBack: vi.fn(), lang: "en" as string, resourceList: vi.fn() },
}));
vi.mock("@/hooks/useSmartBack", () => ({ useSmartBack: () => mocks.goBack }));
vi.mock("@/lib/authI18n", () => ({ useUserLang: () => mocks.lang }));
vi.mock("@/components/agent/ResourceList", () => ({
  ResourceList: (props: { kind: string; query: string }) => {
    mocks.resourceList(props);
    return <div data-testid="resource-list">{props.kind}:{props.query}</div>;
  },
}));

import LibraryPage from "./LibraryPage";

describe("LibraryPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.lang = "en";
  });
  afterEach(cleanup);

  it("renders the English heading and search", () => {
    render(<LibraryPage />);
    expect(screen.getByText("Library")).toBeTruthy();
    expect(screen.getByPlaceholderText("Search files…")).toBeTruthy();
    expect(screen.getByLabelText("Search files")).toBeTruthy();
  });

  it("renders the Arabic heading and search for ar-eg", () => {
    mocks.lang = "ar-eg";
    render(<LibraryPage />);
    expect(screen.getByText("المكتبة")).toBeTruthy();
    expect(screen.getByPlaceholderText("ابحث في الملفات…")).toBeTruthy();
    expect(screen.getByLabelText("ابحث في الملفات")).toBeTruthy();
  });

  it("lists all files with an empty query", () => {
    render(<LibraryPage />);
    expect(mocks.resourceList).toHaveBeenCalledWith(expect.objectContaining({ kind: "files", query: "", gallery: true, filter: "all" }));
    expect(screen.getByTestId("resource-list").textContent).toBe("files:");
  });

  it("passes the typed query to the resource list", () => {
    render(<LibraryPage />);
    fireEvent.change(screen.getByLabelText("Search files"), { target: { value: "invoice" } });
    expect(mocks.resourceList).toHaveBeenLastCalledWith(expect.objectContaining({ kind: "files", query: "invoice" }));
    expect(screen.getByTestId("resource-list").textContent).toBe("files:invoice");
  });

  it("goes back with the smart-back handler", () => {
    render(<LibraryPage />);
    fireEvent.click(screen.getByLabelText("Back"));
    expect(mocks.goBack).toHaveBeenCalledTimes(1);
  });

  it("uses the Arabic back label for ar-eg", () => {
    mocks.lang = "ar-eg";
    render(<LibraryPage />);
    expect(screen.getByLabelText("رجوع")).toBeTruthy();
  });
});

describe("Library gallery filter", () => {
  it("switches the floating filter", () => {
    mocks.lang = "en";
    render(<LibraryPage />);
    fireEvent.click(screen.getByRole("button", { name: "Images" }));
    expect(mocks.resourceList).toHaveBeenLastCalledWith(expect.objectContaining({ filter: "images", gallery: true }));
    expect(screen.getByRole("button", { name: "Images" }).getAttribute("aria-pressed")).toBe("true");
  });
});
