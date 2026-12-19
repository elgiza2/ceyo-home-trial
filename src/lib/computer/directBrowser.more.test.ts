// @vitest-environment node
import { describe, expect, it, vi, afterEach } from "vitest";
import { directBrowser } from "./directBrowser.server";

type Listener = (event: { data?: string }) => void;

class FakeSocket {
  static instances: FakeSocket[] = [];
  url: string;
  sent: string[] = [];
  closed = false;
  navigateErrorText: string | null = null;
  private listeners = new Map<string, Listener[]>();

  constructor(url: string) {
    this.url = url;
    FakeSocket.instances.push(this);
    queueMicrotask(() => this.emit("open", {}));
  }
  addEventListener(type: string, fn: Listener) {
    const list = this.listeners.get(type) ?? [];
    list.push(fn);
    this.listeners.set(type, list);
  }
  removeEventListener() {}
  emit(type: string, event: { data?: string }) {
    for (const fn of this.listeners.get(type) ?? []) fn(event);
  }
  send(data: string) {
    this.sent.push(data);
    const msg = JSON.parse(data);
    let result: unknown = {};
    switch (msg.method) {
      case "Target.getTargets":
        result = { targetInfos: [{ type: "page", targetId: "t1" }] };
        break;
      case "Target.attachToTarget":
        result = { sessionId: "s1" };
        break;
      case "Page.navigate":
        result = this.navigateErrorText ? { errorText: this.navigateErrorText } : { loaderId: "L1" };
        break;
      case "Page.getFrameTree":
        result = { frameTree: { frame: { loaderId: "L1" } } };
        break;
      case "Runtime.evaluate": {
        const expr: string = msg.params?.expression ?? "";
        if (expr.includes("location.href !== 'about:blank'")) result = { result: { value: true } };
        else if (expr.includes("url:location.href")) {
          result = { result: { value: { url: "https://example.com", text: "page text", controls: [{ tag: "BUTTON", id: "go", text: "Go" }] } } };
        } else result = { result: { value: undefined } };
        break;
      }
      case "Page.captureScreenshot":
        result = { data: "x".repeat(200) };
        break;
      default:
        result = {};
    }
    queueMicrotask(() => this.emit("message", { data: JSON.stringify({ id: msg.id, result }) }));
  }
  close() {
    this.closed = true;
  }
}

afterEach(() => {
  vi.unstubAllGlobals();
  FakeSocket.instances = [];
});

function installSocket() {
  vi.stubGlobal("WebSocket", FakeSocket);
}

describe("directBrowser over a Node WebSocket", () => {
  it("reads a page and returns url, text and controls", async () => {
    installSocket();
    const out = await directBrowser("wss://cdp.example.com/session", { action: "read" });
    expect(out.url).toBe("https://example.com");
    expect(out.text).toBe("page text");
    expect(out.controls).toEqual([{ tag: "BUTTON", id: "go", text: "Go" }]);
    expect(out.shot).toBe("x".repeat(200));
    const socket = FakeSocket.instances[0];
    expect(socket.closed).toBe(true);
    expect(socket.sent[0]).toContain("Target.getTargets");
  });

  it("captures a screenshot for look", async () => {
    installSocket();
    const out = await directBrowser("wss://cdp.example.com/session", { action: "look" });
    expect(out.shot).toBe("x".repeat(200));
  });

  it("navigates, waits for readiness, then observes", async () => {
    installSocket();
    const out = await directBrowser("wss://cdp.example.com/session", { action: "navigate", url: "https://example.com" });
    expect(out.url).toBe("https://example.com");
    const socket = FakeSocket.instances[0];
    const methods = socket.sent.map((s) => JSON.parse(s).method);
    expect(methods).toContain("Page.navigate");
    expect(methods).toContain("Page.getFrameTree");
    const nav = JSON.parse(socket.sent.find((s) => JSON.parse(s).method === "Page.navigate")!);
    expect(nav.params.url).toBe("https://example.com");
  });

  it("rejects a navigation error from the page", async () => {
    installSocket();
    const orig = FakeSocket.prototype.send;
    FakeSocket.prototype.send = function (this: FakeSocket, data: string) {
      this.navigateErrorText = "net::ERR_NAME_NOT_RESOLVED";
      return orig.call(this, data);
    };
    try {
      await expect(directBrowser("wss://cdp.example.com/session", { action: "navigate", url: "https://bad.example" })).rejects.toThrow("Navigation failed: net::ERR_NAME_NOT_RESOLVED");
    } finally {
      FakeSocket.prototype.send = orig;
    }
  });

  it("rejects unsupported keys for press", async () => {
    installSocket();
    await expect(directBrowser("wss://cdp.example.com/session", { action: "press", selector: "input", value: "F1" })).rejects.toThrow("Unsupported key");
  });

  it("sends key down/up events for supported keys", async () => {
    installSocket();
    const out = await directBrowser("wss://cdp.example.com/session", { action: "press", selector: "input", value: "Enter" });
    expect(out.url).toBe("https://example.com");
    const socket = FakeSocket.instances[0];
    const keyEvents = socket.sent.map((s) => JSON.parse(s)).filter((m) => m.method === "Input.dispatchKeyEvent");
    expect(keyEvents).toHaveLength(2);
    expect(keyEvents[0].params).toMatchObject({ type: "keyDown", key: "Enter", windowsVirtualKeyCode: 13, text: "\r" });
    expect(keyEvents[1].params).toMatchObject({ type: "keyUp", key: "Enter" });
  });

  it("clicks at coordinates and types text", async () => {
    installSocket();
    await directBrowser("wss://cdp.example.com/session", { action: "click_at", x: 100, y: 200 });
    const socket = FakeSocket.instances[0];
    const mouse = socket.sent.map((s) => JSON.parse(s)).filter((m) => m.method === "Input.dispatchMouseEvent");
    expect(mouse).toHaveLength(2);
    expect(mouse[0].params).toMatchObject({ type: "mousePressed", x: 100, y: 200 });
    expect(mouse[1].params).toMatchObject({ type: "mouseReleased", x: 100, y: 200 });

    FakeSocket.instances = [];
    await directBrowser("wss://cdp.example.com/session", { action: "type_text", value: "hello" });
    const socket2 = FakeSocket.instances[0];
    const typed = socket2.sent.map((s) => JSON.parse(s)).filter((m) => m.method === "Input.insertText");
    expect(typed).toHaveLength(1);
    expect(typed[0].params.text).toBe("hello");
  });

  it("rejects a non-wss/https endpoint", async () => {
    installSocket();
    await expect(directBrowser("http://cdp.example.com/session", { action: "read" })).rejects.toThrow("Invalid browser endpoint");
    await expect(directBrowser("ftp://cdp.example.com/session", { action: "read" })).rejects.toThrow("Invalid browser endpoint");
  });
});
