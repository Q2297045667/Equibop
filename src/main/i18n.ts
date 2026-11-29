/*
 * Vesktop, a desktop app aiming to give you a snappier Discord Experience
 * Copyright (c) 2026 Vendicated and Vesktop contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { join } from "node:path";

import { app } from "electron";
import { canonicalizeLocale, createI18n, type TranslationData } from "shared/i18n";
import { STATIC_DIR } from "shared/paths";

import { State } from "./settings";
import { loadTranslationFiles } from "./utils/loadTranslationFiles";

const catalogDirectory = app.isPackaged
    ? join(process.resourcesPath, "static", "locales")
    : join(STATIC_DIR, "locales");
const catalogs = loadTranslationFiles(catalogDirectory);
const i18n = createI18n(catalogs, () => {
    const saved = State.store.discordLocale;
    if (saved === undefined) return app.getPreferredSystemLanguages();

    const requested = canonicalizeLocale(saved);
    return requested ? [requested] : [];
});

export const { getLocale, hasMessage, onLocaleChange, t, translate } = i18n;

export function getTranslationData(): TranslationData {
    return { locale: getLocale(), catalogs };
}

export function setDiscordLocale(value: unknown) {
    const locale = canonicalizeLocale(value);
    if (!locale) return;

    i18n.setLocale(i18n.resolveLocale([locale]));
    // Remember Discord's preference so new packs can take effect before Discord loads.
    State.store.discordLocale = locale;
}
