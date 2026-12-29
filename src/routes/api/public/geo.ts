import { createFileRoute } from "@tanstack/react-router";
import { platformCountry } from "@/lib/payments/platformCountry";

/**
 * Visitor country from the edge request headers. Used to pick the local
 * currency shown on pricing when the device timezone/locale lies (VPN, phone
 * set to en-US, etc.). No personal data is returned — just the ISO country.
 */
function countryFromRequest(request: Request): string | null {
  // Same trust rules as checkout: never honour a browser-supplied country.
  return platformCountry(request);
}

export const Route = createFileRoute("/api/public/geo")({
  server: {
    handlers: {
      GET: async ({ request }) =>
        new Response(JSON.stringify({ country: countryFromRequest(request) }), {
          headers: {
            "content-type": "application/json",
            "cache-control": "no-store",
            "access-control-allow-origin": "*",
          },
        }),
    },
  },
});
