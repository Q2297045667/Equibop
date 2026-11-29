/*
 * Vesktop, a desktop app aiming to give you a snappier Discord Experience
 * Copyright (c) 2026 Vendicated and Vesktop contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { app } from "electron";
import { createI18n, isLocale, type Locale, resolveLocale } from "shared/i18n";

import { State } from "./settings";

const i18n = createI18n(() =>
    isLocale(State.store.discordLocale) ? State.store.discordLocale : resolveLocale(app.getPreferredSystemLanguages())
);

export const { getLocale, onLocaleChange, t } = i18n;

export function setDiscordLocale(locale: Locale) {
    i18n.setLocale(locale);
    // Restore the last synced language for windows shown before Discord loads.
    State.store.discordLocale = locale;
}
