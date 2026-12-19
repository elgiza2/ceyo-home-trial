import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { PreviewGlassBar } from "./PreviewGlassBar";
import { MediaLightbox } from "./MediaLightbox";

describe("PreviewGlassBar (direction 2, one line)", () => {
  it("is a single floating glass line with name and actions", () => {
    render(
      <PreviewGlassBar name="report.pdf" leading={<button>Back</button>}>
        <button>Download</button>
      </PreviewGlassBar>,
    );
    const bar = screen.getByTestId("preview-glass-bar");
    expect(bar.className).toContain("backdrop-blur-2xl");
    expect(bar.className).toContain("rounded-full");
    expect(bar.className).toContain("h-14");
    expect(screen.getByText("report.pdf")).toBeInTheDocument();
    expect(screen.getByText("Back")).toBeInTheDocument();
    expect(screen.getByText("Download")).toBeInTheDocument();
  });

  it("image and video previews use the one-line bar, no top toolbar", () => {
    const { unmount } = render(
      <MediaLightbox open onClose={() => {}} name="cat.png" url="https://example.com/cat.png" mime="image/png" onDownload={() => {}} />,
    );
    expect(screen.getByTestId("preview-glass-bar")).toBeInTheDocument();
    expect(screen.getAllByText("cat.png")[0]).toBeInTheDocument();
    expect(screen.getByLabelText("Close")).toBeInTheDocument();
    expect(screen.getByLabelText("Download cat.png")).toBeInTheDocument();
    unmount();
    render(
      <MediaLightbox open onClose={() => {}} name="clip.mp4" url="https://example.com/clip.mp4" mime="video/mp4" />,
    );
    expect(screen.getByTestId("preview-glass-bar")).toBeInTheDocument();
    expect(screen.getAllByText("clip.mp4")[0]).toBeInTheDocument();
  });
});
