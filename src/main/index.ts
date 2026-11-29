/*
 * Vesktop, a desktop app aiming to give you a snappier Discord Experience
 * Copyright (c) 2026 Vendicated and Vesktop contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { CommandLine, isQueryInstance, repairEquicord } from "./cli";
import { initializeDataDirectories } from "./constants";

if (!isQueryInstance) {
    initializeDataDirectories();
    if (CommandLine.values.repair) {
        void repairEquicord();
    } else {
        require("./startup");
    }
}
