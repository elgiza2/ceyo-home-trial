import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { WelcomeEmail } from "./welcome";

/** The intro offer is emailed (owner, Dec 23) with the same ladder and
 * Egypt regular prices as landing/plans/checkout — never a price-free
 * welcome that leaves the $1/$2/$6 ladder undisclosed until checkout. */
describe("WelcomeEmail pricing", () => {
  it("states the ladder, regular USD and Egypt EGP prices, and links to plans", () => {
    const html = renderToStaticMarkup(<WelcomeEmail name="Alex" />);
    expect(html).toContain("$1");
    expect(html).toContain("$2");
    expect(html).toContain("$6");
    expect(html).toContain("Plus $20/mo");
    expect(html).toContain("Pro $60/mo");
    expect(html).toContain("Ultra $120/mo");
    expect(html).toContain("EGP 350/1,050/2,100");
    expect(html).toContain("/settings/plans");
    expect(html).not.toContain("1,078");
  });
});
