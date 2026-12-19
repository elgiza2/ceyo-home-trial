/** LiveKit token minting + room checks. Keys stay server-side; the browser
 *  only ever receives the short-lived join token minted here. */
import { AccessToken, RoomAgentDispatch, RoomConfiguration, RoomServiceClient } from "livekit-server-sdk";
import type { LivekitCredentials } from "./credentials.server";
import { CALL_TOKEN_TTL, LIVEKIT_AGENT_NAME, MAX_CALL_SECONDS, type LivekitCallMetadata } from "./session";

export type LivekitCallToken = { token: string; url: string; room: string };

export async function mintLivekitCallToken(
  creds: LivekitCredentials,
  input: { room: string; identity: string; name?: string; metadata: LivekitCallMetadata },
): Promise<LivekitCallToken> {
  const token = new AccessToken(creds.apiKey, creds.apiSecret, {
    identity: input.identity,
    name: input.name,
    ttl: CALL_TOKEN_TTL,
  });
  token.addGrant({ roomJoin: true, room: input.room, canPublish: true, canSubscribe: true, canPublishData: true });
  token.roomConfig = new RoomConfiguration({
    // One user + the voice agent. Empty/departure timeouts close ghost
    // rooms quickly; the worker enforces the max call length itself.
    maxParticipants: 2,
    emptyTimeout: 120,
    departureTimeout: 60,
    agents: [
      new RoomAgentDispatch({
        agentName: LIVEKIT_AGENT_NAME,
        metadata: JSON.stringify(input.metadata),
      }),
    ],
  });
  return { token: await token.toJwt(), url: creds.url, room: input.room };
}

/** Room name for a call: user-scoped prefix so concurrency can be checked. */
export function callRoomName(userId: string, callId: string): string {
  return `ceyo-call-${userId.slice(0, 8)}-${callId.slice(0, 8)}`;
}

export function callRoomPrefix(userId: string): string {
  return `ceyo-call-${userId.slice(0, 8)}-`;
}

/**
 * Count the user's currently-live call rooms via LiveKit's RoomService.
 * A room only counts while the USER is in it: after a failed/hung-up call
 * the agent can linger alone in the room (departure/empty timeouts), and
 * counting that ghost room refused every retry with "You're already in a
 * call" for up to a minute. Returns null when the check itself fails
 * (caller decides; a failed check must not silently claim "no call" nor
 * block every call forever).
 */
const ROOM_CHECK_TIMEOUT_MS = 2_500;
const ROOM_DELETE_TIMEOUT_MS = 3_000;

function withDeadline<T>(work: Promise<T>, ms: number): Promise<T> {
  return Promise.race([
    work,
    new Promise<never>((_, reject) => setTimeout(() => reject(new Error("livekit room check timed out")), ms)),
  ]);
}

export async function countActiveCallRooms(
  creds: LivekitCredentials,
  userId: string,
  deps: {
    listRooms?: () => Promise<Array<{ name: string; numParticipants?: number }>>;
    listParticipants?: (room: string) => Promise<Array<{ identity: string }>>;
  } = {},
): Promise<number | null> {
  try {
    const client = deps.listRooms && deps.listParticipants
      ? null
      : new RoomServiceClient(creds.url.replace(/^wss:/, "https:"), creds.apiKey, creds.apiSecret);
    const rooms = await withDeadline(deps.listRooms ? deps.listRooms() : client!.listRooms(), ROOM_CHECK_TIMEOUT_MS);
    const prefix = callRoomPrefix(userId);
    const mine = rooms.filter((r) => r.name.startsWith(prefix) && (r.numParticipants ?? 0) > 0);
    if (!mine.length) return 0;
    const listParticipants = deps.listParticipants ?? ((room: string) => client!.listParticipants(room));
    const counts = await Promise.all(mine.map(async (r) => {
      try {
        const participants = await withDeadline(listParticipants(r.name), ROOM_CHECK_TIMEOUT_MS);
        return participants.some((p) => p.identity === `user-${userId}`) ? 1 : 0;
      } catch {
        return 1; // cannot prove it is a ghost: stay conservative
      }
    }));
    return counts.reduce((a: number, b: number) => a + b, 0);
  } catch {
    return null;
  }
}

export { MAX_CALL_SECONDS };

/**
 * Delete a call room so the agent leaves immediately on hang-up.
 * Returns false when LiveKit is unreachable; a room that is already gone
 * counts as closed (idempotent end/report).
 */
export async function deleteCallRoom(
  creds: LivekitCredentials,
  room: string,
  deps: { deleteRoom?: (room: string) => Promise<void> } = {},
): Promise<boolean> {
  try {
    if (deps.deleteRoom) await withDeadline(deps.deleteRoom(room), ROOM_DELETE_TIMEOUT_MS);
    else {
      const client = new RoomServiceClient(creds.url.replace(/^wss:/, "https:"), creds.apiKey, creds.apiSecret);
      await withDeadline(client.deleteRoom(room), ROOM_DELETE_TIMEOUT_MS);
    }
    return true;
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    return /not found|does not exist/i.test(msg);
  }
}
