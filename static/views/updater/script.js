import { onLocaleChange, t } from "../../dist/viewI18n.js";

const { update, version: currentVersion, portable } = await VesktopUpdaterNative.getData();

document.getElementById("current-version").textContent = currentVersion;
document.getElementById("new-version").textContent = update.version;
const releaseNotes = document.getElementById("release-notes");
const versionHeadings = update.releaseNotes.map(({ version, note: html }) => {
    const section = document.createElement("section");
    const heading = document.createElement("h3");
    const body = document.createElement("div");
    body.innerHTML = html.replace(/<\/?h([1-3])/g, (m, level) => m.replace(level, Number(level) + 3));
    section.append(heading, body);
    releaseNotes.append(section);
    return { heading, version };
});

document.querySelectorAll("a").forEach(a => {
    a.target = "_blank";
});

// remove useless headings
document.querySelectorAll("h3, h4, h5, h6").forEach(h => {
    if (h.textContent.trim().toLowerCase() === "what's changed") {
        h.remove();
    }
});

/** @type {HTMLDialogElement} */
const updateDialog = document.getElementById("update-dialog");
/** @type {HTMLDialogElement} */
const installingDialog = document.getElementById("installing-dialog");
/** @type {HTMLProgressElement} */
const downloadProgress = document.getElementById("download-progress");
/** @type {HTMLElement} */
const errorText = document.getElementById("error");

const updateButton = document.getElementById("update-button");

// electron-updater doesn't support portable installs, so link to the release instead
if (portable) {
    const downloadLabel = "views.updater.download";
    updateButton.dataset.i18n = downloadLabel;
    updateButton.textContent = t(downloadLabel);
}

let downloadError;

function renderDownloadError() {
    errorText.textContent = downloadError == null ? "" : t("views.updater.downloadError", { message: downloadError });
}

function renderVersionHeadings() {
    for (const { heading, version } of versionHeadings) heading.textContent = t("views.updater.version", { version });
}

renderVersionHeadings();
onLocaleChange(() => {
    renderVersionHeadings();
    renderDownloadError();
});

updateButton.addEventListener("click", () => {
    if (portable) {
        window.open(`https://github.com/Equicord/Equibop/releases/tag/v${update.version}`);
        return;
    }

    downloadProgress.value = 0;
    downloadError = undefined;
    renderDownloadError();

    if (navigator.platform.startsWith("Linux")) {
        document.getElementById("linux-note").classList.remove("hidden");
    }

    updateDialog.showModal();

    VesktopUpdaterNative.installUpdate().then(() => {
        downloadProgress.value = 100;
        updateDialog.closedBy = "any";

        installingDialog.showModal();
        updateDialog.classList.add("hidden");
    });
});

document.getElementById("later-button").addEventListener("click", () => VesktopUpdaterNative.snoozeUpdate());
document.getElementById("ignore-button").addEventListener("click", () => {
    const confirmed = confirm(t("views.updater.confirmIgnore"));
    if (confirmed) VesktopUpdaterNative.ignoreUpdate();
});

VesktopUpdaterNative.onProgress(percent => (downloadProgress.value = percent));
VesktopUpdaterNative.onError(message => {
    updateDialog.closedBy = "any";
    downloadError = message;
    renderDownloadError();
    installingDialog.close();
    updateDialog.classList.remove("hidden");
});
