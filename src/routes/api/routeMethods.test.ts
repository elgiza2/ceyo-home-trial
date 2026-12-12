import { describe, expect, it } from "vitest";
import { handlersOf } from "./testHelpers";
import { Route as AgentRoute } from "./agent.$";
import { Route as AnythingRoute } from "./anything";
import { Route as BillingRoute } from "./billing";
import { Route as CallFollowupRoute } from "./call-followup";
import { Route as CallVisionRoute } from "./call-vision";
import { Route as CeyoChatRoute } from "./ceyo-chat";
import { Route as CeyoTaskRoute } from "./ceyo-task";
import { Route as ChatRoute } from "./chat";
import { Route as ComputerAgentRoute } from "./computer-agent";
import { Route as DeepResearchRoute } from "./deep-research";
import { Route as DevAdminRoute } from "./dev-admin";
import { Route as DevAgentRoute } from "./dev-agent";
import { Route as DeviceSessionRoute } from "./device-session";
import { Route as LivekitCallRoute } from "./livekit-call";
import { Route as LongRunRoute } from "./long-run";
import { Route as ManusAdminRoute } from "./manus-admin";
import { Route as MarketNewsRoute } from "./market-news";
import { Route as McpRoute } from "./mcp";
import { Route as PeopleBotRoute } from "./people-bot";
import { Route as PhoneRoute } from "./phone";
import { Route as QuickToolRoute } from "./quick-tool";
import { Route as ReadUrlRoute } from "./read-url";
import { Route as RenderPdfRoute } from "./render-pdf";
import { Route as SbRoute } from "./sb.$";
import { Route as TradeableAssetsRoute } from "./tradeable-assets";
import { Route as TranscribeRoute } from "./transcribe";
import { Route as VideoCallRoute } from "./video-call";
import { Route as VoiceTranscribeRoute } from "./voice-transcribe";
import { Route as VoiceRoute } from "./voice";
import { Route as WalletActionRoute } from "./wallet-action";
import { Route as WalletRoute } from "./wallet";
import { Route as WebSearchRoute } from "./web-search";
import { Route as AgentToolsRoute } from "./public/agent-tools.$token";
import { Route as CeyoHookRoute } from "./public/ceyo-hook.$routineId.$sig";
import { Route as CeyoJobsRoute } from "./public/ceyo-jobs";
import { Route as CeyoRoutinesRoute } from "./public/ceyo-routines";
import { Route as ConfigStatusRoute } from "./public/config-status";
import { Route as FxRoute } from "./public/fx";
import { Route as GeoRoute } from "./public/geo";
import { Route as KashierWebhookRoute } from "./public/kashier-webhook";
import { Route as MediaStatusRoute } from "./public/media-status.$runId";
import { Route as MediaRoute } from "./public/media.$runId.$index";
import { Route as RefVisitRoute } from "./public/ref-visit";
import { Route as RemindersTickRoute } from "./public/reminders-tick";
import { Route as SiteRoute } from "./public/site.$siteId";
import { Route as TelegramKeysRoute } from "./public/telegram-keys";
import { Route as TelnyxVoiceRoute } from "./public/telnyx-voice";
import { Route as TgBotRoute } from "./public/tg-bot.$docId";
import { Route as TelegramChannelRoute } from "./public/channels/telegram";
import { Route as WhatsAppKeikiRoute } from "./whatsapp/keiki";
import { Route as XPollRoute } from "./public/channels/x-poll";
import { Route as XChatRoute } from "./public/channels/xchat";
import { Route as EmailAuthPreviewRoute } from "../lovable/email/auth/preview";
import { Route as EmailAuthWebhookRoute } from "../lovable/email/auth/webhook";
import { Route as EmailTransactionalPreviewRoute } from "../lovable/email/transactional/preview";

/**
 * Route-method inventory: every API endpoint must expose exactly the HTTP
 * methods its handler implements — no more (an unlisted method must not
 * silently work) and no fewer (a client-visible method must not 404).
 * Read from the route files; if a route gains or loses a method this fails.
 */
