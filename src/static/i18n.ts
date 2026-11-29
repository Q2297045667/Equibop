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

applyLocale = i18n.setLocale;

// A locale notification can arrive while the catalog request is still in flight.
const latestLocale = pendingLocales.findLast(i18n.isLocale);
if (latestLocale) applyLocale(latestLocale);
pendingLocales.length = 0;

const translatedAttributes = ["alt", "aria-description", "aria-label", "placeholder", "title"].map(attribute => ({
    attribute,
    source: `data-i18n-${attribute}`
}));
const selectors = ["[data-i18n]", ...translatedAttributes.map(({ source }) => `[${source}]`)];
const elements = document.querySelectorAll<HTMLElement>(selectors.join(","));

function render() {
    document.documentElement.lang = i18n.getLocale();
    for (const element of elements) {
        const { i18n: key } = element.dataset;
        if (key && i18n.hasMessage(key)) {
            const translated = t(key);
            if (element.textContent !== translated) element.textContent = translated;
        }

        for (const { attribute, source } of translatedAttributes) {
            const key = element.getAttribute(source);
            if (key && i18n.hasMessage(key)) {
                const translated = t(key);
                if (element.getAttribute(attribute) !== translated) element.setAttribute(attribute, translated);
            }
        }
    }
}

render();
i18n.onLocaleChange(render);
