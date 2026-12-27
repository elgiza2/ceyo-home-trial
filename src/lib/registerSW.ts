async function unregisterAppSw(): Promise<void> {
  if (!("serviceWorker" in navigator)) return;
  try {
    const regs = await navigator.serviceWorker.getRegistrations();
    for (const r of regs) {
      const url = r.active?.scriptURL || r.installing?.scriptURL || r.waiting?.scriptURL || "";
      // Single displayed code: any worker that is not the current
      // assets worker can serve an older build's shell/assets.
      // Push workers keep their own scope and are left alone.
      if (!url.includes("/ceyo-assets-sw.js") && !/push/.test(url)) {
        try { await r.unregister(); } catch { /* ignore */ }
      }
    }
  } catch { /* ignore */ }
}

export function registerAppServiceWorker(): void {
  if (typeof window === "undefined") return;
  // Remove the retired page-caching worker; fresh HTML and private reads always use the network,
  // the assets worker only adds instant hashed assets + an offline fallback page.
  void unregisterAppSw().then(async () => {
    if (!("serviceWorker" in navigator) || !["app.ceyo.si", "web.ceyo.si", "ceyo.si"].includes(window.location.hostname)) return;
    try {
      await navigator.serviceWorker.register("/ceyo-assets-sw.js", { scope: "/", updateViaCache: "none" });
    } catch { /* Offline first launch must not prevent the normal application boot. */ }
  });
}
