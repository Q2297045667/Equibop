/*
 * Vesktop, a desktop app aiming to give you a snappier Discord Experience
 * Copyright (c) 2026 Vendicated and Vesktop contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { React } from "@equicord/types/webpack/common";
import type { ReactNode } from "react";
import { t, useLocale } from "renderer/i18n";
import type { MessageKey } from "shared/i18n";

interface TranslatedTextProps {
    message: MessageKey;
    slots: Readonly<Record<string, ReactNode>>;
}

export function TranslatedText({ message, slots }: TranslatedTextProps) {
    useLocale();
    const occurrences = new Map<string, number>();
    // The capture group places each slot name between its surrounding text.
    const parts = t(message).split(/\{(\w+)\}/g);

    return parts.map((part, index) => {
        if (index % 2 === 0) return part;
        if (!Object.hasOwn(slots, part)) return `{${part}}`;

        const occurrence = occurrences.get(part) ?? 0;
        occurrences.set(part, occurrence + 1);
        return <React.Fragment key={`${part}-${occurrence}`}>{slots[part]}</React.Fragment>;
    });
}
