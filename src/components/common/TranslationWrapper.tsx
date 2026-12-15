import { useEffect, type ReactNode } from "react";
import {
  getUserLang,
  initUserLang,
  setUserLang,
  isSupportedLang,
  useUserLang,
} from "@/lib/authI18n";
import {
  startEgyptianDom,
  stopEgyptianDom,
} from "@/lib/i18n/egyptianDom";
import { startInterfaceTranslation } from "@/lib/i18n/interfaceDom";
import { loadBundledLanguage } from "@/lib/i18n/bundledLocales";
import { normalizeAppLanguage } from "@/lib/i18n/bundledLocales";

interface TranslationWrapperProps {
  children: ReactNode;
}

/**
 * Keeps <html lang/dir> in sync with the selected language and, when the user
 * is on المصري, applies the bundled Egyptian dictionary to the rendered UI.
 *
 * Interface dictionaries are bundled; runtime translation never contacts a service.
 */
const TranslationWrapper = ({ children }: TranslationWrapperProps) => {
  const lang = useUserLang();

  useEffect(() => {
    // A `/ar-eg` or `/en` route prefix wins over the stored preference.
    const routeLang = window.location.pathname.split("/").filter(Boolean)[0]?.toLowerCase();
    if (routeLang && isSupportedLang(routeLang) && routeLang !== getUserLang()) {
      void setUserLang(routeLang, { syncRemote: false, keepSystem: true });
    } else {
      void initUserLang();
    }
    const onLanguage = (event: Event) => {
      const code = (event as CustomEvent<string>).detail;
      if (code === "system") { void initUserLang(); return; }
      const language = normalizeAppLanguage(code || "");
      if (language) void setUserLang(language, { syncRemote: false, keepSystem: true });
    };
    window.addEventListener("ceyo:language", onLanguage);
    return () => window.removeEventListener("ceyo:language", onLanguage);
  }, []);

  useEffect(() => {
    if (lang !== "ar-eg") {
      stopEgyptianDom();
      if (lang === "en") return undefined;
      // The language's dictionary is a lazy chunk; start the DOM pass once it has arrived.
      let stop: (() => void) | undefined;
      let alive = true;
      void loadBundledLanguage(lang).then(() => { if (alive) stop = startInterfaceTranslation(lang); });
      return () => { alive = false; stop?.(); };
    }

    startEgyptianDom();

    // No full-document re-pass on navigation: the observer already queues
    // every added node, text change and translatable attribute change, so
    // route swaps and async fills are covered incrementally. The old
    // 0/350/1200ms full-body walks ran three times per tap and were the
    // main source of settings-navigation lag in Arabic.
    return () => {
      stopEgyptianDom();
    };
  }, [lang]);

  return <>{children}</>;
};

export default TranslationWrapper;
