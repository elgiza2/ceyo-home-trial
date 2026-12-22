/** @doc useBrandLogo — returns the Ceyo brand icon URL. */
import ceyoIconOfficial from "@/assets/ceyo-icon-official.png";

const megsyIconUrl = ceyoIconOfficial;

export function useBrandLogo(): string {
  return megsyIconUrl;
}

export { megsyIconUrl as megsyIcon };
