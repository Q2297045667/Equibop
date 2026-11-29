/*
 * Vesktop, a desktop app aiming to give you a snappier Discord Experience
 * Copyright (c) 2025 Vendicated and Vencord contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { Button, Heading, Paragraph, TextButton } from "@equicord/types/components";
import { Margins, useForceUpdater } from "@equicord/types/utils";
import { ConfirmModal, Modal, openModal, showToast } from "@equicord/types/webpack/common";
import { TranslatedText } from "renderer/components/TranslatedText";
import { t, useLocale } from "renderer/i18n";

import { cl, SettingsComponent } from "./Settings";

export const DeveloperOptionsButton: SettingsComponent = () => {
    return (
        <Button onClick={() => openModal(props => <DeveloperOptionsModal {...props} />)}>
            {t("settings.developer.open")}
        </Button>
    );
};

const DeveloperOptionsModal: Parameters<typeof openModal>[0] = props => {
    const locale = useLocale();

    return (
        <Modal {...props} size="md" title={<span lang={locale}>{t("settings.developer.title")}</span>}>
            <div lang={locale} style={{ padding: "1em 0" }}>
                <Heading tag="h5">{t("settings.developer.equicordLocation")}</Heading>
                <EquicordLocationPicker />

                <Heading tag="h5" className={Margins.top16}>
                    {t("settings.developer.debugging")}
                </Heading>
                <div className={cl("button-grid")}>
                    <Button onClick={() => VesktopNative.debug.launchGpu()}>{t("settings.developer.openGpu")}</Button>
                    <Button onClick={() => VesktopNative.debug.launchWebrtcInternals()}>
                        {t("settings.developer.openWebrtcInternals")}
                    </Button>
                </div>
            </div>
        </Modal>
    );
};

const RestartModal: Parameters<typeof openModal>[0] = props => {
    const locale = useLocale();

    return (
        <ConfirmModal
            {...props}
            title={<span lang={locale}>{t("settings.developer.restartTitle")}</span>}
            subtitle={<span lang={locale}>{t("settings.developer.restartDescription")}</span>}
            confirmText={t("settings.developer.restartNow")}
            cancelText={t("settings.developer.restartLater")}
            onConfirm={() => VesktopNative.app.relaunch()}
        />
    );
};

function EquicordLocationPicker() {
    const forceUpdate = useForceUpdater();
    const usingCustomEquicordDir = VesktopNative.fileManager.isUsingCustomVencordDir();

    return (
        <>
            <Paragraph>
                <TranslatedText
                    message="settings.developer.location"
                    slots={{
                        location: usingCustomEquicordDir ? (
                            <TextButton
                                variant="link"
                                onClick={e => {
                                    e.preventDefault();
                                    VesktopNative.fileManager.showCustomVencordDir();
                                }}
                            >
                                {t("settings.developer.customLocation")}
                            </TextButton>
                        ) : (
                            t("settings.developer.defaultLocation")
                        )
                    }}
                />
            </Paragraph>
            <div className={cl("button-grid")}>
                <Button
                    size={"small"}
                    onClick={async () => {
                        const choice = await VesktopNative.fileManager.selectEquicordDir();
                        switch (choice) {
                            case "cancelled":
                                break;
                            case "ok":
                                openModal(props => <RestartModal {...props} />);
                                break;
                            case "invalid":
                                showToast({
                                    text: t("settings.developer.invalidLocation"),
                                    variant: "critical"
                                });
                                break;
                        }
                        forceUpdate();
                    }}
                >
                    {t("settings.developer.change")}
                </Button>
                <Button
                    size={"small"}
                    variant="dangerPrimary"
                    onClick={async () => {
                        await VesktopNative.fileManager.selectEquicordDir(null);
                        forceUpdate();
                    }}
                >
                    {t("settings.developer.reset")}
                </Button>
            </div>
        </>
    );
}
