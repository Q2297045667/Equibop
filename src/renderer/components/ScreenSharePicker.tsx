/*
 * Vesktop, a desktop app aiming to give you a snappier Discord Experience
 * Copyright (c) 2023 Vendicated and Vencord contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import "./screenSharePicker.css";
import { classNameFactory } from "@equicord/types/api/Styles";
import {
    Button,
    Card,
    CogWheel,
    FormSwitch,
    Heading,
    Margins,
    Paragraph,
    RestartIcon,
    Span,
    TextButton
} from "@equicord/types/components";
import { Logger, useAwaiter, useForceUpdater } from "@equicord/types/utils";
import { onceReady } from "@equicord/types/webpack";
import {
    closeModal,
    FluxDispatcher,
    Modal,
    openModal,
    React,
    Select,
    UserStore,
    useState
} from "@equicord/types/webpack/common";
import { Node } from "@vencord/venmic";
import type { Dispatch, SetStateAction } from "react";
import { t, useLocale } from "renderer/i18n";
import { State, useSettings, useVesktopState } from "renderer/settings";
import { isLinux, isWindows } from "renderer/utils";

import { SimpleErrorBoundary } from "./SimpleErrorBoundary";
import { TranslatedText } from "./TranslatedText";

const StreamResolutions = ["480", "720", "1080", "1440", "2160", "0"] as const;
const StreamFps = ["15", "30", "60"] as const;

const cl = classNameFactory("vcd-screen-picker-");

export type StreamResolution = (typeof StreamResolutions)[number];
export type StreamFps = (typeof StreamFps)[number];

type SpecialSource = "None" | "Entire System";

const specialSourceLabelKeys = {
    None: "renderer.screenShare.audio.none",
    "Entire System": "renderer.screenShare.audio.entireSystem"
} as const;

type AudioSource = SpecialSource | Node;
type AudioSources = SpecialSource | Node[];

interface AudioItem {
    name: string;
    value: AudioSource;
}

interface StreamSettings {
    audio: boolean;
    contentHint?: string;
    includeSources?: AudioSources;
    excludeSources?: AudioSources;
}

export interface StreamPick extends StreamSettings {
    id: string;
}

interface Source {
    id: string;
    name: string;
    url: string;
}

export let currentSettings: StreamSettings | null = null;

let streamCloseCallback: ((data: any) => void) | null = null;
let streamUpdateCallback: ((data: any) => void) | null = null;

if (isLinux) {
    onceReady.then(() => {
        const ownsStream = (streamKey: string) => {
            return streamKey.split(":").at(-1) === UserStore.getCurrentUser().id;
        };

        streamCloseCallback = ({ streamKey }: { streamKey: string }) => {
            if (!ownsStream(streamKey)) {
                return;
            }

            VesktopNative.virtmic.stop();
        };
        FluxDispatcher.subscribe("STREAM_CLOSE", streamCloseCallback);

        streamUpdateCallback = ({ streamKey }: { streamKey: string }) => {
            if (!ownsStream(streamKey)) {
                return;
            }

            VesktopNative.virtmic.unmute();
        };
        FluxDispatcher.subscribe("STREAM_UPDATE", streamUpdateCallback);
    });
}

export function cleanupScreenShareSubscriptions() {
    if (streamCloseCallback) {
        FluxDispatcher.unsubscribe("STREAM_CLOSE", streamCloseCallback);
        streamCloseCallback = null;
    }
    if (streamUpdateCallback) {
        FluxDispatcher.unsubscribe("STREAM_UPDATE", streamUpdateCallback);
        streamUpdateCallback = null;
    }
}

export function openScreenSharePicker(screens: Source[], skipPicker: boolean) {
    return new Promise<StreamPick>((resolve, reject) => {
        let didSubmit = false;
        const cancel = () => {
            if (!didSubmit) reject("Aborted");
        };

        const key = openModal(
            props => (
                <ModalComponent
                    screens={screens}
                    modalProps={props}
                    submit={async v => {
                        didSubmit = true;

                        if (isLinux) {
                            try {
                                if (v.includeSources && v.includeSources !== "None") {
                                    if (v.includeSources === "Entire System") {
                                        await VesktopNative.virtmic.startSystem(
                                            !v.excludeSources || isSpecialSource(v.excludeSources)
                                                ? []
                                                : v.excludeSources
                                        );
                                    } else {
                                        await VesktopNative.virtmic.start(v.includeSources);
                                    }
                                } else {
                                    await VesktopNative.virtmic.stop();
                                }
                            } catch (e) {
                                // still start the stream, just without audio
                                new Logger("EquibopScreenShare").error("Failed to set up venmic", e);
                            }
                        }

                        resolve(v);
                    }}
                    close={() => {
                        props.onClose();
                        cancel();
                    }}
                    skipPicker={skipPicker}
                />
            ),
            {
                onCloseRequest() {
                    closeModal(key);
                    cancel();
                },
                onCloseCallback: cancel
            }
        );
    });
}

function captureSourceName({ id, name }: Source) {
    if (!id.startsWith("screen:")) return name;
    if (name === "Entire Screen") return t("renderer.screenShare.entireScreen");

    const number = /^Screen (\d+)$/.exec(name)?.[1];
    return number === undefined ? name : t("renderer.screenShare.numberedScreen", { number });
}

function ScreenPicker({ screens, chooseScreen }: { screens: Source[]; chooseScreen: (id: string) => void }) {
    const groupName = React.useId();

    return (
        <div className={cl("screen-grid")} role="radiogroup" aria-label={t("renderer.screenShare.title")}>
            {screens.map(source => (
                <label key={source.id} className={cl("screen-label")}>
                    <input
                        type="radio"
                        className={cl("screen-radio")}
                        name={groupName}
                        value={source.id}
                        onChange={() => chooseScreen(source.id)}
                    />

                    <img src={source.url} alt="" />
                    <Paragraph className={cl("screen-name")}>{captureSourceName(source)}</Paragraph>
                </label>
            ))}
        </div>
    );
}

function AudioSettingsModal({
    modalProps,
    close,
    setAudioSources
}: {
    modalProps: any;
    close: () => void;
    setAudioSources: (s: AudioSources) => void;
}) {
    const locale = useLocale();
    const Settings = useSettings();

    return (
        <Modal
            {...modalProps}
            size="md"
            title={<span lang={locale}>{t("renderer.screenShare.audio.settings")}</span>}
            onClose={close}
            actions={[{ text: t("renderer.screenShare.back"), variant: "secondary", onClick: close }]}
        >
            <div className={cl("venmic-settings")} lang={locale}>
                <FormSwitch
                    title={t("renderer.screenShare.audio.initialMute")}
                    description={t("renderer.screenShare.audio.initialMuteDescription")}
                    hideBorder
                    onChange={v => (Settings.audio = { ...Settings.audio, mute: v })}
                    value={Settings.audio?.mute ?? true}
                />
                <FormSwitch
                    title={t("renderer.screenShare.audio.microphoneWorkaround")}
                    description={t("renderer.screenShare.audio.microphoneWorkaroundDescription")}
                    hideBorder
                    onChange={v => (Settings.audio = { ...Settings.audio, workaround: v })}
                    value={Settings.audio?.workaround ?? false}
                />
                <FormSwitch
                    title={t("renderer.screenShare.audio.onlySpeakers")}
                    description={t("renderer.screenShare.audio.onlySpeakersDescription")}
                    hideBorder
                    onChange={v => (Settings.audio = { ...Settings.audio, onlySpeakers: v })}
                    value={Settings.audio?.onlySpeakers ?? true}
                />
                <FormSwitch
                    title={t("renderer.screenShare.audio.onlyDefaultSpeakers")}
                    description={
                        <TranslatedText
                            message="renderer.screenShare.audio.onlyDefaultSpeakersDescription"
                            slots={{
                                defaultSpeaker: <b>{t("renderer.screenShare.audio.onlyDefaultSpeakersEmphasis")}</b>
                            }}
                        />
                    }
                    hideBorder
                    onChange={v => (Settings.audio = { ...Settings.audio, onlyDefaultSpeakers: v })}
                    value={Settings.audio?.onlyDefaultSpeakers ?? true}
                />
                <FormSwitch
                    title={t("renderer.screenShare.audio.ignoreInputs")}
                    description={t("renderer.screenShare.audio.ignoreInputsDescription")}
                    hideBorder
                    onChange={v => (Settings.audio = { ...Settings.audio, ignoreInputMedia: v })}
                    value={Settings.audio?.ignoreInputMedia ?? true}
                />
                <FormSwitch
                    title={t("renderer.screenShare.audio.ignoreVirtual")}
                    description={t("renderer.screenShare.audio.ignoreVirtualDescription")}
                    hideBorder
                    onChange={v => (Settings.audio = { ...Settings.audio, ignoreVirtual: v })}
                    value={Settings.audio?.ignoreVirtual ?? false}
                />
                <FormSwitch
                    title={t("renderer.screenShare.audio.ignoreDevices")}
                    description={t("renderer.screenShare.audio.ignoreDevicesDescription")}
                    hideBorder
                    onChange={v =>
                        (Settings.audio = {
                            ...Settings.audio,
                            ignoreDevices: v,
                            deviceSelect: v ? false : Settings.audio?.deviceSelect
                        })
                    }
                    value={Settings.audio?.ignoreDevices ?? true}
                />
                <FormSwitch
                    title={t("renderer.screenShare.audio.granularSelection")}
                    description={t("renderer.screenShare.audio.granularSelectionDescription")}
                    hideBorder
                    onChange={value => {
                        Settings.audio = { ...Settings.audio, granularSelect: value };
                        setAudioSources("None");
                    }}
                    value={Settings.audio?.granularSelect ?? false}
                />
                <FormSwitch
                    title={t("renderer.screenShare.audio.deviceSelection")}
                    description={
                        <TranslatedText
                            message="renderer.screenShare.audio.deviceSelectionDescription"
                            slots={{ ignoreDevices: <b>{t("renderer.screenShare.audio.ignoreDevices")}</b> }}
                        />
                    }
                    hideBorder
                    onChange={value => {
                        Settings.audio = { ...Settings.audio, deviceSelect: value };
                        setAudioSources("None");
                    }}
                    value={Settings.audio?.deviceSelect ?? false}
                    disabled={Settings.audio?.ignoreDevices}
                />
            </div>
        </Modal>
    );
}

function OptionRadio<Settings extends object, Key extends keyof Settings>(props: {
    label: string;
    options: readonly string[];
    labels?: readonly string[];
    settings: Settings;
    settingsKey: Key;
    onChange: (option: string) => void;
}) {
    const { label, options, settings, settingsKey, labels, onChange } = props;
    const groupName = React.useId();

    return (
        <div className={cl("option-radios")} role="radiogroup" aria-label={label}>
            {options.map((option, idx) => (
                <label className={cl("option-radio")} data-checked={settings[settingsKey] === option} key={option}>
                    <Span weight="bold">{labels?.[idx] ?? option}</Span>
                    <input
                        className={cl("option-input")}
                        type="radio"
                        name={groupName}
                        value={option}
                        checked={settings[settingsKey] === option}
                        onChange={() => onChange(option)}
                    />
                </label>
            ))}
        </div>
    );
}

function StreamSettingsUi({
    source,
    settings,
    setSettings,
    skipPicker
}: {
    source: Source;
    settings: StreamSettings;
    setSettings: Dispatch<SetStateAction<StreamSettings>>;
    skipPicker: boolean;
}) {
    const Settings = useSettings();
    const qualitySettings = State.store.screenshareQuality!;

    const [thumb] = useAwaiter(
        () => (skipPicker ? Promise.resolve(source.url) : VesktopNative.capturer.getLargeThumbnail(source.id)),
        {
            fallbackValue: source.url,
            deps: [source.id]
        }
    );

    const openSettings = () => {
        openModal(props => (
            <AudioSettingsModal
                modalProps={props}
                close={() => props.onClose()}
                setAudioSources={sources =>
                    setSettings(s => ({ ...s, includeSources: sources, excludeSources: sources }))
                }
            />
        ));
    };

    return (
        <div>
            <Heading tag="h4" className={Margins.bottom8}>
                {t("renderer.screenShare.preview")}
            </Heading>
            <Card className={cl("card", "preview")}>
                <img src={thumb} alt="" className={cl(isLinux ? "preview-img-linux" : "preview-img")} />
                <Paragraph>{captureSourceName(source)}</Paragraph>
            </Card>

            <Heading tag="h4" className={Margins.bottom8}>
                {t("renderer.screenShare.settings")}
            </Heading>

            <Card className={cl("card")}>
                <div className={cl("quality")}>
                    <section className={cl("quality-section")}>
                        <Heading tag="h5" className={Margins.bottom8}>
                            {t("renderer.screenShare.resolution")}
                        </Heading>
                        <OptionRadio
                            label={t("renderer.screenShare.resolution")}
                            options={StreamResolutions}
                            labels={["480", "720", "1080", "1440", "2160", t("renderer.screenShare.sourceResolution")]}
                            settings={qualitySettings}
                            settingsKey="resolution"
                            onChange={value => (qualitySettings.resolution = value)}
                        />
                    </section>

                    <section className={cl("quality-section")}>
                        <Heading tag="h5" className={Margins.bottom8}>
                            {t("renderer.screenShare.frameRate")}
                        </Heading>
                        <OptionRadio
                            label={t("renderer.screenShare.frameRate")}
                            options={StreamFps}
                            settings={qualitySettings}
                            settingsKey="frameRate"
                            onChange={value => (qualitySettings.frameRate = value)}
                        />
                    </section>
                </div>
                <div className={cl("quality")}>
                    <section className={cl("quality-section")}>
                        <Heading tag="h5" className={Margins.bottom8}>
                            {t("renderer.screenShare.contentType")}
                        </Heading>
                        <div>
                            <OptionRadio
                                label={t("renderer.screenShare.contentType")}
                                options={["motion", "detail"]}
                                labels={[
                                    t("renderer.screenShare.preferSmoothness"),
                                    t("renderer.screenShare.preferClarity")
                                ]}
                                settings={settings}
                                settingsKey="contentHint"
                                onChange={option => setSettings(s => ({ ...s, contentHint: option }))}
                            />

                            <Paragraph className={Margins.top8}>
                                {t("renderer.screenShare.contentTypeDescription")}
                            </Paragraph>
                        </div>
                        {isWindows && (
                            <FormSwitch
                                title={t("renderer.screenShare.withAudio")}
                                hideBorder
                                value={settings.audio}
                                onChange={checked => setSettings(s => ({ ...s, audio: checked }))}
                                className={cl("audio")}
                            />
                        )}
                    </section>
                </div>

                {isLinux && (
                    <AudioSourcePickerLinux
                        openSettings={openSettings}
                        includeSources={settings.includeSources}
                        excludeSources={settings.excludeSources}
                        deviceSelect={Settings.audio?.deviceSelect}
                        granularSelect={Settings.audio?.granularSelect}
                        setIncludeSources={sources => setSettings(s => ({ ...s, includeSources: sources }))}
                        setExcludeSources={sources => setSettings(s => ({ ...s, excludeSources: sources }))}
                    />
                )}
            </Card>
        </div>
    );
}

function isSpecialSource(value?: AudioSource | AudioSources): value is SpecialSource {
    return typeof value === "string";
}

function mapToAudioItem(node: AudioSource, granularSelect?: boolean, deviceSelect?: boolean): AudioItem[] {
    if (isSpecialSource(node)) {
        return [{ name: node, value: node }];
    }

    const mediaClass = node["media.class"];

    if (mediaClass?.includes("Video") || mediaClass?.includes("Midi")) {
        return [];
    }

    if (!deviceSelect && node["device.id"]) {
        return [];
    }

    const preferred = ["application.name", "node.description", "node.name", "application.process.binary"] as const;
    const prop = preferred.find(prop => node[prop]);

    if (!prop) {
        return [];
    }

    const name = node[prop]!;
    const items: AudioItem[] = [{ name: name, value: { [prop]: name } }];

    if (!granularSelect) {
        return items;
    }

    let granularName = name;
    const granularProps: Node = { [prop]: name };

    const append = (name: string, brackets: string) => {
        const value = node[name];

        if (!value) {
            return;
        }

        granularName += ` ${brackets[0]}${value}${brackets[1]}`;
        granularProps[name] = value;
    };

    append("application.process.id", "<>");
    append("application.process.binary", "()");
    append("media.name", "[]");

    items.push({ name: granularName, value: granularProps });

    return items;
}

function hasMatchingProps(value: Node, other: Node) {
    const keys = Object.keys(value);
    return keys.length === Object.keys(other).length && keys.every(key => value[key] === other[key]);
}

function isItemSelected(sources?: AudioSources) {
    return (value: AudioSource) => {
        if (!sources) {
            return false;
        }

        if (isSpecialSource(sources) || isSpecialSource(value)) {
            return sources === value;
        }

        return sources.some(source => hasMatchingProps(source, value));
    };
}

function updateItems(setSources: (s: AudioSources) => void, sources?: AudioSources) {
    return (value: AudioSource) => {
        if (isSpecialSource(value)) {
            setSources(value);
            return;
        }

        if (isSpecialSource(sources)) {
            setSources([value]);
            return;
        }

        const previous = sources ?? [];
        const remaining = previous.filter(source => !hasMatchingProps(source, value));
        if (remaining.length === previous.length) remaining.push(value);
        setSources(remaining);
    };
}

function AudioSourcePickerLinux({
    includeSources,
    excludeSources,
    deviceSelect,
    granularSelect,
    openSettings,
    setIncludeSources,
    setExcludeSources
}: {
    includeSources?: AudioSources;
    excludeSources?: AudioSources;
    deviceSelect?: boolean;
    granularSelect?: boolean;
    openSettings: () => void;
    setIncludeSources: (s: AudioSources) => void;
    setExcludeSources: (s: AudioSources) => void;
}) {
    const [audioSourcesSignal, refreshAudioSources] = useForceUpdater(true);
    const [sources, _, loading] = useAwaiter(() => VesktopNative.virtmic.list(), {
        fallbackValue: { ok: true, targets: [], hasPipewirePulse: true },
        deps: [audioSourcesSignal]
    });

    const hasPipewirePulse = sources.ok ? sources.hasPipewirePulse : true;
    const [ignorePulseWarning, setIgnorePulseWarning] = useState(false);

    if (!sources.ok && sources.isGlibCxxOutdated) {
        return (
            <Paragraph>
                <TranslatedText
                    message="renderer.screenShare.audio.oldCppLibraryWarning"
                    slots={{
                        venmic: (
                            <a href="https://github.com/Vencord/venmic" target="_blank" rel="noreferrer">
                                venmic
                            </a>
                        ),
                        guide: (
                            <a
                                href="https://gist.github.com/Vendicated/b655044ffbb16b2716095a448c6d827a"
                                target="_blank"
                                rel="noreferrer"
                            >
                                {t("renderer.screenShare.audio.guide")}
                            </a>
                        )
                    }}
                />
            </Paragraph>
        );
    }

    if (!hasPipewirePulse && !ignorePulseWarning) {
        return (
            <Paragraph>
                <TranslatedText
                    message="renderer.screenShare.audio.noPipeWireWarning"
                    slots={{
                        guide: (
                            <a
                                href="https://gist.github.com/the-spyke/2de98b22ff4f978ebf0650c90e82027e#install"
                                target="_blank"
                                rel="noreferrer"
                            >
                                {t("renderer.screenShare.audio.guide")}
                            </a>
                        )
                    }}
                />
                <br />
                <TranslatedText
                    message="renderer.screenShare.audio.pipeWireSharingWarning"
                    slots={{
                        restriction: <b>{t("renderer.screenShare.audio.pipeWireSharingRestriction")}</b>,
                        continueLink: (
                            <TextButton variant="link" onClick={() => setIgnorePulseWarning(true)}>
                                {t("renderer.screenShare.audio.continue")}
                            </TextButton>
                        )
                    }}
                />
            </Paragraph>
        );
    }

    const specialSources: SpecialSource[] = ["None", "Entire System"] as const;

    const uniqueName = (value: AudioItem, index: number, list: AudioItem[]) =>
        list.findIndex(x => x.name === value.name) === index;

    const allSources = sources.ok
        ? [...specialSources, ...sources.targets]
              .map(target => mapToAudioItem(target, granularSelect, deviceSelect))
              .flat()
              .filter(uniqueName)
              .map(({ name, value }) => ({
                  label: isSpecialSource(value) ? t(specialSourceLabelKeys[value]) : name,
                  value,
                  default: value === "None"
              }))
        : [];

    return (
        <>
            <div className={cl("audio-sources")}>
                <section>
                    <Heading tag="h5" className={Margins.bottom8}>
                        {loading
                            ? t("renderer.screenShare.audio.loadingSources")
                            : t("renderer.screenShare.audio.sources")}
                    </Heading>
                    <SimpleErrorBoundary>
                        <Select
                            placeholder={t("renderer.screenShare.audio.selectSources")}
                            options={allSources}
                            isSelected={isItemSelected(includeSources)}
                            select={updateItems(setIncludeSources, includeSources)}
                            serialize={JSON.stringify}
                            popoutPosition="top"
                            closeOnSelect={false}
                            renderOptionLabel={o => o.label}
                        />
                    </SimpleErrorBoundary>
                </section>
                {includeSources === "Entire System" && (
                    <section>
                        <Heading tag="h5" className={Margins.bottom8}>
                            {t("renderer.screenShare.audio.excludeSources")}
                        </Heading>
                        <SimpleErrorBoundary>
                            <Select
                                placeholder={t("renderer.screenShare.audio.selectExcludedSources")}
                                options={allSources.filter(({ value }) => value !== "Entire System")}
                                isSelected={isItemSelected(excludeSources)}
                                select={updateItems(setExcludeSources, excludeSources)}
                                serialize={JSON.stringify}
                                popoutPosition="top"
                                closeOnSelect={false}
                                renderOptionLabel={o => o.label}
                            />
                        </SimpleErrorBoundary>
                    </section>
                )}
            </div>
            <div className={cl("settings-buttons")}>
                <Button variant="secondary" onClick={refreshAudioSources} className={cl("settings-button")}>
                    <RestartIcon className={cl("settings-button-icon")} />
                    {t("renderer.screenShare.audio.refreshSources")}
                </Button>
                <Button variant="secondary" onClick={openSettings} className={cl("settings-button")}>
                    <CogWheel className={cl("settings-button-icon")} />
                    {t("renderer.screenShare.audio.openSettings")}
                </Button>
            </div>
        </>
    );
}

function ModalComponent({
    screens,
    modalProps,
    submit,
    close,
    skipPicker
}: {
    screens: Source[];
    modalProps: any;
    submit: (data: StreamPick) => void;
    close: () => void;
    skipPicker: boolean;
}) {
    const locale = useLocale();
    const [selected, setSelected] = useState<string | undefined>(skipPicker ? screens[0].id : void 0);
    const [settings, setSettings] = useState<StreamSettings>({
        contentHint: "motion",
        audio: true,
        includeSources: "None"
    });
    useVesktopState().screenshareQuality ??= {
        resolution: "720",
        frameRate: "30"
    };

    const goLive = () => {
        currentSettings = settings;
        submit({
            id: selected!,
            ...settings
        });
        close();
    };

    return (
        <Modal
            {...modalProps}
            size="lg"
            title={<span lang={locale}>{t("renderer.screenShare.title")}</span>}
            onClose={close}
            actions={[
                { text: t("renderer.screenShare.goLive"), variant: "primary", disabled: !selected, onClick: goLive },
                selected && !skipPicker
                    ? { text: t("renderer.screenShare.back"), variant: "secondary", onClick: () => setSelected(void 0) }
                    : { text: t("renderer.screenShare.cancel"), variant: "secondary", onClick: close }
            ]}
        >
            <div className={cl("modal")} lang={locale}>
                {!selected ? (
                    <ScreenPicker screens={screens} chooseScreen={setSelected} />
                ) : (
                    <StreamSettingsUi
                        source={screens.find(s => s.id === selected)!}
                        settings={settings}
                        setSettings={setSettings}
                        skipPicker={skipPicker}
                    />
                )}
            </div>
        </Modal>
    );
}
