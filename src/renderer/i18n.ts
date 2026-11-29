/*
 * Vesktop, a desktop app aiming to give you a snappier Discord Experience
 * Copyright (c) 2026 Vendicated and Vesktop contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { filters, waitFor } from "@equicord/types/webpack";
import { type LocaleStore, React } from "@equicord/types/webpack/common";
import { canonicalizeLocale, createI18n, type Locale } from "shared/i18n";

import { VesktopLogger } from "./logger";

const { locale, catalogs } = VesktopNative.app.getTranslationData();
const i18n = createI18n(catalogs, () => [locale]);
export const { t } = i18n;

export function useLocale() {
    return React.useSyncExternalStore(i18n.onLocaleChange, i18n.getLocale);
}

waitFor(filters.byStoreName("LocaleStore"), (store: typeof LocaleStore) => {
    let lastReported: Locale | undefined;
    function syncLocale() {
        if (store.locale === lastReported) return;
        const requested = canonicalizeLocale(store.locale);
        if (!requested || requested === lastReported) return;
        lastReported = requested;
        VesktopNative.app.setDiscordLocale(requested).catch(error => {
            if (lastReported === requested) lastReported = undefined;
            VesktopLogger.warn("Failed to sync the Discord locale", error);
        });
        i18n.setLocale(i18n.resolveLocale([requested]));
    }
    store.addChangeListener(syncLocale);
    syncLocale();
});
