import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ImageGeneratingPlaceholder, RevealImage } from "./RevealImage";

beforeEach(() => {
  window.matchMedia = ((q: string) => ({
    matches: false, media: q, addEventListener() {}, removeEventListener() {},
  })) as unknown as typeof window.matchMedia;
});

describe("RevealImage (CSS-only, no WebGL)", () => {
  it("shows the CSS mosaic while loading, then fades the img in and unmounts it", () => {
    const { container } = render(<RevealImage src="https://example.com/cat.png" alt="cat" />);
    const img = screen.getByAltText("cat");
    expect(img).toHaveStyle({ opacity: "0" });
    expect(container.querySelector(".cx-img-generating")).not.toBeNull();
    fireEvent.load(img);
    expect(screen.getByAltText("cat")).toHaveStyle({ opacity: "1" });
    expect(container.querySelector(".cx-img-generating")).toBeNull();
  });

  it("falls back to a plain visible img on load error and reports it", () => {
    const onError = vi.fn();
    const { container } = render(<RevealImage src="https://example.com/bad.png" alt="bad" onError={onError} />);
    fireEvent.error(screen.getByAltText("bad"));
    expect(onError).toHaveBeenCalledTimes(1);
    expect(screen.getByAltText("bad")).toHaveStyle({ opacity: "1" });
    expect(container.querySelector(".cx-img-generating")).toBeNull();
  });

  it("shows the img immediately under reduced motion", () => {
    window.matchMedia = ((q: string) => ({
      matches: true, media: q, addEventListener() {}, removeEventListener() {},
    })) as unknown as typeof window.matchMedia;
    const { container } = render(<RevealImage src="https://example.com/cat.png" alt="cat" />);
    expect(container.querySelector(".cx-img-generating")).toBeNull();
    expect(screen.getByAltText("cat")).toHaveStyle({ opacity: "1" });
  });

  it("generating placeholder is the CSS mosaic with its label, no shader", () => {
    const { container } = render(
      <ImageGeneratingPlaceholder aspectRatio="1 / 1">
        <span>Making your image…</span>
      </ImageGeneratingPlaceholder>,
    );
    expect(screen.getByText("Making your image…")).toBeInTheDocument();
    expect(container.querySelector('[data-img-generating="css"]')).not.toBeNull();
  });
});
