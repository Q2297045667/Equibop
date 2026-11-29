/*
 * Vesktop, a desktop app aiming to give you a snappier Discord Experience
 * Copyright (c) 2026 Vendicated and Vesktop contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { createI18n, hasMessage, resolveLocale } from "shared/i18n";

const preferredLocale = new URLSearchParams(location.search).get("lang");
const i18n = createI18n(() => resolveLocale(preferredLocale ? [preferredLocale] : []));
export const { t, onLocaleChange } = i18n;

const elements = document.querySelectorAll<HTMLElement>("[data-i18n]");

function render() {
    document.documentElement.lang = i18n.getLocale();
    for (const element of elements) {
        const { i18n: key } = element.dataset;
        if (key && hasMessage(key)) element.textContent = t(key);
    }
}

render();
i18n.onLocaleChange(render);

window.addEventListener("equibop:locale-change", event => {
    if (!(event instanceof CustomEvent) || typeof event.detail !== "string") return;

    i18n.setLocale(resolveLocale([event.detail]));
});
