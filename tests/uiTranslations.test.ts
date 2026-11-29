import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import ts from "typescript";

import english from "../static/locales/en-US.json";
import chinese from "../static/locales/zh-CN.json";

test("static window markup and scripts reference bundled translations", () => {
    const directory = join(import.meta.dir, "../static/views");
    for (const file of new Bun.Glob("**/*.{html,js}").scanSync(directory)) {
        const source = readFileSync(join(directory, file), "utf8");
        // HTML and standalone scripts are outside the TypeScript MessageKey checks.
        for (const match of source.matchAll(/data-i18n(?:-[\w-]+)?=["']([^"']+)["']|["'](views\.[\w.]+)["']/g)) {
            const key = match[1] ?? match[2];
            expect(Object.hasOwn(english, key) && Object.hasOwn(chinese, key), `${file}: ${key}`).toBe(true);
        }
    }
});

test("renderer JSX routes labels, placeholders and accessible names through translations", () => {
    const directory = join(import.meta.dir, "../src/renderer");
    const literalNames = new Set(["Equibop", "Equicord", "Discord", "venmic", ":down", ":up"]);
    const labelAttributes = new Set(["alt", "aria-label", "description", "label", "placeholder", "title"]);
    const untranslated: string[] = [];
    for (const file of new Bun.Glob("**/*.tsx").scanSync(directory)) {
        const source = ts.createSourceFile(
            file,
            readFileSync(join(directory, file), "utf8"),
            ts.ScriptTarget.Latest,
            true
        );
        function visit(node: ts.Node) {
            let label: string | undefined;
            if (ts.isJsxText(node)) label = node.text.trim();
            if (
                ts.isJsxAttribute(node) &&
                labelAttributes.has(node.name.getText(source)) &&
                node.initializer &&
                ts.isStringLiteral(node.initializer)
            ) {
                label = node.initializer.text;
            }
            if (label && /\p{Letter}/u.test(label) && !literalNames.has(label) && !Object.hasOwn(english, label)) {
                const { line } = source.getLineAndCharacterOfPosition(node.getStart(source));
                untranslated.push(`${file}:${line + 1} ${label}`);
            }
            ts.forEachChild(node, visit);
        }
        visit(source);
    }
    expect(untranslated).toEqual([]);
});
