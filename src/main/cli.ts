/*
 * Vesktop, a desktop app aiming to give you a snappier Discord Experience
 * Copyright (c) 2025 Vendicated and Vesktop contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { closeSync, constants as fsConstants, openSync, readFileSync, unlinkSync, writeSync } from "fs";
import { tmpdir } from "os";
import { basename, join, resolve, sep } from "path";
import { parseArgs, ParseArgsOptionDescriptor } from "util";

import { app } from "electron";
import type { MessageKey, MessageParams } from "shared/i18n";
import { IpcCommands, IpcEvents } from "shared/IpcEvents";
import { parseShortcutCommand, SHORTCUT_ACTIONS } from "shared/utils/keybind";

export let isQueryInstance = false;

// CLI parsing also supplies the user agent in constants.ts. Load the translator only after parsing.
function t(key: MessageKey, params?: MessageParams) {
    const i18n = require("./i18n") as typeof import("./i18n");
    return i18n.t(key, params);
}

type Option = ParseArgsOptionDescriptor & {
    description: MessageKey;
    hidden?: boolean;
    options?: string[];
    argumentName?: string;
};

const options = {
    "start-minimized": {
        default: false,
        type: "boolean",
        short: "m",
        description: "cli.option.start-minimized"
    },
    "windows-spoof": {
        default: false,
        type: "boolean",
        description: "cli.option.windows-spoof"
    },
    version: {
        type: "boolean",
        short: "v",
        description: "cli.option.version"
    },
    help: {
        type: "boolean",
        short: "h",
        description: "cli.option.help"
    },
    "user-agent": {
        type: "string",
        argumentName: "ua",
        description: "cli.option.user-agent"
    },
    "user-agent-os": {
        type: "string",
        description: "cli.option.user-agent-os",
        options: ["windows", "linux", "darwin"]
    },
    "toggle-mic": {
        type: "boolean",
        hidden: process.platform !== "linux",
        description: "cli.option.toggle-mic"
    },
    "toggle-deafen": {
        type: "boolean",
        hidden: process.platform !== "linux",
        description: "cli.option.toggle-deafen"
    },
    "toggle-vad": {
        type: "boolean",
        hidden: process.platform !== "linux",
        description: "cli.option.toggle-vad"
    },
    "is-in-call": {
        type: "boolean",
        description: "cli.option.is-in-call"
    },
    "get-voice-channel-name": {
        type: "boolean",
        description: "cli.option.get-voice-channel-name"
    },
    "get-call-duration": {
        type: "boolean",
        description: "cli.option.get-call-duration"
    },
    "run-shortcut": {
        type: "string",
        description: "cli.option.run-shortcut",
        argumentName: "action[:down|:up]"
    },
    repair: {
        type: "boolean",
        short: "r",
        description: "cli.option.repair"
    }
} satisfies Record<string, Option>;

// only for help display
const extraOptions = {
    "enable-features": {
        type: "string",
        description: "cli.option.enable-features",
        argumentName: "feature1,feature2,…"
    },
    "disable-features": {
        type: "string",
        description: "cli.option.disable-features",
        argumentName: "feature1,feature2,…"
    },
    "ozone-platform": {
        hidden: process.platform !== "linux",
        type: "string",
        description: "cli.option.ozone-platform",
        options: ["x11", "wayland"]
    }
} satisfies Record<string, Option>;

const args = basename(process.argv[0]).toLowerCase().startsWith("electron")
    ? process.argv.slice(2)
    : process.argv.slice(1);

export const CommandLine = parseArgs({
    args,
    options,
    strict: false as true, // we manually check later, so cast to true to get better types
    allowPositionals: true
});

export async function repairEquicord() {
    try {
        const { State } = await import("./settings");
        if (State.store.equicordDir) {
            console.error(t("cli.repairCustomDirectory"));
            process.exit(1);
        }

        console.log(t("app.repairing"));
        const { downloadVencordAsar } = await import("./utils/vencordLoader");
        await downloadVencordAsar();
    } catch (error) {
        console.error(t("app.repairFailed"), error);
        process.exit(1);
    }
    console.log(t("cli.repairComplete"));
    process.exit(0);
}

function checkCommandLineForHelpOrVersion() {
    const { help, version } = CommandLine.values;

    if (version) {
        console.log(`Equibop v${app.getVersion()}`);
        app.exit(0);
    }

    if (help) {
        const base = [
            t("views.about.version", { version: app.getVersion() }),
            "",
            t("cli.usage", { executable: basename(process.execPath) }),
            "",
            t("cli.electronOptions"),
            "  " +
                t("cli.seeLink", {
                    url: "https://www.electronjs.org/docs/latest/api/command-line-switches#electron-cli-flags"
                }),
            "",
            t("cli.chromiumOptions"),
            "  " + t("cli.chromiumReference", { url: "https://peter.sh/experiments/chromium-command-line-switches" }),
            "",
            t("cli.equibopOptions")
        ].join("\n");

        const optionLines = Object.entries<Option>(options)
            .sort(([a], [b]) => a.localeCompare(b))
            .concat(Object.entries(extraOptions))
            .filter(([, opt]) => !opt.hidden)
            .map(([name, opt]) => {
                const flags = [
                    opt.short && `-${opt.short}`,
                    `--${name}`,
                    opt.type !== "boolean" && `<${opt.options?.join(" | ") ?? opt.argumentName ?? opt.type}>`
                ]
                    .filter(Boolean)
                    .join(" ");

                return [
                    flags,
                    opt.description === "cli.option.run-shortcut"
                        ? t(opt.description, { actions: SHORTCUT_ACTIONS.join(", ") })
                        : t(opt.description)
                ];
            });

        const padding = optionLines.reduce((max, [flags]) => Math.max(max, flags.length), 0) + 4;

        const optionsHelp = optionLines
            .map(([flags, description]) => `  ${flags.padEnd(padding, " ")}${description}`)
            .join("\n");

        console.log(base + "\n" + optionsHelp);
        app.exit(0);
    }

    for (const [name, def] of Object.entries(options)) {
        const value = CommandLine.values[name];
        if (value == null) continue;

        if (typeof value !== def.type) {
            console.error(t(def.type === "boolean" ? "cli.unexpectedArgument" : "cli.missingArgument", { name }));
            app.exit(1);
        }

        if ("options" in def && !def.options?.includes(value as string)) {
            console.error(t("cli.invalidValue", { name, value: String(value), choices: def.options.join(", ") }));
            app.exit(1);
        }
    }

    const runShortcut = CommandLine.values["run-shortcut"];
    if (runShortcut && !parseShortcutCommand(runShortcut)) {
        console.error(
            t("cli.invalidValue", { name: "run-shortcut", value: runShortcut, choices: SHORTCUT_ACTIONS.join(", ") })
        );
        console.error(t("cli.shortcutSuffix"));
        app.exit(1);
    }
}

function forwardToRunningInstance(data: Record<string, unknown>, notRunningMessage: MessageKey) {
    if (!app.requestSingleInstanceLock({ IS_DEV, ...data })) {
        app.exit(0);
        return true;
    }

    console.error(t(notRunningMessage));
    app.exit(1);
    return true;
}

function checkCommandLineForShortcutCommand() {
    const runShortcut = CommandLine.values["run-shortcut"];

    if (!runShortcut) return false;
    return forwardToRunningInstance({ runShortcut }, "cli.shortcutNotRunning");
}

function checkCommandLineForToggleCommands() {
    const { "toggle-mic": toggleMic, "toggle-deafen": toggleDeafen, "toggle-vad": toggleVad } = CommandLine.values;

    if (!toggleMic && !toggleDeafen && !toggleVad) return false;
    return forwardToRunningInstance({}, "cli.toggleNotRunning");
}

function checkCommandLineForQueryCommands() {
    const {
        "is-in-call": isInCall,
        "get-voice-channel-name": getVoiceChannelName,
        "get-call-duration": getCallDuration
    } = CommandLine.values;

    if (!isInCall && !getVoiceChannelName && !getCallDuration) return false;

    const query = isInCall
        ? IpcCommands.QUERY_IS_IN_CALL
        : getVoiceChannelName
          ? IpcCommands.QUERY_VOICE_CHANNEL_NAME
          : IpcCommands.QUERY_CALL_DURATION;
    const responseFile = join(tmpdir(), `equibop-query-${Date.now()}-${process.pid}.tmp`);

    if (!app.requestSingleInstanceLock({ IS_DEV, query, responseFile })) {
        isQueryInstance = true;
        // The first instance will make a response file for us to use.
        // Poll for it.
        const startTime = Date.now();
        const timeout = 5000;
        const interval = setInterval(() => {
            try {
                const result = readFileSync(responseFile, "utf-8");
                clearInterval(interval);
                try {
                    unlinkSync(responseFile);
                } catch {}
                console.log(result);
                app.exit(0);
            } catch {
                if (Date.now() - startTime > timeout) {
                    clearInterval(interval);
                    try {
                        unlinkSync(responseFile);
                    } catch {}
                    console.error(t("cli.queryTimeout"));
                    app.exit(1);
                }
            }
        }, 50);
        return true;
    }

    console.error(t("cli.queryNotRunning"));
    app.exit(1);
}

function setupSecondInstanceHandler() {
    function writeResponseFile(path: string, contents: string) {
        const flags = fsConstants.O_WRONLY | fsConstants.O_CREAT | fsConstants.O_EXCL | fsConstants.O_NOFOLLOW;
        let fd: number | null = null;
        try {
            fd = openSync(path, flags, 0o600);
            writeSync(fd, contents);
        } catch (err) {
            console.error("Failed to write query response file:", err);
        } finally {
            if (fd != null) closeSync(fd);
        }
    }

    app.on("second-instance", (_event, commandLine, _cwd, data: any) => {
        if (data?.runShortcut) {
            const command = parseShortcutCommand(data.runShortcut);
            if (command) import("./keybinds").then(({ runShortcutCommand }) => runShortcutCommand(command));
            return;
        }

        if (data?.query && data?.responseFile) {
            const allowedQueries: string[] = [
                IpcCommands.QUERY_IS_IN_CALL,
                IpcCommands.QUERY_VOICE_CHANNEL_NAME,
                IpcCommands.QUERY_CALL_DURATION
            ];

            if (!allowedQueries.includes(data.query)) return;

            const tempDir = tmpdir();
            const resolvedPath = resolve(data.responseFile);
            if (!resolvedPath.startsWith(tempDir + sep)) return;

            import("./ipcCommands")
                .then(({ sendRendererCommand }) => sendRendererCommand<string>(data.query))
                .then(result => {
                    writeResponseFile(resolvedPath, String(result));
                })
                .catch(err => {
                    writeResponseFile(resolvedPath, `Error: ${err}`);
                });
            return;
        }

        if (data?.IS_DEV) {
            app.quit();
            return;
        }

        const isToggleCommand = commandLine.some(
            arg => arg === "--toggle-mic" || arg === "--toggle-deafen" || arg === "--toggle-vad"
        );
        if (isToggleCommand) {
            const commands: IpcEvents[] = [];
            if (commandLine.includes("--toggle-mic")) commands.push(IpcEvents.TOGGLE_SELF_MUTE);
            if (commandLine.includes("--toggle-deafen")) commands.push(IpcEvents.TOGGLE_SELF_DEAF);
            if (commandLine.includes("--toggle-vad")) commands.push(IpcEvents.TOGGLE_VAD);

            import("./mainWindow").then(({ mainWin }) => {
                if (mainWin) {
                    for (const command of commands) {
                        mainWin.webContents.send(command);
                    }
                }
            });
        } else {
            Promise.all([import("./mainWindow"), import("./utils/showWindow")]).then(
                ([{ mainWin, openDeepLink }, { showWindow }]) => {
                    if (!mainWin) return;

                    const deepLink = commandLine.find(arg => arg.startsWith("discord://"));
                    if (deepLink) openDeepLink(deepLink);

                    showWindow(mainWin);
                }
            );
        }
    });
}

function checkForSecondInstance() {
    if (checkCommandLineForShortcutCommand()) return;
    if (checkCommandLineForToggleCommands()) return;
    if (checkCommandLineForQueryCommands()) return;

    if (!app.requestSingleInstanceLock({ IS_DEV })) {
        if (!IS_DEV) {
            console.log(t("cli.alreadyRunning"));
            app.exit(0);
        }

        console.log(t("cli.replacingInstance"));
    }

    setupSecondInstanceHandler();
}

checkCommandLineForHelpOrVersion();
checkForSecondInstance();
