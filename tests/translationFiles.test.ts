import { expect, spyOn, test } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { loadTranslationFiles } from "../src/main/utils/loadTranslationFiles";

function withTranslationFiles(files: Record<string, string>, check: (directory: string) => void) {
    const directory = mkdtempSync(join(tmpdir(), "equibop-translations-"));
    try {
        for (const [file, contents] of Object.entries(files)) {
            writeFileSync(join(directory, file), contents);
        }
        check(directory);
    } finally {
        rmSync(directory, { recursive: true, force: true });
    }
}

test("discovers a new locale and keeps partial catalogs sparse", () => {
    withTranslationFiles(
        {
            "en-US.json": '{"app.settings":"Equibop Settings","app.quit":"Quit","app.empty":""}',
            "it-IT.json": '{"app.settings":"Impostazioni di Equibop","app.empty":""}',
            "README.md": "Translations"
        },
        directory => {
            const catalogs = loadTranslationFiles(directory);
            expect(Object.keys(catalogs)).toEqual(["en-US", "it-IT"]);
            expect({ ...catalogs["it-IT"] }).toEqual({
                "app.settings": "Impostazioni di Equibop",
                "app.empty": ""
            });
            expect(Object.hasOwn(catalogs["it-IT"], "app.quit")).toBe(false);
            expect(catalogs["en-US"]["app.quit"]).toBe("Quit");
        }
    );
});

test("warns about bad packs and entries and retains valid translations and own properties", () => {
    const warn = spyOn(console, "warn").mockImplementation(() => {});
    try {
        withTranslationFiles(
            {
                "en-US.json":
                    '{"name":"{first} {last}","open":"Open {path}","quit":"Quit","__proto__":"English prototype label","constructor":"English constructor label"}',
                "de-DE.json":
                    '{"name":"{last}, {first}","open":"Öffnen {file}","quit":1,"unknown":"Ignored","toString":"Ignored","__proto__":"Prototyp","constructor":"Konstruktor"}',
                "fr-FR.json": "{",
                "it-IT.json": "[]",
                "pt-br.json": '{"quit":"Sair"}'
            },
            directory => {
                const catalogs = loadTranslationFiles(directory);
                expect(Object.getPrototypeOf(catalogs)).toBeNull();
                expect(Object.keys(catalogs)).toEqual(["en-US", "de-DE"]);
                expect(Object.getPrototypeOf(catalogs["de-DE"])).toBeNull();
                expect(Object.keys(catalogs["de-DE"])).toEqual(["name", "__proto__", "constructor"]);
                expect(catalogs["de-DE"].name).toBe("{last}, {first}");
                expect(catalogs["de-DE"].__proto__).toBe("Prototyp");
                expect(catalogs["de-DE"].constructor).toBe("Konstruktor");
                expect(Object.hasOwn(catalogs["de-DE"], "toString")).toBe(false);
                expect(warn.mock.calls).toHaveLength(4);
                expect(warn).toHaveBeenCalledWith(expect.stringContaining("4 invalid or unknown entries"));
            }
        );
    } finally {
        warn.mockRestore();
    }
});

test("requires a valid English base catalog", () => {
    withTranslationFiles({ "it-IT.json": '{"quit":"Esci"}' }, directory => {
        expect(() => loadTranslationFiles(directory)).toThrow(/en-US\.json/);
    });

    for (const invalid of ["{", "[]", "null", "{}", '{"quit":false}']) {
        withTranslationFiles({ "en-US.json": invalid }, directory => {
            expect(() => loadTranslationFiles(directory)).toThrow(/en-US\.json/);
        });
    }
});
