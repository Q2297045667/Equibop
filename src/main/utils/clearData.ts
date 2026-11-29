/*
 * Vesktop, a desktop app aiming to give you a snappier Discord Experience
 * Copyright (c) 2025 Vendicated and Vesktop contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { writeFile } from "fs/promises";

import { BrowserWindow, dialog } from "electron";
import { MessageBoxChoice, RESET_MARKER_FILE } from "main/constants";
import { t } from "main/i18n";

import { relaunch } from "./relaunch";

export async function clearData(win: BrowserWindow) {
    const { response } = await dialog.showMessageBox(win, {
        message: t("app.confirmReset"),
        detail: t("app.resetWarning"),
        buttons: [t("app.yes"), t("app.no")],
        cancelId: MessageBoxChoice.Cancel,
        defaultId: MessageBoxChoice.Default,
        type: "warning"
    });

    if (response === MessageBoxChoice.Cancel) return;

    // Chromium keeps files open while running, so the data is deleted on the next start instead
    await writeFile(RESET_MARKER_FILE, "");
    relaunch();
}
