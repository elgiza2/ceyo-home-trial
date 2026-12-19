// @vitest-environment node
// Token minting signs with jose, whose Uint8Array checks are realm-sensitive:
// under jsdom the TextEncoder comes from the jsdom realm and jose rejects its
// output. Server code runs on Node in production, so test it there too.
import { describe, expect, it } from "vitest";
import { mintLivekitCallToken } from "./token.server";
import { LIVEKIT_AGENT_NAME, type LivekitCallMetadata } from "./session";

const creds = { url: "wss://test.livekit.cloud", apiKey: "test-api-key", apiSecret: "test-api-secret-must-be-long-enough" };
const metadata: LivekitCallMetadata = {
  v: 2,
  userId: "user-123",
  botId: "bot-1",
  conversationId: "conv-1",
  groupId: "",
  callId: "call-1",
  agentName: "Layla",
  agentPrompt: "Be helpful.",
  reason: "",
  voiceId: "a0e99841-438c-4a64-b679-ae501e7d6091",
  ttsModel: "cartesia/sonic-3.6",
  language: "ar",
  turnUrl: "https://x/api/voice-turn",
  maxSeconds: 1800,
  members: [],
};

function decodePayload(jwt: string) {
  const part = jwt.split(".")[1];
  return JSON.parse(Buffer.from(part, "base64url").toString("utf8")) as Record<string, any>;
}

describe("LiveKit call token", () => {
  it("mints a JWT for the room with the agent dispatch embedded", async () => {
    const { token, url, room } = await mintLivekitCallToken(creds, { room: "ceyo-call-test-1", identity: "user-123", name: "Layla", metadata });
    expect(url).toBe("wss://test.livekit.cloud");
    expect(room).toBe("ceyo-call-test-1");
    expect(token.split(".")).toHaveLength(3);
    const payload = decodePayload(token);
    expect(payload.sub).toBe("user-123");
    expect(payload.video.room).toBe("ceyo-call-test-1");
    expect(payload.video.roomJoin).toBe(true);
    const dispatch = payload.roomConfig?.agents?.[0];
    expect(dispatch.agentName).toBe(LIVEKIT_AGENT_NAME);
    expect(JSON.parse(dispatch.metadata)).toEqual(metadata);
  });
});

describe("countActiveCallRooms deadline", () => {
  it("fails open (null) instead of hanging call start when LiveKit stalls", async () => {
    const { countActiveCallRooms } = await import("./token.server");
    const started = Date.now();
    const result = await countActiveCallRooms(creds, "user-123", {
      listRooms: () => new Promise(() => {}),
      listParticipants: async () => [],
    });
    expect(result).toBeNull();
    expect(Date.now() - started).toBeLessThan(4000);
  }, 10000);
});
