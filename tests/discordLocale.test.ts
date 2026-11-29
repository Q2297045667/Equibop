import { expect, mock, test } from "bun:test";

// Equicord supplies these modules at runtime after Discord initializes its stores.
test("follows Discord's LocaleStore when it becomes available and whenever it changes", async () => {
    let notify: () => void;
    const store = {
        locale: "zh-CN",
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
        value: { app: { getLocale: () => "en-US", setDiscordLocale: report } }
    });
    try {
        const { t } = await import("../src/renderer/i18n");
        expect(t("app.settings")).toBe("Equibop Settings");
        connect!(store);
        expect(t("app.settings")).toBe("Equibop 设置");
        store.locale = "fr";
        notify!();
        expect(t("app.settings")).toBe("Equibop Settings");
        notify!();
        expect(report.mock.calls).toEqual([["zh-CN"], ["en-US"]]);
    } finally {
        Reflect.deleteProperty(globalThis, "VesktopNative");
    }
});
