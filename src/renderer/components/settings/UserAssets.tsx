/*
 * Vesktop, a desktop app aiming to give you a snappier Discord Experience
 * Copyright (c) 2025 Vendicated and Vencord contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import "./UserAssets.css";
import { Button, FormSwitch, Text } from "@equicord/types/components";
import { Margins } from "@equicord/types/utils";
import { Modal, openModal, showToast, useState } from "@equicord/types/webpack/common";
import { UserAssetType } from "main/userAssets";
import { t, useLocale } from "renderer/i18n";
import { useSettings } from "renderer/settings";
import type { MessageKey } from "shared/i18n";

import { SettingsComponent } from "./Settings";

const CUSTOMIZABLE_ASSETS: Record<UserAssetType, MessageKey> = {
    splash: "settings.assets.splash",
    tray: "settings.assets.tray",
    trayUnread: "settings.assets.trayUnread",
    traySpeaking: "settings.assets.traySpeaking",
    trayIdle: "settings.assets.trayIdle",
    trayMuted: "settings.assets.trayMuted",
    trayDeafened: "settings.assets.trayDeafened"
};

export const UserAssetsButton: SettingsComponent = () => {
    return (
        <Button onClick={() => openModal(props => <UserAssetsModal {...props} />)}>{t("settings.assets.open")}</Button>
    );
};

const UserAssetsModal: Parameters<typeof openModal>[0] = props => {
    const locale = useLocale();
    const settings = useSettings();

    return (
        <Modal {...props} size="md" title={<span lang={locale}>{t("settings.assets.title")}</span>}>
            <div lang={locale} className="vcd-user-assets">
                {(Object.keys(CUSTOMIZABLE_ASSETS) as UserAssetType[]).map(asset => (
                    <Asset key={asset} asset={asset} settings={settings} />
                ))}
            </div>
        </Modal>
    );
};

function Asset({ asset, settings }: { asset: UserAssetType; settings: ReturnType<typeof useSettings> }) {
    // cache busting
    const [version, setVersion] = useState(() => Date.now());

    const isSplash = asset === "splash";
    const imageRendering = isSplash && settings.splashPixelated ? "pixelated" : "auto";

    const onChooseAsset = (value?: null) => async () => {
        const res = await VesktopNative.fileManager.chooseUserAsset(asset, value);
        if (res === "ok") {
            setVersion(Date.now());
            if (isSplash && value === null) {
                settings.splashPixelated = false;
            }
        } else if (res === "failed") {
            showToast({ text: t("settings.assets.failed"), variant: "critical" });
        }
    };

    return (
        <section>
            <Text size="md" weight="medium" tag="h3">
                {t(CUSTOMIZABLE_ASSETS[asset])}
            </Text>
            <div className="vcd-user-assets-asset">
                <img
                    className="vcd-user-assets-image"
                    src={`equibop://assets/${asset}?v=${version}`}
                    alt=""
                    style={{ imageRendering }}
                />
                <div className="vcd-user-assets-actions">
                    <div className="vcd-user-assets-buttons">
                        <Button onClick={onChooseAsset()}>{t("settings.assets.customize")}</Button>
                        <Button variant="secondary" onClick={onChooseAsset(null)}>
                            {t("settings.assets.reset")}
                        </Button>
                    </div>
                    {isSplash && (
                        <FormSwitch
                            title={t("settings.assets.nearestNeighbor")}
                            value={settings.splashPixelated}
                            onChange={val => (settings.splashPixelated = val)}
                            className={Margins.top16}
                            hideBorder
                        />
                    )}
                </div>
            </div>
        </section>
    );
}
