/*
 * Vesktop, a desktop app aiming to give you a snappier Discord Experience
 * Copyright (c) 2026 Vendicated and Vesktop contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import type { XDPGlobalShortcuts, XDPGlobalShortcutsEvent } from "libvesktop";
import type { MessageKey, MessageParams } from "shared/i18n";
import { isShortcutAction, SHORTCUT_ACTIONS, shortcutActionKey } from "shared/utils/keybind";

import { createXDPGlobalShortcuts, openGnomeAppSettings } from "../dbus";
import { t } from "../i18n";
import { setStatus, status, triggerAction } from "./actions";

let session: XDPGlobalShortcuts | null = null;

const nativePortalErrors = new Map<string, MessageKey>([
    ["Binding shortcuts was cancelled", "app.shortcuts.portalBindCancelled"],
    ["Failed to bind shortcuts", "app.shortcuts.portalBindFailed"],
    ["Failed to connect to session bus", "app.shortcuts.portalBusFailed"],
    ["Session is not ready", "app.shortcuts.portalSessionNotReady"]
]);

function portalError(error: unknown, key: MessageKey): { key: MessageKey; params?: MessageParams } {
    const detail = error instanceof Error ? error.message : String(error);
    const known = nativePortalErrors.get(detail);
    if (known) return { key: known };

    const response = /^Failed to create session \(response (\d+)\)$/.exec(detail)?.[1];
    if (response !== undefined) return { key: "app.shortcuts.portalCreateFailed", params: { response } };

    if (detail.startsWith("ConfigureShortcuts: ")) key = "app.shortcuts.portalConfigureError";
    if (detail.startsWith("BindShortcuts: ")) key = "app.shortcuts.portalBindError";
    if (detail.startsWith("CreateSession: ")) key = "app.shortcuts.portalCreateError";
    return { key, params: { detail } };
}

function onEvent(...event: XDPGlobalShortcutsEvent) {
    switch (event[0]) {
        case "version":
            setStatus({ ...status, portalVersion: event[1], portalConfigurable: canConfigure(event[1]) });
            break;
        case "ready":
            // The portal allows binding once per session and lets the user choose the triggers.
            try {
                session?.bindShortcuts(SHORTCUT_ACTIONS.map(id => ({ id, description: t(shortcutActionKey(id)) })));
                setStatus({ ...status, portalState: "ready" });
            } catch (error) {
                console.error("Failed to bind GlobalShortcuts portal shortcuts:", error);
                setStatus({
                    ...status,
                    portalState: "ready",
                    error: portalError(error, "app.shortcuts.portalBindError")
                });
            }
            break;
        case "shortcuts": {
            // Portals only return shortcuts that have a trigger assigned
            const triggers = new Map(event[1].map(s => [s.id, s.trigger]));
            const portalShortcuts = SHORTCUT_ACTIONS.map(id => ({
                id,
                trigger: triggers.get(id) ?? ""
            }));
            setStatus({ ...status, portalShortcuts, error: undefined });
            break;
        }
        case "shortcut":
            if (isShortcutAction(event[1])) triggerAction(event[1], event[2]);
            break;
        case "error":
            console.error("GlobalShortcuts portal error:", event[1]);
            setStatus({ ...status, error: portalError(event[1], "app.shortcuts.portalError") });
            break;
        case "fatal":
            console.error("GlobalShortcuts portal is unavailable:", event[1]);
            stopPortal();
            setStatus({
                ...status,
                portalState: "unavailable",
                error: portalError(event[1], "app.shortcuts.portalUnavailable")
            });
            break;
    }
}

export function stopPortal() {
    session?.destroy();
    session = null;
}

export function setPortalEnabled(enabled: boolean) {
    if (!enabled) {
        stopPortal();
        setStatus({ portalState: "disabled" });
        return;
    }

    if (session) return;

    setStatus({ portalState: "connecting" });
    try {
        session = createXDPGlobalShortcuts(onEvent);
        if (!session) setStatus({ portalState: "unavailable", error: { key: "app.shortcuts.libvesktopFailed" } });
    } catch (err) {
        console.error("Failed to create GlobalShortcuts portal session:", err);
        setStatus({
            portalState: "unavailable",
            error: portalError(err, "app.shortcuts.portalUnavailable")
        });
    }
}

const IS_GNOME = process.env.XDG_CURRENT_DESKTOP?.split(":").includes("GNOME") ?? false;

// Portals before version 2 can't open their shortcut settings, but GNOME Settings has them on the app's page
const canConfigure = (version = 0) => version >= 2 || IS_GNOME;

export function configurePortalShortcuts() {
    if ((status.portalVersion ?? 0) >= 2) {
        try {
            return session?.configureShortcuts();
        } catch (error) {
            console.error("Failed to configure GlobalShortcuts portal shortcuts:", error);
            setStatus({ ...status, error: portalError(error, "app.shortcuts.portalConfigureError") });
            return;
        }
    }

    if (IS_GNOME && !openGnomeAppSettings())
        setStatus({ ...status, error: { key: "app.shortcuts.gnomeSettingsFailed" } });
}
