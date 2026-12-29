/**
 * LiveKit adapter: registers the `phone_control` LLM tool for
 * voice-control sessions only and wires it to the room data channel.
 *
 * Destination in the repo: src/lib/livekit/phoneControlTool.ts
 * (next to agent-worker.ts; phoneControl.ts beside it).
 *
 * Which LLM actually sees this tool — read INTEGRATION.md before
 * wiring. Short version: a tool registered on the Agent is callable
 * by the pipeline Inference LLM. The current primary paths (signed
 * /api/voice-turn server turn, GPT-Live client delegation) run tools
 * server-side and never call worker-registered tools; the server's
 * existing phone_control tool reaches the separate Ceyo Control app
 * through control_commands DB polling, not this data topic. For
 * voice-control sessions the worker must therefore run the pipeline
 * path (or a future server->worker relay must be built). This file
 * is the worker half either way.
 */
import { llm } from "@livekit/agents";
import { z } from "zod";
import {
  PHONE_CONTROL_TOPIC,
  PhoneControlController,
  isVoiceControlMetadata,
  type PhoneCommandInput,
} from "./phoneControl";

/** Structural room shape (ctx.room) — avoids depending on rtc-node types. */
export type PhoneControlRoom = {
  localParticipant: {
    publishData: (
      payload: Uint8Array,
      opts: { reliable: boolean; topic: string },
    ) => Promise<unknown>;
  };
  on: (event: "dataReceived", handler: (payload: Uint8Array, participant?: unknown, kind?: unknown, topic?: string) => void) => unknown;
  off?: (event: "dataReceived", handler: (...args: never[]) => void) => unknown;
};

const targetSchema = z.object({
  text: z.string().max(200).optional().describe("Visible text of the element, exactly as in the snapshot"),
  viewId: z.string().max(200).optional().describe("viewId from the snapshot, when present"),
  contentDesc: z.string().max(200).optional().describe("Content description from the snapshot"),
  index: z.number().int().min(0).optional().describe("Node index from the snapshot (last resort)"),
});

const parameters = z.object({
  action: z.enum([
    "snapshot", "click", "long_click", "type", "scroll",
    "back", "home", "recents", "open_app", "screenshot", "wait",
  ]).describe("snapshot reads the screen (always first). click/long_click/type act on a target from a fresh snapshot."),
  target: targetSchema.optional().describe("Required for click/long_click; optional focus target for type"),
  text: z.string().max(2000).optional().describe("type: text to enter. Never passwords, codes, or card numbers."),
  direction: z.enum(["up", "down", "left", "right"]).optional().describe("scroll direction"),
  package: z.string().max(200).optional().describe("open_app: Android package name if known"),
  label: z.string().max(200).optional().describe("open_app: app name as shown on the phone"),
  ms: z.number().int().min(0).max(10_000).optional().describe("wait: milliseconds, max 10000"),
  sensitive: z.boolean().optional().describe(
    "Set true for send/pay/buy/delete/call/publish/share/transfer steps. The app asks the user to confirm in-app before running them. You cannot mark a sensitive step non-sensitive.",
  ),
});

export type PhoneControlAttachment = {
  controller: PhoneControlController;
  /** Pass as `tools: { phone_control: attachment.tool }` to the Agent. */
  tool: ReturnType<typeof buildPhoneControlTool>;
  dispose: () => void;
};

function buildPhoneControlTool(controller: PhoneControlController) {
  // Anonymous tool: the ToolContext key (phone_control) is its name.
  return llm.tool({
    description:
      "Control the user's Android phone during this call (they started the call and can stop control anytime). " +
      "Start every phone task with action \"snapshot\" to read the real screen, then click/long_click/type only " +
      "targets from that fresh snapshot, one step at a time, waiting for each result. open_app opens an app by " +
      "label or package; scroll/back/home/recents navigate; wait pauses. Sensitive steps (send, pay, buy, delete, " +
      "call, publish, share, transfer) require the user's in-app confirmation — set sensitive:true and warn them " +
      "briefly first. Never type passwords, one-time codes, or card numbers. screenshot returns metadata only, no image.",
    parameters,
    execute: async (args) => {
      const outcome = await controller.execute(args as PhoneCommandInput);
      // The LLM gets the honest outcome verbatim, including the
      // instruction on failure (rejected / timed out / snapshot first).
      return JSON.stringify(outcome);
    },
  });
}

/**
 * Attach phone control to a call. Returns null for ordinary Ceyo
 * calls (no voice-control signal in dispatch metadata) — callers then
 * build the Agent exactly as today, with no tool and no data listener.
 */
export function attachPhoneControl(
  room: PhoneControlRoom,
  meta: unknown,
  opts?: { onUserText?: (text: string) => void },
): PhoneControlAttachment | null {
  if (!isVoiceControlMetadata(meta)) return null;
  const controller = new PhoneControlController({
    transport: {
      publish: async (payload, topic) => {
        await room.localParticipant.publishData(payload, { reliable: true, topic });
      },
    },
  });
  const onData = (payload: Uint8Array, _participant?: unknown, _kind?: unknown, topic?: string) => {
    if (topic !== PHONE_CONTROL_TOPIC) return;
    // Typed commands arrive as {type:"user_text"} on the same topic.
    // Without this they were silently dropped: the controller only
    // understands command results. Route them into the agent turn.
    try {
      const msg = JSON.parse(new TextDecoder().decode(payload)) as { type?: string; text?: string };
      if (msg.type === "user_text" && typeof msg.text === "string" && msg.text.trim()) {
        opts?.onUserText?.(msg.text.trim().slice(0, 2000));
        return;
      }
    } catch { /* not JSON: fall through to the controller */ }
    controller.handleData(payload);
  };
  room.on("dataReceived", onData);
  return {
    controller,
    tool: buildPhoneControlTool(controller),
    dispose: () => {
      controller.close();
      try { room.off?.("dataReceived", onData as (...args: never[]) => void); } catch { /* room closing */ }
    },
  };
}
