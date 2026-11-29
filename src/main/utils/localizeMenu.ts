/*
 * Vesktop, a desktop app aiming to give you a snappier Discord Experience
 * Copyright (c) 2026 Vendicated and Vesktop contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import type { MenuItem } from "electron";

import { hasMessage, t } from "../i18n";

export function localizeMenuItem(item: MenuItem) {
    const role = item.role?.toLowerCase();
    let key = `app.menu.${role ?? item.label}`;
    if (role === "quit") {
        if (process.platform === "darwin") key = "app.menu.quitMac";
        if (process.platform === "win32") key = "app.menu.exit";
    } else if (role === "close" && process.platform !== "darwin") {
        key = "app.menu.closeShort";
    } else if (role === "hideothers") {
        key = "app.menu.hideOthers";
    }
    if (hasMessage(key)) item.label = t(key);
    item.submenu?.items.forEach(localizeMenuItem);
}
