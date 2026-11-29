/*
 * Vesktop, a desktop app aiming to give you a snappier Discord Experience
 * Copyright (c) 2025 Vendicated and Vesktop contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { existsSync } from "fs";
import { join } from "path";

import { VENCORD_DIR } from "../vencordDir";
import { downloadFile } from "./http";

export function downloadVencordAsar() {
    return downloadFile("https://github.com/Equicord/Equicord/releases/latest/download/equibop.asar", VENCORD_DIR);
}

export function isValidVencordInstall(dir: string) {
    return existsSync(join(dir, "equibop/main.js"));
}

export async function ensureVencordFiles() {
    if (existsSync(VENCORD_DIR)) return;

    await downloadVencordAsar();
}
