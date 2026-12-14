// @vitest-environment node
import { describe, expect, it } from "vitest";
import { countActiveCallRooms, mintLivekitCallToken } from "./token.server";

const CREDS = {
  url: "wss://livekit.example.com",
  apiKey: "APtestapikey123456",
  apiSecret: "testsecret0123456789abcdef0123456789abcdef",
};

describe("mintLivekitCallToken", () => {
  it("mints a token for the room with the agent dispatch", async () => {
    const meta = { botId: "b1", userId: "u1", language: "en", persona: "Helpful bot", voiceId: "voice-1" };
    const out = await mintLivekitCallToken(CREDS, { room: "call-abc", identity: "user-1", name: "Hamza", metadata: meta });
    expect(out.url).toBe("wss://livekit.example.com");
    expect(out.room).toBe("call-abc");
    expect(out.token.split(".")).toHaveLength(3);
    const payload = JSON.parse(Buffer.from(out.token.split(".")[1], "base64url").toString());
    expect(payload.sub).toBe("user-1");
    expect(payload.name).toBe("Hamza");
    expect(payload.video.roomJoin).toBe(true);
    expect(payload.video.room).toBe("call-abc");
    expect(payload.video.canPublish).toBe(true);
    expect(payload.video.canSubscribe).toBe(true);
    expect(payload.roomConfig.agents[0].agentName).toBe("ceyo-voice-agent");
    expect(JSON.parse(payload.roomConfig.agents[0].metadata)).toEqual(meta);
  });

  it("mints without a display name", async () => {
    const out = await mintLivekitCallToken(CREDS, { room: "r2", identity: "u2", metadata: { botId: "b", userId: "u", language: "ar", persona: "", voiceId: "v" } });
    const payload = JSON.parse(Buffer.from(out.token.split(".")[1], "base64url").toString());
    expect(payload.sub).toBe("u2");
    expect(payload.video.room).toBe("r2");
  });
});

describe("countActiveCallRooms", () => {
  const userId = "123e4567-e89b-12d3-a456-426614174000";
  const room = `ceyo-call-${userId.slice(0, 8)}-abcd1234`;

  it("does not count a ghost room where only the agent lingers", async () => {
    const n = await countActiveCallRooms(CREDS, userId, {
      listRooms: async () => [{ name: room, numParticipants: 1 }],
      listParticipants: async () => [{ identity: "agent-ceyo-voice-agent" }],
    });
    expect(n).toBe(0);
  });

  it("counts a room the user is actually in", async () => {
    const n = await countActiveCallRooms(CREDS, userId, {
      listRooms: async () => [{ name: room, numParticipants: 2 }, { name: "ceyo-call-other-1", numParticipants: 2 }],
      listParticipants: async () => [{ identity: `user-${userId}` }, { identity: "agent-x" }],
    });
    expect(n).toBe(1);
  });
});
