/*
 * Vesktop, a desktop app aiming to give you a snappier Discord Experience
 * Copyright (c) 2023 Vendicated and Vencord contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { join } from "path";

import { BrowserWindow } from "electron";
import { SplashProps } from "shared/browserWinProperties";
import type { MessageKey, MessageParams } from "shared/i18n";
import { STATIC_DIR } from "shared/paths";

import { DATA_DIR } from "./constants";
import { onLocaleChange, t } from "./i18n";
import { Settings } from "./settings";
import { fileExistsAsync } from "./utils/fileExists";
import { loadView } from "./vesktopStatic";

export let splash: BrowserWindow | undefined;

const totalTasks = 9;
let doneTasks = 0;

let splashReady = false;
const pendingSplashMessages: Array<[string, unknown]> = [];
let splashMessage: { key: MessageKey; params?: MessageParams } | undefined;

function sendToSplash(channel: string, payload: unknown) {
    if (!splash || splash.isDestroyed()) return;
    if (splashReady) {
        splash.webContents.send(channel, payload);
    } else {
        pendingSplashMessages.push([channel, payload]);
    }
}

function refreshSplashMessage() {
    if (!splashReady) return;
    sendToSplash("update-splash-message", splashMessage ? t(splashMessage.key, splashMessage.params) : "");
}

export async function createSplashWindow(startMinimized = false) {
    splash = new BrowserWindow({
        ...SplashProps,
        ...(process.platform === "win32"
            ? { icon: join(STATIC_DIR, "icon.ico") }
            : process.platform === "linux"
              ? { icon: join(STATIC_DIR, "icon.png") }
              : {}),
        show: !startMinimized,
        webPreferences: {
            preload: join(__dirname, "splashPreload.js")
        }
    });

    splash.webContents.setMaxListeners(15);

    const { splashBackground, splashColor, splashTheming, splashProgress, splashPixelated } = Settings.store;

    const params = new URLSearchParams();
    if (splashTheming) {
        if (splashColor) params.set("fg", splashColor);
        if (splashBackground) params.set("bg", splashBackground);
    }
    if (splashPixelated) params.set("pixelated", "");

    if (!splashProgress) {
        sendToSplash("set-splash-progress-visible", false);
    }

    splash.webContents.once("did-finish-load", () => {
        if (!splash || splash.isDestroyed()) return;
        splashReady = true;
        for (const [channel, payload] of pendingSplashMessages) {
            if (!splash || splash.isDestroyed()) return;
            splash.webContents.send(channel, payload);
        }
        pendingSplashMessages.length = 0;
        refreshSplashMessage();
    });

    const unsubscribe = onLocaleChange(refreshSplashMessage);
    splash.once("closed", () => {
        unsubscribe();
        splashReady = false;
        pendingSplashMessages.length = 0;
        splashMessage = undefined;
    });

    loadView(splash, "splash.html", params);

    const customSplashPath = join(DATA_DIR, "userAssets", "splash");
    const hasCustomSplash = await fileExistsAsync(customSplashPath);

    if (!hasCustomSplash && !splash.isDestroyed()) {
        splash.webContents.insertCSS(`
            @keyframes spin {
                from { transform: rotate(0deg); }
                to { transform: rotate(-360deg); }
            }

            img {
                animation: spin 2s linear infinite;
            }
        `);
    }

    return splash;
}

export function addSplashLog() {
    if (!splash || splash.isDestroyed()) return;
    doneTasks++;
    const percentage = Math.min(100, Math.round((doneTasks / totalTasks) * 100));
    sendToSplash("update-splash-progress", percentage);
}

export function updateSplashMessage(key?: MessageKey, params?: MessageParams) {
    if (!splash || splash.isDestroyed()) return;
    splashMessage = key ? { key, params } : undefined;
    refreshSplashMessage();
}

export function getSplashWindow() {
    if (splash && !splash.isDestroyed()) {
        return splash;
    }
}
