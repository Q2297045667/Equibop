import { expect, mock, test } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import english from "../static/locales/en-US.json";
import chinese from "../static/locales/zh-CN.json";

// Equicord supplies these modules at runtime after Discord initializes its stores.
test("follows Discord's LocaleStore when it becomes available and whenever it changes", async () => {
    let notify: () => void;
    const store = {
        locale: "zh-cn",
        addChangeListener(listener: () => void) {
            notify = listener;
        }
    };
    let connect: (localeStore: typeof store) => void;
    mock.module("@equicord/types/webpack", () => ({
        filters: { byStoreName: (name: string) => name },
        waitFor: (name: string, callback: typeof connect) => {
            expect(name).toBe("LocaleStore");
            connect = callback;
        }
    }));
    mock.module("@equicord/types/webpack/common", () => ({ React: {} }));
    mock.module("../src/renderer/logger", () => ({ VesktopLogger: { warn: () => {} } }));

    const report = mock(async (_locale: string) => {});
    Object.defineProperty(globalThis, "VesktopNative", {
        configurable: true,
        value: {
            app: {
                getTranslationData: () => ({ locale: "en-US", catalogs: { "en-US": english, "zh-CN": chinese } }),
                setDiscordLocale: report
            }
        }
    });
    try {
        const { t } = await import("../src/renderer/i18n");
        expect(t("app.settings")).toBe("Equibop Settings");
        connect!(store);
        expect(t("app.settings")).toBe("Equibop 设置");
        store.locale = "zh-SG";
        notify!();
        expect(t("app.settings")).toBe("Equibop 设置");
        store.locale = "fr-FR";
        notify!();
        expect(t("app.settings")).toBe("Equibop Settings");
        store.locale = "fr-CA";
        notify!();
        store.locale = "FR-ca";
        notify!();
        store.locale = "fr_CA";
        notify!();
        expect(report.mock.calls).toEqual([["zh-CN"], ["zh-SG"], ["fr-FR"], ["fr-CA"]]);
    } finally {
        Reflect.deleteProperty(globalThis, "VesktopNative");
    }
});

test("uses a newly installed catalog for the saved Discord language on startup", async () => {
    const directory = mkdtempSync(join(tmpdir(), "equibop-discord-locale-"));
    const catalogs = join(directory, "locales");
    const state: { discordLocale?: string } = {};
    const getPreferredSystemLanguages = mock(() => ["zh-CN"]);
    const entry = "../src/main/i18n.ts";

    mock.module("electron", () => ({ app: { isPackaged: false, getPreferredSystemLanguages } }));
    mock.module("../src/shared/paths", () => ({ STATIC_DIR: directory }));
    mock.module("../src/main/settings", () => ({ State: { store: state } }));

    try {
        mkdirSync(catalogs);
        writeFileSync(join(catalogs, "en-US.json"), JSON.stringify(english));
        writeFileSync(join(catalogs, "zh-CN.json"), JSON.stringify(chinese));

        const first = await import(`${entry}?locale-test=first`);
        expect(first.getLocale()).toBe("zh-CN");
        first.setDiscordLocale("FR-ca");
        expect(state.discordLocale).toBe("fr-CA");
        expect(first.getLocale()).toBe("en-US");
        first.setDiscordLocale("fr_CA");
        first.setDiscordLocale({ locale: "zh-CN" });
        expect(state.discordLocale).toBe("fr-CA");
        expect(first.getLocale()).toBe("en-US");

        const second = await import(`${entry}?locale-test=second`);
        expect(second.getLocale()).toBe("en-US");

        writeFileSync(join(catalogs, "fr-CA.json"), JSON.stringify({ "app.settings": "Paramètres d’Equibop" }));
        const third = await import(`${entry}?locale-test=third`);
        expect(third.getLocale()).toBe("fr-CA");
        expect(third.t("app.settings")).toBe("Paramètres d’Equibop");
        expect(getPreferredSystemLanguages).toHaveBeenCalledTimes(1);
    } finally {
        rmSync(directory, { recursive: true, force: true });
    }
});
