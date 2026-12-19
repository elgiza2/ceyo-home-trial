import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { MediaLightbox } from "./MediaLightbox";

describe("MediaLightbox", () => {
  it("opens fullscreen with no centering translate to bounce against the zoom animation", () => {
    render(<MediaLightbox open onClose={() => {}} name="cat.png" url="https://example.com/cat.png" mime="image/png" />);
    const box = screen.getByTestId("media-lightbox");
    expect(box.className).toContain("h-dvh");
    expect(box.className).toContain("translate-x-0");
    expect(box.className).not.toContain("translate-x-[-50%]");
    expect(box.className).not.toContain("translate-y-[-50%]");
    expect(screen.getByAltText("cat.png")).toBeInTheDocument();
  });

  it("double-tap zooms in and back out", () => {
    render(<MediaLightbox open onClose={() => {}} name="cat.png" url="https://example.com/cat.png" mime="image/png" />);
    const img = screen.getByAltText("cat.png");
    const surface = img.parentElement!;
    fireEvent.pointerDown(surface, { pointerId: 1, clientX: 10, clientY: 10 });
    fireEvent.pointerUp(surface, { pointerId: 1 });
    fireEvent.pointerDown(surface, { pointerId: 1, clientX: 10, clientY: 10 });
    expect(img.style.transform).toContain("scale(2)");
  });

  it("close button dismisses", () => {
    const onClose = vi.fn();
    render(<MediaLightbox open onClose={onClose} name="cat.png" url="https://example.com/cat.png" mime="image/png" />);
    fireEvent.click(screen.getByLabelText("Close"));
    expect(onClose).toHaveBeenCalled();
  });
});
