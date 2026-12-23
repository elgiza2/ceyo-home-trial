// @vitest-environment node
import { describe, expect, it } from "vitest";
import { render } from "@react-email/render";
import * as React from "react";
import { TEMPLATES } from "./registry";

describe("TEMPLATES registry", () => {
  it("registers exactly three templates", () => {
    expect(Object.keys(TEMPLATES).sort()).toEqual(["account_notice", "task_completed", "welcome"]);
  });

  it("has a component and a subject for every entry", () => {
    for (const [name, entry] of Object.entries(TEMPLATES)) {
      expect(typeof entry.component, `${name} component`).toBe("function");
      expect(entry.subject, `${name} subject`).toBeDefined();
      expect(entry.displayName, `${name} displayName`).toBeTruthy();
    }
  });

  it("resolves subjects as strings and functions", () => {
    const welcome = TEMPLATES.welcome;
    expect(typeof welcome.subject).toBe("function");
    expect((welcome.subject as (d: Record<string, unknown>) => string)({ name: "Sam" })).toBe("Welcome to Ceyo, Sam");
    expect(TEMPLATES.task_completed.subject).toBe("Your Ceyo task is ready");
    expect(TEMPLATES.account_notice.subject).toBe("A notice about your Ceyo account");
  });

  it("has preview data for every entry", () => {
    expect(TEMPLATES.welcome.previewData).toEqual({ name: "Alex" });
    expect(TEMPLATES.task_completed.previewData?.title).toBe("Your task is ready");
    expect(TEMPLATES.account_notice.previewData?.title).toBe("Your account");
  });

  it("renders every registered component with its preview data", async () => {
    for (const [name, entry] of Object.entries(TEMPLATES)) {
      const html = await render(React.createElement(entry.component, entry.previewData ?? {}));
      expect(html.length).toBeGreaterThan(100);
      expect(html).toContain("Ceyo");
      expect(html, `${name} should render without crashing`).toBeTruthy();
    }
  });
});
