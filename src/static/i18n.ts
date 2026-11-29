/*
 * Vesktop, a desktop app aiming to give you a snappier Discord Experience
 * Copyright (c) 2026 Vendicated and Vesktop contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { createI18n, type TranslationData } from "shared/i18n";

const pendingLocales: string[] = [];
let applyLocale = (locale: string) => {
    pendingLocales.push(locale);
};

window.addEventListener("equibop:locale-change", event => {
    if (event instanceof CustomEvent && typeof event.detail === "string") applyLocale(event.detail);
});

const response = await fetch("/i18n.json");
if (!response.ok) throw new Error(`Could not load translations (${response.status})`);

const { catalogs, locale } = (await response.json()) as TranslationData;
const i18n = createI18n(catalogs, () => [locale]);
export const { t, onLocaleChange } = i18n;

applyLocale = locale => {
    if (i18n.isLocale(locale)) i18n.setLocale(locale);
};

// A locale notification can arrive while the catalog request is still in flight.
const latestLocale = pendingLocales.findLast(i18n.isLocale);
if (latestLocale) applyLocale(latestLocale);
pendingLocales.length = 0;

const translatedAttributes = ["alt", "aria-description", "aria-label", "placeholder", "title"] as const;
const selectors = ["[data-i18n]", ...translatedAttributes.map(attribute => `[data-i18n-${attribute}]`)];
const elements = document.querySelectorAll<HTMLElement>(selectors.join(","));

function render() {
    document.documentElement.lang = i18n.getLocale();
    for (const element of elements) {
        const { i18n: key } = element.dataset;
        if (key && i18n.hasMessage(key)) element.textContent = t(key);

        for (const attribute of translatedAttributes) {
            const key = element.getAttribute(`data-i18n-${attribute}`);
            if (key && i18n.hasMessage(key)) element.setAttribute(attribute, t(key));
        }
    }
}

render();
i18n.onLocaleChange(render);
