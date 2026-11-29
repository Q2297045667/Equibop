/*
 * Vesktop, a desktop app aiming to give you a snappier Discord Experience
 * Copyright (c) 2025 Vendicated and Vesktop contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { join } from "path";
import { pathToFileURL } from "url";

import { BrowserWindow, net } from "electron";
import type { Locale } from "shared/i18n";

import { getLocale, getTranslationData, onLocaleChange } from "./i18n";
import { isPathInDirectory } from "./utils/isPathInDirectory";

const STATIC_DIR = join(__dirname, "..", "..", "static");

export async function handleVesktopStaticProtocol(path: string) {
    if (path === "/i18n.json") {
        return Response.json(getTranslationData(), { headers: { "Cache-Control": "no-store" } });
    }

    const fullPath = join(STATIC_DIR, path);
    if (!isPathInDirectory(fullPath, STATIC_DIR)) {
        return new Response(null, { status: 404 });
    }

    return net.fetch(pathToFileURL(fullPath).href);
}

export function loadView(browserWindow: BrowserWindow, view: string, params?: URLSearchParams) {
    const url = new URL(`equibop://static/views/${view}`);
    if (params) {
        url.search = params.toString();
    }
    const { webContents } = browserWindow;
    const viewUrl = url.toString();
    const updateLocale = (locale: Locale) => {
        if (webContents.isDestroyed() || webContents.getURL() !== viewUrl) return;

        webContents
            .executeJavaScript(`
                if (location.href === ${JSON.stringify(viewUrl)}) {
                    window.dispatchEvent(new CustomEvent("equibop:locale-change", { detail: ${JSON.stringify(locale)} }));
                }
            `)
            .catch(() => {});
    };

    browserWindow.once("closed", onLocaleChange(updateLocale));
    webContents.on("did-finish-load", () => updateLocale(getLocale()));

    return browserWindow.loadURL(viewUrl);
}
