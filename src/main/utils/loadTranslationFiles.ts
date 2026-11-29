/*
 * Vesktop, a desktop app aiming to give you a snappier Discord Experience
 * Copyright (c) 2026 Vendicated and Vesktop contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

type Catalog = Record<string, string>;

const ENGLISH_FILE = "en-US.json";

function readMessages(directory: string, file: string): [string, unknown][] {
    let parsed: unknown;
    try {
        parsed = JSON.parse(readFileSync(join(directory, file), "utf8"));
    } catch (cause) {
        throw new Error(`Could not read translation catalog ${file}`, { cause });
    }

    if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) {
        throw new Error(`Expected a JSON object in translation catalog ${file}`);
    }

    return Object.entries(parsed);
}

function isCanonicalLocale(tag: string): boolean {
    try {
        return new Intl.Locale(tag).baseName === tag;
    } catch {
        return false;
    }
}

function placeholderSignature(message: string): string {
    const placeholders = message.match(/\{\w+\}/g);
    return placeholders ? [...new Set(placeholders)].sort().join(",") : "";
}

export function loadTranslationFiles(directory: string): Record<string, Catalog> {
    const files = readdirSync(directory, { withFileTypes: true })
        .filter(file => file.isFile() && file.name.endsWith(".json"))
        .map(file => file.name)
        .sort();

    if (!files.includes(ENGLISH_FILE)) {
        throw new Error(`Missing required translation catalog ${ENGLISH_FILE}`);
    }

    const english: Catalog = Object.create(null);
    const expectedPlaceholders = new Map<string, string>();
    const englishMessages = readMessages(directory, ENGLISH_FILE);
    if (!englishMessages.length) throw new Error(`Translation catalog ${ENGLISH_FILE} is empty`);

    for (const [key, value] of englishMessages) {
        if (typeof value !== "string") {
            throw new Error(`Expected a string for ${JSON.stringify(key)} in translation catalog ${ENGLISH_FILE}`);
        }
        english[key] = value;
        expectedPlaceholders.set(key, placeholderSignature(value));
    }

    const catalogs: Record<string, Catalog> = Object.create(null);
    catalogs["en-US"] = english;

    for (const file of files) {
        if (file === ENGLISH_FILE) continue;

        const locale = file.slice(0, -".json".length);
        if (!isCanonicalLocale(locale)) {
            console.warn(`Ignoring translation catalog ${file} because its filename is not a canonical locale`);
            continue;
        }

        let entries: [string, unknown][];
        try {
            entries = readMessages(directory, file);
        } catch (error) {
            console.warn(error instanceof Error ? error.message : String(error));
            continue;
        }

        const messages: Catalog = Object.create(null);
        let ignored = 0;
        for (const [key, value] of entries) {
            if (typeof value !== "string" || placeholderSignature(value) !== expectedPlaceholders.get(key)) {
                ignored++;
                continue;
            }
            messages[key] = value;
        }
        if (ignored) console.warn(`Ignored ${ignored} invalid or unknown entries in translation catalog ${file}`);
        catalogs[locale] = messages;
    }

    return catalogs;
}
