import { afterEach, beforeEach, expect, mock, spyOn, test } from "bun:test";
import * as fs from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

// Electron's original-fs operates on the ASAR as an ordinary file.
mock.module("original-fs", () => fs);
const { downloadFile } = await import("../src/main/utils/http");

const url = "https://example.invalid/equibop.asar";
let directory: string;
let file: string;

beforeEach(() => {
    directory = fs.mkdtempSync(join(tmpdir(), "equibop-download-"));
    file = join(directory, "equibop.asar");
    fs.writeFileSync(file, "installed");
});

afterEach(() => {
    mock.restore();
    fs.rmSync(directory, { recursive: true, force: true });
});

test("a complete download replaces the old file after retrying a network error", async () => {
    spyOn(console, "error").mockImplementation(() => {});
    const fetch = spyOn(globalThis, "fetch")
        .mockRejectedValueOnce(new Error("offline"))
        .mockResolvedValueOnce(new Response("replacement"));

    await downloadFile(url, file);
    expect(fs.readFileSync(file, "utf8")).toBe("replacement");
    expect(fetch).toHaveBeenCalledTimes(2);
});

test("interrupted downloads leave the installed file intact and remove staging files", async () => {
    const body = new ReadableStream({
        start(controller) {
            controller.enqueue(new TextEncoder().encode("partial"));
        },
        pull(controller) {
            controller.error(new Error("interrupted"));
        }
    });
    spyOn(globalThis, "fetch").mockResolvedValue(new Response(body));
    await expect(downloadFile(url, file)).rejects.toThrow("interrupted");
    expect(fs.readFileSync(file, "utf8")).toBe("installed");
    expect(fs.readdirSync(directory)).toEqual(["equibop.asar"]);
});

test("an HTTP error preserves the response details and skips network retries", async () => {
    const fetch = spyOn(globalThis, "fetch").mockResolvedValue(new Response("not available", { status: 404 }));
    await expect(downloadFile(url, file)).rejects.toThrow(/404[\s\S]*not available/);
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(fs.readFileSync(file, "utf8")).toBe("installed");
});