const ROUTES: [string, unknown, string[]][] = [
  ["/api/agent/$", AgentRoute, ["DELETE", "GET", "PATCH", "POST"]],
  ["/api/anything", AnythingRoute, ["OPTIONS", "POST"]],
  ["/api/billing", BillingRoute, ["POST"]],
  ["/api/call-followup", CallFollowupRoute, ["POST"]],
  ["/api/call-vision", CallVisionRoute, ["POST"]],
  ["/api/ceyo-chat", CeyoChatRoute, ["POST"]],
  ["/api/ceyo-task", CeyoTaskRoute, ["POST"]],
  ["/api/chat", ChatRoute, ["OPTIONS", "POST"]],
  ["/api/computer-agent", ComputerAgentRoute, ["OPTIONS", "POST"]],
  ["/api/deep-research", DeepResearchRoute, ["OPTIONS", "POST"]],
  ["/api/dev-admin", DevAdminRoute, ["OPTIONS", "POST"]],
  ["/api/dev-agent", DevAgentRoute, ["OPTIONS", "POST"]],
  ["/api/device-session", DeviceSessionRoute, ["POST"]],
  ["/api/livekit-call", LivekitCallRoute, ["POST"]],
  ["/api/long-run", LongRunRoute, ["OPTIONS", "POST"]],
  ["/api/manus-admin", ManusAdminRoute, ["OPTIONS", "POST"]],
  ["/api/market-news", MarketNewsRoute, ["GET"]],
  ["/api/mcp", McpRoute, ["OPTIONS", "POST"]],
  ["/api/people-bot", PeopleBotRoute, ["POST"]],
  ["/api/phone", PhoneRoute, ["POST"]],
  ["/api/quick-tool", QuickToolRoute, ["POST"]],
  ["/api/read-url", ReadUrlRoute, ["OPTIONS", "POST"]],
  ["/api/render-pdf", RenderPdfRoute, ["OPTIONS", "POST"]],
  ["/api/sb/$", SbRoute, ["DELETE", "GET", "HEAD", "OPTIONS", "PATCH", "POST", "PUT"]],
  ["/api/tradeable-assets", TradeableAssetsRoute, ["GET"]],
  ["/api/transcribe", TranscribeRoute, ["OPTIONS", "POST"]],
  ["/api/video-call", VideoCallRoute, ["POST"]],
  ["/api/voice-transcribe", VoiceTranscribeRoute, ["POST"]],
  ["/api/voice", VoiceRoute, ["GET", "POST"]],
  ["/api/wallet-action", WalletActionRoute, ["POST"]],
  ["/api/wallet", WalletRoute, ["GET"]],
  ["/api/web-search", WebSearchRoute, ["OPTIONS", "POST"]],
  ["/api/public/agent-tools/$token", AgentToolsRoute, ["GET", "POST"]],
  ["/api/public/ceyo-hook/$routineId/$sig", CeyoHookRoute, ["POST"]],
  ["/api/public/ceyo-jobs", CeyoJobsRoute, ["POST"]],
  ["/api/public/ceyo-routines", CeyoRoutinesRoute, ["GET", "POST"]],
  ["/api/public/config-status", ConfigStatusRoute, ["GET"]],
  ["/api/public/fx", FxRoute, ["GET"]],
  ["/api/public/geo", GeoRoute, ["GET"]],
  ["/api/public/kashier-webhook", KashierWebhookRoute, ["POST"]],
  ["/api/public/media-status/$runId", MediaStatusRoute, ["GET"]],
  ["/api/public/media/$runId/$index", MediaRoute, ["GET"]],
  ["/api/public/ref-visit", RefVisitRoute, ["POST"]],
  ["/api/public/reminders-tick", RemindersTickRoute, ["POST"]],
  ["/api/public/site/$siteId", SiteRoute, ["GET"]],
  ["/api/public/telegram-keys", TelegramKeysRoute, ["POST"]],
  ["/api/public/telnyx-voice", TelnyxVoiceRoute, ["POST"]],
  ["/api/public/tg-bot/$docId", TgBotRoute, ["POST"]],
  ["/api/public/channels/telegram", TelegramChannelRoute, ["POST"]],
  ["/api/whatsapp/keiki", WhatsAppKeikiRoute, ["POST"]],
  ["/api/public/channels/x-poll", XPollRoute, ["POST"]],
  ["/api/public/channels/xchat", XChatRoute, ["GET", "POST"]],
  ["/lovable/email/auth/preview", EmailAuthPreviewRoute, ["POST"]],
  ["/lovable/email/auth/webhook", EmailAuthWebhookRoute, ["POST"]],
  ["/lovable/email/transactional/preview", EmailTransactionalPreviewRoute, ["POST"]],
];

describe("API route method inventory", () => {
  it("covers every expected route file", () => {
    expect(ROUTES).toHaveLength(55);
    const paths = ROUTES.map(([p]) => p);
    expect(new Set(paths).size).toBe(paths.length);
  });

  it.each(ROUTES)("%s exposes exactly %s", (_path, route, methods) => {
    expect(Object.keys(handlersOf(route)).sort()).toEqual([...methods].sort());
  });

  it.each(ROUTES)("%s exposes only function handlers", (_path, route) => {
    for (const fn of Object.values(handlersOf(route))) expect(typeof fn).toBe("function");
  });

  it("public read-only endpoints never accept writes", () => {
    for (const [path, route] of ROUTES.filter(([p]) => p.startsWith("/api/public/") && !p.includes("agent-tools"))) {
      const methods = Object.keys(handlersOf(route));
      if (["/api/public/config-status", "/api/public/fx", "/api/public/geo"].includes(path)) {
        expect(methods).toEqual(["GET"]);
      }
      expect(methods).not.toContain("DELETE");
      expect(methods).not.toContain("PUT");
      expect(methods).not.toContain("PATCH");
    }
  });

  it("the MCP agent-tools endpoint rejects GET with 405", async () => {
    const res = await handlersOf(AgentToolsRoute).GET({ request: new Request("https://x/") });
    expect(res.status).toBe(405);
    expect(await res.text()).toBe("Method not allowed");
  });
});
