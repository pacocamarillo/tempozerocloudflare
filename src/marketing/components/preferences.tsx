"use client";

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  LOCALE_KEY,
  THEME_KEY,
  isLocale,
  isTheme,
  localeTag,
  messages,
  type Locale,
  type MessageId,
  type Theme,
} from "@/marketing/lib/i18n";
import type { MessageOverrides } from "@/marketing/lib/cms";

type Preferences = {
  locale: Locale;
  theme: Theme;
  setLocale: (locale: Locale) => void;
  setTheme: (theme: Theme) => void;
  t: (id: MessageId) => string;
};

const PreferencesContext = createContext<Preferences | null>(null);

export function PreferencesProvider({
  children,
  messageOverrides = {},
}: {
  children: React.ReactNode;
  messageOverrides?: MessageOverrides;
}) {
  const [locale, setLocaleState] = useState<Locale>("es");
  const [theme, setThemeState] = useState<Theme>("light");

  useEffect(() => {
    const storage = typeof window !== "undefined" ? window.localStorage : null;
    const storedLocale = storage?.getItem(LOCALE_KEY) ?? null;
    const nextLocale = isLocale(storedLocale) ? storedLocale : "es";
    setLocaleState(nextLocale);
    document.documentElement.dataset.locale = nextLocale;
    document.documentElement.lang = localeTag(nextLocale);

    const storedTheme = storage?.getItem(THEME_KEY) ?? null;
    const domTheme = document.documentElement.dataset.theme;
    const nextTheme = isTheme(storedTheme)
      ? storedTheme
      : isTheme(domTheme)
        ? domTheme
        : "light";
    setThemeState(nextTheme);
    document.documentElement.dataset.theme = nextTheme;
  }, []);

  const value = useMemo<Preferences>(() => {
    function setLocale(next: Locale) {
      setLocaleState(next);
      if (typeof window !== "undefined") {
        window.localStorage.setItem(LOCALE_KEY, next);
      }
      document.documentElement.dataset.locale = next;
      document.documentElement.lang = localeTag(next);
    }

    function setTheme(next: Theme) {
      setThemeState(next);
      if (typeof window !== "undefined") {
        window.localStorage.setItem(THEME_KEY, next);
      }
      document.documentElement.dataset.theme = next;
    }

    return {
      locale,
      theme,
      setLocale,
      setTheme,
      t: (id) => messageOverrides[locale]?.[id] ?? messages[locale][id],
    };
  }, [locale, theme, messageOverrides]);

  return (
    <PreferencesContext.Provider value={value}>
      {children}
    </PreferencesContext.Provider>
  );
}

export function usePreferences() {
  const context = useContext(PreferencesContext);
  if (!context) {
    throw new Error("usePreferences must be used within PreferencesProvider");
  }
  return context;
}
