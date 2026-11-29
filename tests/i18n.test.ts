import { expect, test } from "bun:test";

import { createI18n, hasMessage, resolveLocale, translate } from "../src/shared/i18n";
import { catalogs } from "../src/shared/locales";

test("matches languages in preference order, respecting the Chinese writing system", () => {
    expect(resolveLocale(["zh_CN.UTF-8"])).toBe("zh-CN");
    expect(resolveLocale(["zh-SG"])).toBe("zh-CN");
    expect(resolveLocale(["zh-Hans-TW"])).toBe("zh-CN");
    expect(resolveLocale(["zh-Hant-CN"])).toBe("en-US");
    expect(resolveLocale(["en-GB", "zh-CN"])).toBe("en-US");
    expect(resolveLocale(["C", "fr-FR", "zh-CN"])).toBe("zh-CN");
    expect(resolveLocale([])).toBe("en-US");
});

test("every translation provides the same keys and named placeholders as English", () => {
    const english = catalogs["en-US"];
    const placeholders = (text: string) => [...new Set(text.match(/\{\w+\}/g))].sort();
    for (const messages of Object.values(catalogs)) {
        expect(Object.keys(messages).sort()).toEqual(Object.keys(english).sort());
        for (const [key, message] of Object.entries(messages)) {
            if (!hasMessage(key)) throw new Error(key);
            expect(placeholders(message), key).toEqual(placeholders(english[key]));
        }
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
    const i18n = createI18n(() => "en-US");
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
