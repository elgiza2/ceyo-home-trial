/** Boot/loading surface colors from the saved theme, before React or
 *  the design frame can paint. Dark must never flash white. */
export function bootColors(): { background: string; color: string } {
  let dark = false;
  try {
    const saved = localStorage.getItem("megsy_theme");
    dark = saved === "dark" || (!saved && window.matchMedia?.("(prefers-color-scheme: dark)").matches) ||
      document.documentElement.getAttribute("data-theme") === "dark" ||
      document.documentElement.classList.contains("dark");
    if (saved === "light") dark = false;
  } catch { /* SSR / private mode: light default */ }
  return dark ? { background: "#000000", color: "#f5f5f7" } : { background: "#fcfcfc", color: "#111111" };
}
export const bootStyle = () => ({
  minHeight: "100dvh", display: "grid", placeItems: "center",
  ...bootColors(), fontFamily: "system-ui, sans-serif", fontSize: 28, fontWeight: 700,
} as const);
