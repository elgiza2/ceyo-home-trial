import { describe, expect, it } from "vitest";
import { fixedReply, publicHookOrigin, shouldAnswer, commandOf, hostedBotSystemPrompt, HOSTED_BOT_MAX_STEPS, HOSTED_BOT_ALLOWED_TOOLS, HOSTED_BOT_DISABLED_TOOLS, HOSTED_BOT_AI_REPLIES_PER_CHAT_HOUR, type HostedBotConfig } from "./telegramHosting";

const cfg: HostedBotConfig = { v: 1, bot_id: 1, username: "demo_bot", mode: "ai_chat", start_text: "أهلا", commands: [{ command: "help", description: "Help", reply: "مساعدة" }] };

describe("hosted telegram bots", () => {
  it("answers /start and known commands with their fixed text", () => {
    expect(fixedReply(cfg, "/start")).toBe("أهلا");
    expect(fixedReply(cfg, "/help@demo_bot")).toBe("مساعدة");
  });
  it("leaves free text to the AI in ai_chat mode", () => {
    expect(fixedReply(cfg, "عامل ايه")).toBeNull();
  });
  it("uses the default reply for free text in auto_reply mode", () => {
    expect(fixedReply({ ...cfg, mode: "auto_reply", default_reply: "تمام" }, "hi")).toBe("تمام");
  });
  it("only answers commands or mentions in groups", () => {
    expect(shouldAnswer(cfg, "group", "hello all")).toBe(false);
    expect(shouldAnswer(cfg, "group", "@demo_bot hi")).toBe(true);
    expect(shouldAnswer(cfg, "private", "hello")).toBe(true);
  });
  it("maps the signed-in preview host to the public dev host", () => {
    expect(publicHookOrigin("https://id-preview--abc-123.lovable.app")).toBe("https://project--abc-123-dev.lovable.app");
    expect(publicHookOrigin("http://localhost:8080", "https://x.example/app")).toBe("https://x.example");
    expect(commandOf("not a command")).toBeNull();
  });
});

describe("hosted bot agent loop", () => {
  it("caps the loop at 12 steps", () => {
    expect(HOSTED_BOT_MAX_STEPS).toBe(12);
  });

  it("allows only read/search tools and denies memory, execution, browser, discovery and writes", () => {
    expect([...HOSTED_BOT_ALLOWED_TOOLS].sort()).toEqual(["news_search", "read_url", "update_plan", "web_search"]);
    expect(HOSTED_BOT_DISABLED_TOOLS.has("list_memories")).toBe(true);
    expect(HOSTED_BOT_AI_REPLIES_PER_CHAT_HOUR).toBe(30);
    for (const allowed of HOSTED_BOT_ALLOWED_TOOLS) expect(HOSTED_BOT_DISABLED_TOOLS.has(allowed)).toBe(false);
    for (const denied of ["run_code", "file_editor", "git", "browser", "generate_pdf", "export_file", "create_full_video", "find_tools", "find_skills", "load_skill", "remember", "forget", "save_file", "read_file", "search_documents", "desktop_command", "request_integration_action", "call_user", "phone_call", "delegate_to_bot", "wallet_propose_send"]) {
      expect(HOSTED_BOT_DISABLED_TOOLS.has(denied)).toBe(true);
    }
  });

  it("builds a system prompt from the configured persona only, never owner memories", () => {
    const prompt = hostedBotSystemPrompt({ ...cfg, persona: "You sell tea. Shop opens 9am." });
    expect(prompt).toContain("You are the Telegram bot @demo_bot.");
    expect(prompt).toContain("You sell tea. Shop opens 9am.");
    expect(prompt).toContain("Never invent facts");
    expect(prompt).toContain("private information about the owner");
    expect(prompt).not.toContain("Saved owner context");
    expect(prompt).not.toContain("undefined");
  });

  it("falls back to the default persona", () => {
    const prompt = hostedBotSystemPrompt({ ...cfg, persona: undefined });
    expect(prompt).toContain("Be a friendly, helpful assistant.");
    expect(prompt).not.toContain("Saved owner context");
  });

  it("marks business chats as answering on the owner's behalf", () => {
    expect(hostedBotSystemPrompt(cfg, { business: true })).toContain("on behalf of the account owner");
  });
});

