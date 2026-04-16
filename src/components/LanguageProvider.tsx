"use client";

import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import { NextIntlClientProvider } from "next-intl";

import enMessages from "@/messages/en.json";
import trMessages from "@/messages/tr.json";

type Locale = "en" | "tr";

const messages: Record<Locale, Record<string, unknown>> = {
    en: enMessages as unknown as Record<string, unknown>,
    tr: trMessages as unknown as Record<string, unknown>,
};

interface LanguageContextValue {
    locale: Locale;
    setLocale: (l: Locale) => void;
}

const LanguageContext = createContext<LanguageContextValue>({
    locale: "tr",
    setLocale: () => { },
});

export function useLanguage() {
    return useContext(LanguageContext);
}

export function LanguageProvider({ children }: { children: React.ReactNode }) {
    const [locale, setLocaleState] = useState<Locale>("tr");
    const [mounted, setMounted] = useState(false);

    useEffect(() => {
        const saved = localStorage.getItem("inallm_lang") as Locale | null;
        if (saved === "en" || saved === "tr") {
            setLocaleState(saved);
        }
        setMounted(true);
    }, []);

    const setLocale = useCallback((l: Locale) => {
        setLocaleState(l);
        localStorage.setItem("inallm_lang", l);
    }, []);

    if (!mounted) {
        return null;
    }

    return (
        <LanguageContext.Provider value={{ locale, setLocale }}>
            <NextIntlClientProvider locale={locale} messages={messages[locale]}>
                {children}
            </NextIntlClientProvider>
        </LanguageContext.Provider>
    );
}
