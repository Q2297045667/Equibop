/*
 * Vesktop, a desktop app aiming to give you a snappier Discord Experience
 * Copyright (c) 2023 Vendicated and Vencord contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { dirname, join } from "path";
import { Readable } from "stream";
import { pipeline } from "stream/promises";
import { setTimeout } from "timers/promises";

import { createWriteStream, promises as fs } from "original-fs";

async function fetchWithRetry(url: string) {
    try {
        return await fetch(url);
    } catch (firstError) {
        console.error("Failed to fetch", url + ".", "Gonna retry with backoff.");
        for (let tries = 0, delay = 500; tries < 20; tries++, delay = Math.min(2 * delay, 60_000)) {
            await setTimeout(delay);
            try {
                return await fetch(url);
            } catch {}
        }
        throw new Error(`Failed to fetch ${url}\n${firstError}`);
    }
}

export async function downloadFile(url: string, file: string) {
    const response = await fetchWithRetry(url);
    if (!response.ok) {
        const reason = await response.text().catch(() => "");
        throw new Error(
            `Got non-OK response for ${url}: ${response.status} ${response.statusText}${reason ? "\n" + reason : ""}`
        );
    }
    if (!response.body) throw new Error(`Empty response body for ${url}`);

    const directory = dirname(file);
    await fs.mkdir(directory, { recursive: true });
    const staging = await fs.mkdtemp(join(directory, ".equibop-download-"));
    try {
        const tempFile = join(staging, "download");
        // @ts-expect-error Node's stream/web and DOM ReadableStream types differ.
        await pipeline(Readable.fromWeb(response.body), createWriteStream(tempFile));
        await fs.rename(tempFile, file);
    } finally {
        await fs.rm(staging, { recursive: true, force: true });
    }
}
