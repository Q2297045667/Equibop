/*
 * Vesktop, a desktop app aiming to give you a snappier Discord Experience
 * Copyright (c) 2023 Vendicated and Vencord contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import "./settings.css";
import { classNameFactory } from "@equicord/types/api/Styles";
import { Divider, ErrorBoundary, Text } from "@equicord/types/components";
import { ComponentType } from "react";
import { SimpleErrorFallback } from "renderer/components/SimpleErrorBoundary";
import { KeybindsButton } from "renderer/globalShortcuts/ShortcutSettings";
import { t, useLocale } from "renderer/i18n";
import { getValueAndOnChange, Settings, useSettings } from "renderer/settings";
import { isMac } from "renderer/utils";
import type { MessageKey } from "shared/i18n";

import { AutoStartToggle } from "./AutoStartToggle";
import { DeveloperOptionsButton } from "./DeveloperOptions";
import { DiscordBranchPicker } from "./DiscordBranchPicker";
import { NotificationBadgeToggle } from "./NotificationBadgeToggle";
import { OutdatedVesktopWarning } from "./OutdatedVesktopWarning";
import { Updater } from "./Updater";
import { UserAssetsButton } from "./UserAssets";
import { VesktopSettingsSwitch } from "./VesktopSettingsSwitch";
import { WebRTCIPHandlingPolicyPicker } from "./WebRTCIPHandlingPolicyPicker";
import { WindowsTransparencyControls } from "./WindowsTransparencyControls";

interface BooleanSetting {
    key: keyof typeof Settings.store;
    title: MessageKey;
    description: MessageKey;
    disabled?(): boolean;
    invisible?(): boolean;
}

export const cl = classNameFactory("vcd-settings-");

export type SettingsComponent = ComponentType<{ settings: typeof Settings.store }>;

const SettingsOptions: Array<[title: MessageKey, options: Array<BooleanSetting | SettingsComponent>]> = [
    ["settings.category.discordBranch", [DiscordBranchPicker]],
    [
        "settings.category.startupPerformance",
        [
            AutoStartToggle,
            {
                key: "hardwareAcceleration",
                title: "settings.hardwareAcceleration.title",
                description: "settings.hardwareAcceleration.description"
            },
            {
                key: "hardwareVideoAcceleration",
                title: "settings.hardwareVideoAcceleration.title",
                description: "settings.hardwareVideoAcceleration.description",
                disabled: () => !Settings.store.hardwareAcceleration
            },
            {
                key: "hardwareVideoEncoding",
                title: "settings.hardwareVideoEncoding.title",
                description: "settings.hardwareVideoEncoding.description",
                disabled: () => !Settings.store.hardwareAcceleration
            }
        ]
    ],
    [
        "settings.category.userInterface",
        [
            {
                key: "nativeTitleBar",
                title: "settings.nativeTitleBar.title",
                description: "settings.nativeTitleBar.description"
            },
            {
                key: "staticTitle",
                title: "settings.staticTitle.title",
                description: "settings.staticTitle.description"
            },
            {
                key: "enableMenu",
                title: "settings.enableMenu.title",
                description: "settings.enableMenu.description",
                disabled: () => !Settings.store.nativeTitleBar
            },
            {
                key: "enableShadow",
                title: "settings.enableShadow.title",
                description: "settings.enableShadow.description",
                disabled: () => Settings.store.nativeTitleBar
            },
            {
                key: "enableRoundedCorners",
                title: "settings.enableRoundedCorners.title",
                description: "settings.enableRoundedCorners.description",
                disabled: () => Settings.store.nativeTitleBar
            },
            {
                key: "enableSplashScreen",
                title: "settings.enableSplashScreen.title",
                description: "settings.enableSplashScreen.description"
            },
            {
                key: "splashTheming",
                title: "settings.splashTheming.title",
                description: "settings.splashTheming.description"
            },
            {
                key: "splashProgress",
                title: "settings.splashProgress.title",
                description: "settings.splashProgress.description"
            },
            WindowsTransparencyControls,
            UserAssetsButton
        ]
    ],
    [
        "settings.category.behaviour",
        [
            {
                key: "tray",
                title: "settings.tray.title",
                description: "settings.tray.description",
                invisible: () => isMac
            },
            {
                key: "minimizeToTray",
                title: "settings.minimizeToTray.title",
                description: "settings.minimizeToTray.description",
                invisible: () => isMac,
                disabled: () => !Settings.store.tray
            },
            {
                key: "clickTrayToShowHide",
                title: "settings.clickTrayToShowHide.title",
                description: "settings.clickTrayToShowHide.description"
            },
            {
                key: "disableMinSize",
                title: "settings.disableMinSize.title",
                description: "settings.disableMinSize.description"
            },
            {
                key: "disableSmoothScroll",
                title: "settings.disableSmoothScroll.title",
                description: "settings.disableSmoothScroll.description"
            },
            KeybindsButton
        ]
    ],
    [
        "settings.category.notifications",
        [
            NotificationBadgeToggle,
            {
                key: "enableTaskbarFlashing",
                title: "settings.enableTaskbarFlashing.title",
                description: "settings.enableTaskbarFlashing.description"
            }
        ]
    ],
    [
        "settings.richPresence.title",
        [
            {
                key: "arRPC",
                title: "settings.richPresence.title",
                description: "settings.richPresence.description"
            }
        ]
    ],
    [
        "settings.category.miscellaneous",
        [
            {
                key: "middleClickAutoscroll",
                title: "settings.middleClickAutoscroll.title",
                description: "settings.middleClickAutoscroll.description"
            },
            {
                key: "openLinksWithElectron",
                title: "settings.openLinksWithElectron.title",
                description: "settings.openLinksWithElectron.description"
            },
            WebRTCIPHandlingPolicyPicker
        ]
    ],
    ["settings.category.developerOptions", [DeveloperOptionsButton]]
];

function SettingsSections() {
    const Settings = useSettings();

    const sections = SettingsOptions.map(([title, settings], i, arr) => (
        <div key={title} className={cl("category")}>
            <Text size="lg" weight="semibold" tag="h3" className={cl("category-title")}>
                {t(title)}
            </Text>

            <div className={cl("category-content")}>
                {settings.map((Setting, i) => {
                    if (typeof Setting === "function") return <Setting key={`Custom-${i}`} settings={Settings} />;

                    const { title, description, key, disabled, invisible } = Setting;
                    if (invisible?.()) return null;

                    return (
                        <VesktopSettingsSwitch
                            title={t(title)}
                            description={t(description)}
                            disabled={disabled?.()}
                            {...getValueAndOnChange(key)}
                            key={key}
                        />
                    );
                })}
            </div>

            {i < arr.length - 1 && <Divider className={cl("category-divider")} />}
        </div>
    ));

    return <>{sections}</>;
}

function SettingsErrorFallback() {
    return <SimpleErrorFallback title="settings.renderError.title" description="settings.renderError" />;
}

export default function SettingsUI() {
    const locale = useLocale();

    return (
        <section lang={locale}>
            <ErrorBoundary message={t("settings.renderError.title")} fallback={SettingsErrorFallback}>
                <Updater />
                <OutdatedVesktopWarning />
                <SettingsSections />
            </ErrorBoundary>
        </section>
    );
}
