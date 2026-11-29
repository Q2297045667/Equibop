/*
 * Vesktop, a desktop app aiming to give you a snappier Discord Experience
 * Copyright (c) 2026 Vendicated and Vesktop contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import type english from "../../static/locales/en-US.json";

export type Locale = string;
export type MessageKey = keyof typeof english;
export type MessageParams = Readonly<Record<string, string | number>>;
export type TranslationCatalogs = Record<Locale, Record<string, string>>;
export interface TranslationData {
    locale: Locale;
    catalogs: TranslationCatalogs;
}

export function canonicalizeLocale(value: unknown): Locale | undefined {
    if (typeof value !== "string") return;
    try {
        return new Intl.Locale(value).toString();
    } catch {
        // Ignore values that are not well-formed language tags.
    }
}

/** Each process uses the same snapshot of the language packs found by the main process. */
export function createI18n(catalogs: TranslationCatalogs, initialLanguages: () => readonly string[]) {
    const english = catalogs["en-US"];
    const listeners = new Set<(locale: Locale) => void>();
    let supportedLocales: { tag: string; maximized: Intl.Locale }[] | undefined;
    let locale: Locale | undefined;

    function isLocale(value: unknown): boolean {
        return typeof value === "string" && Object.hasOwn(catalogs, value);
    }

    function resolveLocale(languages: readonly string[]): Locale {
        for (const language of languages) {
            if (isLocale(language)) return language;
            try {
                // Linux can supply POSIX locale names such as zh_CN.UTF-8.
                const requested = new Intl.Locale(language.split(/[.@]/, 1)[0].replaceAll("_", "-"));
                if (isLocale(requested.baseName)) return requested.baseName;
                const wanted = requested.maximize();
                supportedLocales ??= Object.keys(catalogs).map(tag => ({
                    tag,
                    maximized: new Intl.Locale(tag).maximize()
                }));
                const matches = supportedLocales.filter(
                    ({ maximized }) => maximized.language === wanted.language && maximized.script === wanted.script
                );
                const match =
                    matches.find(({ maximized }) => maximized.region === wanted.region) ??
                    matches.find(({ tag }) => tag === requested.language) ??
                    matches[0];
                if (match) return match.tag;
            } catch {
                // Skip OS values such as C and continue with the next preference.
            }
        }
        return "en-US";
    }

    function getLocale(): Locale {
        return (locale ??= resolveLocale(initialLanguages()));
    }

    function translate(locale: Locale, key: MessageKey, params?: MessageParams) {
        const messages = isLocale(locale) ? catalogs[locale] : english;
        const message = Object.hasOwn(messages, key) ? messages[key] : english[key];
        if (!params) return message;
        return message.replace(/\{(\w+)\}/g, (token, name) =>
            Object.hasOwn(params, name) ? String(params[name]) : token
        );
    }

    return {
        getLocale,
        resolveLocale,
        isLocale,
        hasMessage(key: string): key is MessageKey {
            return Object.hasOwn(english, key);
        },
        setLocale(next: Locale) {
            if (!isLocale(next) || getLocale() === next) return;
            locale = next;
            listeners.forEach(listener => listener(next));
        },
        onLocaleChange(listener: (locale: Locale) => void) {
            listeners.add(listener);
            return () => {
                listeners.delete(listener);
            };
        },
        translate,
        t(key: MessageKey, params?: MessageParams) {
            return translate(getLocale(), key, params);
        }
    };
}
