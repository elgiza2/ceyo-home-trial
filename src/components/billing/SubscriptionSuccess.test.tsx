import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SubscriptionSuccess } from "./SubscriptionSuccess";

describe("SubscriptionSuccess", () => {
  afterEach(() => vi.useRealTimers());
  it.each(["Plus", "Pro", "Ultra"])("character speaks the %s line, then actions appear", (name) => {
    vi.useFakeTimers();
    const onContinue = vi.fn(); const onManage = vi.fn();
    const { container } = render(<SubscriptionSuccess name={name} onContinue={onContinue} onManage={onManage} />);
    expect(container.querySelector("img.sub-success-char")?.getAttribute("src")).toBe("/brand/ceyo-char.webp");
    expect(container.textContent).not.toMatch(/token/i);
    act(() => { vi.advanceTimersByTime(4000); });
    expect(screen.getByRole("heading")).toHaveTextContent(`You found it. Ceyo ${name} is active.`);
    fireEvent.click(screen.getByRole("button", { name: /Continue to Ceyo/ }));
    fireEvent.click(screen.getByRole("button", { name: "Manage subscription" }));
    expect(onContinue).toHaveBeenCalledOnce();
    expect(onManage).toHaveBeenCalledOnce();
  });
});
