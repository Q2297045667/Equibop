/*
 * Vesktop, a desktop app aiming to give you a snappier Discord Experience
 * Copyright (c) 2025 Vendicated and Vesktop contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { Card, ErrorBoundary, Heading, Paragraph, TextButton } from "@equicord/types/components";
import { FluxDispatcher, InviteActions } from "@equicord/types/webpack/common";
import type { PropsWithChildren } from "react";
import { t, useLocale } from "renderer/i18n";
import type { MessageKey } from "shared/i18n";

import { TranslatedText } from "./TranslatedText";

async function openSupportChannel() {
    const code = "wKgT9j2xfN";
    try {
        const { invite } = await InviteActions.resolveInvite(code, "Desktop Modal");
        if (!invite) throw 0;
        await FluxDispatcher.dispatch({
            type: "INVITE_MODAL_OPEN",
            invite,
            code,
            context: "APP"
        });
    } catch {
        window.open(`https://discord.gg/${code}`, "_blank");
    }
}

export function SimpleErrorFallback({
    title = "renderer.error.title",
    description
}: {
    title?: MessageKey;
    description?: MessageKey;
}) {
    const locale = useLocale();
    return (
        <Card variant="danger" lang={locale}>
            <Heading tag="h4">{t(title)}</Heading>
            {description && <Paragraph>{t(description)}</Paragraph>}
            <Paragraph>
                <TranslatedText
                    message="renderer.error.supportMessage"
                    slots={{
                        supportLink: (
                            <TextButton variant="link" onClick={openSupportChannel}>
                                {t("renderer.error.supportChannel")}
                            </TextButton>
                        )
                    }}
                />
            </Paragraph>
        </Card>
    );
}

function Fallback() {
    return <SimpleErrorFallback />;
}

export function SimpleErrorBoundary({ children }: PropsWithChildren<{}>) {
    return <ErrorBoundary fallback={Fallback}>{children}</ErrorBoundary>;
}
