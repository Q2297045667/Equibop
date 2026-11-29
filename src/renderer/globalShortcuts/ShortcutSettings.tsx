/*
 * Vesktop, a desktop app aiming to give you a snappier Discord Experience
 * Copyright (c) 2026 Vendicated and Vesktop contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import "./ShortcutSettings.css";
import {
    Button,
    Card,
    CodeBlock,
    DeleteIcon,
    Divider,
    FormSwitch,
    Heading,
    InlineCode,
    Paragraph,
    Switch,
    Text
} from "@equicord/types/components";
import { classNameFactory, identity } from "@equicord/types/utils";
import { Modal, openModal, React, Select, useEffect, useState } from "@equicord/types/webpack/common";
import type { RenderModalProps, SelectOption } from "@vencord/discord-types";
import { TranslatedText } from "renderer/components/TranslatedText";
import { t, useLocale } from "renderer/i18n";
import { onIpcCommand } from "renderer/ipcCommands";
import { reactiveValue } from "renderer/reactiveState";
import { useSettings } from "renderer/settings";
import { isLinux } from "renderer/utils";
import { IpcCommands } from "shared/IpcEvents";
import { KeyBind, KeybindStatus, SHORTCUT_ACTIONS, shortcutActionKey } from "shared/utils/keybind";

import { formatPortalTrigger, keysToDisplay, loadKeyboardLayout, recordKeybind } from "./recordKeybind";

const cl = classNameFactory("vcd-shortcuts-");

const keybindStatus = reactiveValue<KeybindStatus | null>(null);
onIpcCommand(IpcCommands.KEYBINDS_STATUS, (status: KeybindStatus) => (keybindStatus.value = status));

function translateStatusError(error: KeybindStatus["error"]) {
    return typeof error === "string" || !error ? error : t(error.key, error.params);
}

function ErrorCard({ children, onRetry }: { children: React.ReactNode; onRetry?(): void }) {
    return (
        <Card variant="danger" className={cl("card")}>
            <Text size="md">{children}</Text>
            {onRetry && (
                <Button size="small" variant="secondary" onClick={onRetry}>
                    {t("settings.shortcuts.retry")}
                </Button>
            )}
        </Card>
    );
}

function KeybindRecorder({
    keybind: { keys, labels },
    onChange
}: {
    keybind: KeyBind;
    onChange(recorded: Pick<KeyBind, "keys" | "labels">): void;
}) {
    const [controller, setController] = useState<AbortController | null>(null);

    // Stop listening for input if the modal is closed while recording
    useEffect(() => () => controller?.abort(), [controller]);

    async function toggleRecording() {
        if (controller) return controller.abort();

        const newController = new AbortController();
        setController(newController);
        try {
            onChange(await recordKeybind(newController.signal));
        } catch {
            // aborted
        } finally {
            setController(null);
        }
    }

    const display = keys.length ? keysToDisplay(keys, labels) : t("settings.shortcuts.noKeybind");

    return (
        <div className={cl("recorder")}>
            <Text size="md" weight={keys.length ? "semibold" : "normal"} className={cl("recorder-keys")}>
                {controller ? t("settings.shortcuts.pressKeys") : display}
            </Text>
            <Button size="small" variant="secondary" onClick={toggleRecording}>
                {controller ? t("settings.shortcuts.cancel") : t("settings.shortcuts.record")}
            </Button>
        </div>
    );
}

function KeybindRow({
    keybind,
    actionOptions,
    onChange,
    onDelete
}: {
    keybind: KeyBind;
    actionOptions: readonly SelectOption[];
    onChange(keybind: KeyBind): void;
    onDelete(): void;
}) {
    const switchLabel = React.useId();

    return (
        <div className={cl("row")}>
            <Select
                placeholder={t("settings.shortcuts.selectAction")}
                options={actionOptions}
                isSelected={v => v === keybind.action}
                select={action => onChange({ ...keybind, action })}
                serialize={identity}
            />
            <KeybindRecorder keybind={keybind} onChange={recorded => onChange({ ...keybind, ...recorded })} />
            <Button size="iconOnly" variant="secondary" aria-label={t("settings.shortcuts.delete")} onClick={onDelete}>
                <DeleteIcon />
            </Button>
            <span id={switchLabel} hidden>
                {t("settings.shortcuts.enable")}
            </span>
            <Switch
                aria-labelledby={switchLabel}
                checked={keybind.enabled}
                onChange={enabled => onChange({ ...keybind, enabled })}
            />
        </div>
    );
}

function HookKeybinds({ status }: { status: KeybindStatus }) {
    const settings = useSettings();
    const keybinds = settings.keyBinds ?? [];
    const error = translateStatusError(status.error);
    const actionOptions = [
        { label: t("settings.shortcuts.unassigned"), value: "unassigned" },
        ...SHORTCUT_ACTIONS.map(value => ({ label: t(shortcutActionKey(value)), value }))
    ];

    const setKeybinds = (newKeybinds: KeyBind[]) => (settings.keyBinds = newKeybinds);

    return (
        <>
            {status.needsPermission && (
                <Card variant="warning" className={cl("card")}>
                    <Text size="md">{t("settings.shortcuts.permissionDescription")}</Text>
                    <Button size="small" onClick={() => VesktopNative.keybinds.requestPermission()}>
                        {t("settings.shortcuts.grantPermission")}
                    </Button>
                </Card>
            )}
            {error && <ErrorCard onRetry={() => VesktopNative.keybinds.retry()}>{error}</ErrorCard>}

            {keybinds.map((keybind, i) => (
                <KeybindRow
                    key={keybind.id}
                    keybind={keybind}
                    actionOptions={actionOptions}
                    onChange={newKeybind => setKeybinds(keybinds.with(i, newKeybind))}
                    onDelete={() => setKeybinds(keybinds.toSpliced(i, 1))}
                />
            ))}

            <Button
                onClick={() =>
                    setKeybinds([
                        ...keybinds,
                        { id: crypto.randomUUID(), action: "unassigned", keys: [], enabled: true }
                    ])
                }
            >
                {t("settings.shortcuts.add")}
            </Button>
        </>
    );
}

function PortalKeybinds({ status }: { status: KeybindStatus }) {
    const settings = useSettings();
    const { portalState, portalShortcuts = [], portalConfigurable } = status;
    const error = translateStatusError(status.error);

    return (
        <>
            <FormSwitch
                title={t("settings.shortcuts.portal.enable")}
                description={t("settings.shortcuts.portal.description")}
                value={!!settings.globalShortcutsPortal}
                onChange={v => (settings.globalShortcutsPortal = v)}
                hideBorder
            />

            {portalState === "connecting" && <Text size="md">{t("settings.shortcuts.portal.connecting")}</Text>}

            {portalState === "unavailable" && (
                <ErrorCard onRetry={() => VesktopNative.keybinds.retry()}>
                    {t("settings.shortcuts.portal.unavailable")}
                    {error && ` (${error})`}
                </ErrorCard>
            )}

            {portalState === "ready" && (
                <>
                    {error && <ErrorCard>{error}</ErrorCard>}

                    <Table columns={[t("settings.shortcuts.action"), t("settings.shortcuts.shortcut")]}>
                        {portalShortcuts.map(({ id, trigger }) => (
                            <tr key={id}>
                                <Cell>{t(shortcutActionKey(id))}</Cell>
                                <Cell>
                                    {trigger ? (
                                        <InlineCode>{formatPortalTrigger(trigger)}</InlineCode>
                                    ) : (
                                        <span className={cl("muted")}>
                                            {t("settings.shortcuts.portal.notAssigned")}
                                        </span>
                                    )}
                                </Cell>
                            </tr>
                        ))}
                    </Table>

                    {portalConfigurable ? (
                        <Button onClick={() => VesktopNative.keybinds.configurePortal()}>
                            {t("settings.shortcuts.portal.configure")}
                        </Button>
                    ) : (
                        <Paragraph size="md">{t("settings.shortcuts.portal.systemSettings")}</Paragraph>
                    )}
                </>
            )}
        </>
    );
}

function Table({ columns, children }: { columns: string[]; children: React.ReactNode }) {
    return (
        <table className={cl("table")}>
            <thead>
                <tr>
                    {columns.map(c => (
                        <th key={c}>
                            <Text size="xs" weight="semibold" className={cl("muted")}>
                                {c}
                            </Text>
                        </th>
                    ))}
                </tr>
            </thead>
            <tbody>{children}</tbody>
        </table>
    );
}

function Cell({ children }: { children: React.ReactNode }) {
    return (
        <td>
            <Text size="md">{children}</Text>
        </td>
    );
}

function ExternalTriggers() {
    const socketPath = VesktopNative.keybinds.getSocketPath();

    return (
        <section className={cl("external")}>
            <Heading tag="h3">{t("settings.shortcuts.external.title")}</Heading>
            <Paragraph size="md">
                <TranslatedText
                    message="settings.shortcuts.external.description"
                    slots={{ down: <InlineCode>:down</InlineCode>, up: <InlineCode>:up</InlineCode> }}
                />
            </Paragraph>

            <div className={cl("external-section")}>
                <Heading tag="h4">{t("settings.shortcuts.external.commandLine")}</Heading>
                <CodeBlock
                    lang="sh"
                    content={[
                        "equibop --run-shortcut toggleMute",
                        "equibop --run-shortcut pushToTalk:down",
                        "equibop --run-shortcut pushToTalk:up"
                    ].join("\n")}
                />
            </div>

            <div className={cl("external-section")}>
                <Heading tag="h4">{t("settings.shortcuts.external.socket")}</Heading>
                <Paragraph size="md">
                    <TranslatedText
                        message="settings.shortcuts.external.socketDescription"
                        slots={{ socketPath: <InlineCode>{socketPath}</InlineCode> }}
                    />
                </Paragraph>
                <CodeBlock lang="sh" content={`echo "run-shortcut toggleMute" | socat - UNIX-CONNECT:${socketPath}`} />
            </div>

            <div className={cl("external-section")}>
                <Heading tag="h4">{t("settings.shortcuts.external.actions")}</Heading>
                <Table columns={[t("settings.shortcuts.name"), t("settings.shortcuts.action")]}>
                    {SHORTCUT_ACTIONS.map(name => (
                        <tr key={name}>
                            <Cell>
                                <InlineCode>{name}</InlineCode>
                            </Cell>
                            <Cell>{t(shortcutActionKey(name))}</Cell>
                        </tr>
                    ))}
                </Table>
            </div>
        </section>
    );
}

function KeybindSettings() {
    const status = keybindStatus.use();

    useEffect(() => {
        VesktopNative.keybinds.getStatus().then(s => (keybindStatus.value = s));
    }, []);

    if (!status) return null;

    return (
        <div className={cl("container")}>
            {status.backend === "portal" ? <PortalKeybinds status={status} /> : <HookKeybinds status={status} />}
            {isLinux && (
                <>
                    <Divider />
                    <ExternalTriggers />
                </>
            )}
        </div>
    );
}

async function openKeybindsModal() {
    await loadKeyboardLayout().catch(e => console.error("Failed to get keyboard layout", e));

    openModal(props => <KeybindsModal modalProps={props} />);
}

function KeybindsModal({ modalProps }: { modalProps: RenderModalProps }) {
    const locale = useLocale();
    return (
        <Modal {...modalProps} size="xl" title={<span lang={locale}>{t("settings.shortcuts.title")}</span>}>
            <div lang={locale}>
                <KeybindSettings />
            </div>
        </Modal>
    );
}

export function KeybindsButton() {
    useLocale();
    return <Button onClick={openKeybindsModal}>{t("settings.shortcuts.configure")}</Button>;
}
