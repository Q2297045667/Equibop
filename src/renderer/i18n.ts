/*
 * Vesktop, a desktop app aiming to give you a snappier Discord Experience
 * Copyright (c) 2026 Vendicated and Vesktop contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { filters, waitFor } from "@equicord/types/webpack";
import { type LocaleStore, React } from "@equicord/types/webpack/common";
import { createI18n, type Locale, resolveLocale } from "shared/i18n";

import { VesktopLogger } from "./logger";

const i18n = createI18n(() => VesktopNative.app.getLocale());
export const { getLocale, t } = i18n;

export function useLocale() {
    return React.useSyncExternalStore(i18n.onLocaleChange, getLocale);
}

waitFor(filters.byStoreName("LocaleStore"), (store: typeof LocaleStore) => {
    let lastReported: Locale | undefined;
    function syncLocale() {
        if (!store.locale) return;
        const next = resolveLocale([store.locale]);
        if (next === lastReported) return;
        lastReported = next;
        VesktopNative.app.setDiscordLocale(next).catch(error => {
            if (lastReported === next) lastReported = undefined;
            VesktopLogger.warn("Failed to sync the Discord locale", error);
        });
        i18n.setLocale(next);
    }
    store.addChangeListener(syncLocale);
    syncLocale();
});
