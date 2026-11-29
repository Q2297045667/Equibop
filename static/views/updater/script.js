import { onLocaleChange, t } from "../../dist/viewI18n.js";

const { update, version: currentVersion, portable } = await VesktopUpdaterNative.getData();

document.getElementById("current-version").textContent = currentVersion;
document.getElementById("new-version").textContent = update.version;
const releaseNotes = document.getElementById("release-notes");
const notes = Array.isArray(update.releaseNotes)
    ? update.releaseNotes
    : [{ version: update.version, note: update.releaseNotes }];
const versionHeadings = [];
const sections = document.createDocumentFragment();
for (const { version, note: html } of notes) {
    if (!html?.trim()) continue;

    const section = document.createElement("section");
    const heading = document.createElement("h3");
    const body = document.createElement("div");
    body.innerHTML = html.replace(/<\/?h([1-3])/g, (m, level) => m.replace(level, Number(level) + 3));
    section.append(heading, body);
    sections.append(section);
    versionHeadings.push({ heading, version });
}
for (const element of sections.querySelectorAll("a, h3, h4, h5, h6")) {
    if (element.localName === "a") {
        element.setAttribute("target", "_blank");
    } else if (element.textContent.trim().toLowerCase() === "what's changed") {
        element.remove();
    }
}
releaseNotes.append(sections);
document.getElementById("no-release-notes").hidden = versionHeadings.length > 0;

/** @type {HTMLDialogElement} */
const updateDialog = document.getElementById("update-dialog");
/** @type {HTMLDialogElement} */
const installingDialog = document.getElementById("installing-dialog");
/** @type {HTMLDialogElement} */
const ignoreDialog = document.getElementById("ignore-dialog");
/** @type {HTMLProgressElement} */
const downloadProgress = document.getElementById("download-progress");
const downloadTitle = document.getElementById("download-title");
const downloadDescription = document.getElementById("download-description");
const linuxNote = document.getElementById("linux-note");
const updateError = document.getElementById("error");
const errorDetails = document.getElementById("error-details");
const errorDiagnostic = document.getElementById("error-diagnostic");
const errorActions = document.getElementById("error-actions");

const updateButton = document.getElementById("update-button");

// electron-updater doesn't support portable installs, so link to the release instead
if (portable) {
    const downloadLabel = "views.updater.download";
    updateButton.dataset.i18n = downloadLabel;
    updateButton.textContent = t(downloadLabel);
}

function setUpdateError(errorTitle) {
    const failed = errorTitle != null;
    const title = errorTitle ?? "views.updater.downloading";
    downloadTitle.dataset.i18n = title;
    downloadTitle.textContent = t(title);
    downloadDescription.hidden = failed;
    linuxNote.hidden = failed || !navigator.platform.startsWith("Linux");
    downloadProgress.hidden = failed;
    updateError.hidden = !failed;
    errorActions.hidden = !failed;
    updateDialog.closedBy = failed ? "any" : "none";

    if (!failed) {
        errorDetails.hidden = true;
        errorDetails.open = false;
        errorDiagnostic.textContent = "";
    }
}

function showUpdateError(reason) {
    if (!updateDialog.open && !installingDialog.open) return;

    const diagnostic = typeof reason === "string" ? reason : reason?.message;
    if (diagnostic && !errorDiagnostic.textContent) {
        errorDiagnostic.textContent = diagnostic;
        errorDetails.hidden = false;
    }
    if (!updateError.hidden) return;
    const title = installingDialog.open ? "views.updater.installFailed" : "views.updater.downloadFailed";
    installingDialog.close();
    setUpdateError(title);
    if (!updateDialog.open) updateDialog.showModal();
    errorActions.querySelector("button").focus();
}

function renderVersionHeadings() {
    for (const { heading, version } of versionHeadings) heading.textContent = t("views.updater.version", { version });
}

renderVersionHeadings();
onLocaleChange(renderVersionHeadings);

updateButton.addEventListener("click", () => {
    if (portable) {
        window.open(`https://github.com/Equicord/Equibop/releases/tag/v${update.version}`);
        return;
    }

    downloadProgress.value = 0;
    setUpdateError(null);
    updateDialog.showModal();

    VesktopUpdaterNative.installUpdate().then(() => {
        if (!updateError.hidden) return;
        updateDialog.close();
        installingDialog.showModal();
    }, showUpdateError);
});

document.getElementById("later-button").addEventListener("click", () => VesktopUpdaterNative.snoozeUpdate());
document.getElementById("ignore-button").addEventListener("click", () => ignoreDialog.showModal());
ignoreDialog.querySelector("form").addEventListener("submit", event => {
    if (event.submitter?.value === "ignore") VesktopUpdaterNative.ignoreUpdate();
});

VesktopUpdaterNative.onProgress(percent => (downloadProgress.value = percent));
VesktopUpdaterNative.onError(showUpdateError);
