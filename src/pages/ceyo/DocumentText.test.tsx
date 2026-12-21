import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { DocumentText, parseDocument } from "./DocumentText";

const REPORT = [
  "شركة ميغسي للذكاء الاصطناعي هي شركة مصرية.",
  "",
  "المصادر:",
  "* [من فكرة إلى مشروع](https://www.youtube.com/watch?v=bZbK0-zAhuo)",
  "* [أكثر من 200 شركة ناشئة](https://www.facebook.com/GreatEgyptOfficial/videos/%D8%A3%D9%83%D8%AB%D8%B1/1814993/)",
].join("\n");

describe("DocumentText", () => {
  it("renders Arabic report links as named chips, never raw percent URLs", () => {
    const { container } = render(<DocumentText content={REPORT} />);
    expect(screen.getByText("من فكرة إلى مشروع")).toBeInTheDocument();
    expect(container.textContent).not.toContain("%D8");
    expect(container.textContent).not.toContain("](");
    expect(container.querySelector('a[href*="youtube.com"]')).toBeTruthy();
  });
  it("each block is dir=auto so Arabic punctuation is not reordered", () => {
    const { container } = render(<DocumentText content={REPORT} />);
    for (const el of container.querySelectorAll("p")) expect(el.getAttribute("dir")).toBe("auto");
  });
  it("parses headings, items and wrapped paragraphs", () => {
    const blocks = parseDocument("# عنوان\nسطر أول\nسطر مكمل\n\n- نقطة");
    expect(blocks.map((b) => b.kind)).toEqual(["heading", "para", "item"]);
    expect(blocks[1].text).toContain("سطر أول سطر مكمل");
  });
});
