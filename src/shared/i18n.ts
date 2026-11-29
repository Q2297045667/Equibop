/*
 * Vesktop, a desktop app aiming to give you a snappier Discord Experience
 * Copyright (c) 2026 Vendicated and Vesktop contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { catalogs, type Locale, type MessageKey } from "./locales";

export type { Locale, MessageKey };
export type MessageParams = Readonly<Record<string, string | number>>;

const supportedLocales = Object.keys(catalogs) as Locale[];

export function isLocale(value: unknown): value is Locale {
    return typeof value === "string" && Object.hasOwn(catalogs, value);
}

export function hasMessage(key: string): key is MessageKey {
    return Object.hasOwn(catalogs["en-US"], key);
}

export function resolveLocale(languages: readonly string[]): Locale {
    for (const language of languages) {
        try {
            // Linux can supply POSIX locale names such as zh_CN.UTF-8.
            const tag = language.split(/[.@]/, 1)[0].replaceAll("_", "-");
            const canonical = new Intl.Locale(tag);
            if (isLocale(canonical.baseName)) return canonical.baseName;
            const requested = canonical.maximize();
            const match = supportedLocales.find(tag => {
                const supported = new Intl.Locale(tag).maximize();
                return requested.language === supported.language && requested.script === supported.script;
            });
            if (match) return match;
        } catch {
            // Ignore non-language values such as C.
        }
    }
    return "en-US";
}

export function translate(locale: Locale, key: MessageKey, params?: MessageParams): string {
    const message = catalogs[locale][key];
    if (!params) return message;
    return message.replace(/\{(\w+)\}/g, (token, name) => (Object.hasOwn(params, name) ? String(params[name]) : token));
}

/** Each Electron process or document owns a locale and the subscriptions for its lifetime. */
export function createI18n(initialLocale: () => Locale) {
    let locale: Locale | undefined;
    const listeners = new Set<(locale: Locale) => void>();

    function getLocale(): Locale {
        return (locale ??= initialLocale());
    }

    return {
        getLocale,
        setLocale(next: Locale) {
            if (getLocale() === next) return;
            locale = next;
            listeners.forEach(listener => listener(next));
        },
        onLocaleChange(listener: (locale: Locale) => void) {
            listeners.add(listener);
            return () => {
                listeners.delete(listener);
            };
        },
        t(key: MessageKey, params?: MessageParams) {
            return translate(getLocale(), key, params);
        }
    };
}
