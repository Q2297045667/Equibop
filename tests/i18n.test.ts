import { expect, test } from "bun:test";
import { fileURLToPath } from "node:url";

import { loadTranslationFiles } from "../src/main/utils/loadTranslationFiles";
import { createI18n } from "../src/shared/i18n";
import english from "../static/locales/en-US.json";
import chinese from "../static/locales/zh-CN.json";

const catalogs = { "en-US": english, "zh-CN": chinese };
const { hasMessage, resolveLocale, translate } = createI18n(catalogs, () => ["en-US"]);

test("matches languages in preference order, respecting the Chinese writing system", () => {
    expect(resolveLocale(["zh_CN.UTF-8"])).toBe("zh-CN");
    expect(resolveLocale(["zh-SG"])).toBe("zh-CN");
    expect(resolveLocale(["zh-Hans-TW"])).toBe("zh-CN");
    expect(resolveLocale(["zh-Hant-CN"])).toBe("en-US");
    expect(resolveLocale(["en-GB", "zh-CN"])).toBe("en-US");
    expect(resolveLocale(["C", "fr-FR", "zh-CN"])).toBe("zh-CN");
    expect(resolveLocale([])).toBe("en-US");
});

test("selects the requested region when a language has several installed packs", () => {
    const { resolveLocale } = createI18n({ ...catalogs, "pt-BR": {}, "pt-PT": {} }, () => []);
    expect(resolveLocale(["pt-Latn-PT"])).toBe("pt-PT");
    expect(resolveLocale(["pt-Latn-BR"])).toBe("pt-BR");
    expect(resolveLocale(["pt"])).toBe("pt-BR");
});

test("the bundled Simplified Chinese catalog translates every English key and placeholder", () => {
    const placeholders = (text: string) => [...new Set(text.match(/\{\w+\}/g))].sort();
    const bundled = loadTranslationFiles(fileURLToPath(new URL("../static/locales/", import.meta.url)));
    expect(bundled["en-US"]).toEqual(english);
    expect(bundled["zh-CN"]).toEqual(chinese);
    expect(Object.keys(chinese).sort()).toEqual(Object.keys(english).sort());
    for (const [key, message] of Object.entries(chinese)) {
        if (!hasMessage(key)) throw new Error(key);
        expect(placeholders(message), key).toEqual(placeholders(english[key]));
    }
});

test("interpolates user-supplied text literally", () => {
    const description = "$& {description}";
    expect(translate("zh-CN", "app.discordLoadFailed", { description })).toBe("无法加载 Discord：$& {description}");
    expect(translate("en-US", "app.discordLoadFailed", { description })).toBe(
        "Failed to load Discord: $& {description}"
    );
});

test("live changes notify open views once per language and unsubscribe on close", () => {
    const i18n = createI18n(catalogs, () => ["en-US"]);
    const rendered: string[] = [];
    const unsubscribe = i18n.onLocaleChange(() => rendered.push(i18n.t("app.settings")));

    i18n.setLocale(resolveLocale(["zh-CN"]));
    i18n.setLocale(resolveLocale(["zh-SG"]));
    i18n.setLocale(resolveLocale(["ja"]));
    unsubscribe();
    i18n.setLocale("zh-CN");

    expect(rendered).toEqual(["Equibop 设置", "Equibop Settings"]);
    expect(i18n.getLocale()).toBe("zh-CN");
});

test("a newly discovered partial language uses English for missing messages", () => {
    const i18n = createI18n({ ...catalogs, fr: { "app.settings": "Paramètres" } }, () => ["fr-FR"]);
    expect(i18n.getLocale()).toBe("fr");
    expect(i18n.t("app.settings")).toBe("Paramètres");
    expect(i18n.t("app.quit")).toBe(english["app.quit"]);
    expect(i18n.translate("unknown", "app.quit")).toBe(english["app.quit"]);
});
