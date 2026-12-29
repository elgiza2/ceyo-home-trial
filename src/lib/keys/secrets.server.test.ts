import { describe, expect, it } from "vitest";
import { isBootstrapSecret, secretProviders } from "./secrets.server";

describe("secretProviders", () => {
  it("maps known secrets to existing provider names", () => {
    expect(secretProviders("KEIKI_API_KEY")[0]).toBe("keiki");
    expect(secretProviders("KEIKI_WEBHOOK_SECRET")[0]).toBe("keiki_webhook_secret");
    expect(secretProviders("MEGSY_API_KEY")[0]).toBe("megsy");
    expect(secretProviders("TELEGRAM_BOT_TOKEN")[0]).toBe("telegram");
    expect(secretProviders("DODO_PAYMENTS_API_KEY")[0]).toBe("dodo");
  });
  it("falls back to lowercase secret name", () => {
    expect(secretProviders("LOVABLE_API_KEY")).toEqual(["lovable_api_key"]);
    expect(secretProviders("CRON_JOB_SECRET")).toEqual(["cron_job_secret"]);
  });
  it("keeps Supabase bootstrap in env only", () => {
    expect(isBootstrapSecret("SUPABASE_SERVICE_ROLE_KEY")).toBe(true);
    expect(isBootstrapSecret("CEYO_SUPABASE_URL")).toBe(true);
    expect(isBootstrapSecret("KEIKI_API_KEY")).toBe(false);
  });
});
