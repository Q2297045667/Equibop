/*
 * Vesktop, a desktop app aiming to give you a snappier Discord Experience
 * Copyright (c) 2026 Vendicated and Vesktop contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import enApp from "./en-US/app";
import enRenderer from "./en-US/renderer";
import enSettings from "./en-US/settings";
import enViews from "./en-US/views";
import zhApp from "./zh-CN/app";
import zhRenderer from "./zh-CN/renderer";
import zhSettings from "./zh-CN/settings";
import zhViews from "./zh-CN/views";

const english = { ...enApp, ...enRenderer, ...enSettings, ...enViews };
export type MessageKey = keyof typeof english;

export const catalogs = {
    "en-US": english,
    "zh-CN": { ...zhApp, ...zhRenderer, ...zhSettings, ...zhViews }
} satisfies Record<string, Record<MessageKey, string>>;

export type Locale = keyof typeof catalogs;
