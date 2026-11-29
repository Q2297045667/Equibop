# Equibop [<img src="/static/icon.png" width="225" align="right" alt="Equibop">](https://github.com/Equicord/Equibop)

[![Equicord](https://img.shields.io/badge/Equicord-grey?style=flat)](https://github.com/Equicord/Equicord)
[![Tests](https://github.com/Equicord/Equibop/actions/workflows/test.yml/badge.svg?branch=main)](https://github.com/Equicord/Equibop/actions/workflows/test.yml)
[![Discord](https://img.shields.io/discord/1173279886065029291.svg?color=768AD4&label=Discord&logo=discord&logoColor=white)](https://equicord.org/discord)

Equibop is a fork of [Vesktop](https://github.com/Vencord/Vesktop).

You can join our [discord server](https://equicord.org/discord) for commits, changes, chat or even support.<br></br>

**Main features**:

- Equicord preinstalled
- Much more lightweight and faster than the official Discord app
- Linux Screenshare with sound & wayland
- Much better privacy, since Discord has no access to your system
- Global keybinds, including push to talk (see [Global Keybinds](#global-keybinds))

**Extra included changes**

- Tray Customization with voice detection and notification badges
- Command-line flags to toggle microphone and deafen status (Linux)
- Custom Arguments from [this PR](https://github.com/Equicord/Equibop/pull/46)

## Language / 界面语言

Equibop follows the language selected in Discord's **User Settings → Language & Time**. Changes take effect immediately. Before Discord loads, Equibop uses the last synced language, or the system language on first launch. English is the fallback for unsupported languages.

Equibop 会跟随 Discord **用户设置 → 语言和时间** 中的语言选择。切换后立即生效。启动时会沿用上次同步的语言，首次启动时跟随系统语言。内置英语和简体中文。找不到匹配的语言包时使用英语。

### Translation files / 翻译文件

Equibop reads the JSON files in `static/locales/` at startup. Packaged builds ship this directory inside Electron's resources directory, alongside `app.asar`. To add a language, create a file named after its canonical BCP 47 tag, such as `fr-FR.json`. Use the message keys from `en-US.json`, keep named placeholders such as `{word}`, and translate the values. Missing messages fall back to English. Run `bun run test` to check the bundled translations.

在源码或发行包的 Electron 资源目录中，打开 `static/locales/` 即可添加或修改翻译。文件名使用规范的语言标签，例如 `fr-FR.json`。键名和命名占位符与 `en-US.json` 保持一致。重启应用后，新增的语言包会随 Discord 的语言选择生效，未翻译的条目使用英语。

For new UI text, add the same key to both bundled catalogs. React components can subscribe with `useLocale()` and render `t(key)`. Static windows support `data-i18n` for text and attributes such as `data-i18n-placeholder` and `data-i18n-aria-label` for input hints and accessible names.

新增界面文案时，在英中语言包中加入同一个键。React 组件可通过 `useLocale()` 订阅语言变更，使用 `t(key)` 渲染文案。静态窗口使用 `data-i18n` 标记正文，使用 `data-i18n-placeholder` 或 `data-i18n-aria-label` 标记输入提示或无障碍名称。

## Equibop Arguments

> [!NOTE]
> For the full list of supported flags and how to apply them, see the
> [Tips & Tricks](https://equibop.org/wiki/linux/tips/) page on the wiki!

### Quick reference

| Flag                           | Description                                                       |
| ------------------------------ | ----------------------------------------------------------------- |
| `--ozone-platform=wayland`     | Force native Wayland                                              |
| `--ozone-platform=x11`         | Force XWayland                                                    |
| `--no-sandbox`                 | Disable Chromium sandbox (use with caution)                       |
| `--force_high_performance_gpu` | Prefer discrete GPU                                               |
| `--start-minimized`            | Launch minimized to tray                                          |
| `--toggle-mic`                 | Toggle mic (bind to shortcuts)                                    |
| `--toggle-deafen`              | Toggle deafen (bind to shortcuts)                                 |
| `--toggle-vad`                 | Toggle Voice Activity Detection (Voice Activity <-> Push To Talk) |

### Persistent flags

Add flags to `${XDG_CONFIG_HOME}/equibop-flags.conf` — one per line, lines starting with `#` are comments.

## Installing

Check the [Releases](https://github.com/Equicord/Equibop/releases) page

OR

Check The Downloads from the [website](https://equibop.org/install)

### Linux

[![Equibop](https://img.shields.io/badge/AVAILABLE_ON_THE_AUR-333232?style=for-the-badge&logo=arch-linux&logoColor=0F94D2&labelColor=%23171717)](https://aur.archlinux.org/packages?O=0&K=equibop)
<br>
<!-- <a href="https://flathub.org/apps/io.github.equicord.equibop">
  <img src="https://flathub.org/api/badge?svg" alt="Download on Flathub" style="width:220px; height:auto;">
</a> -->

#### Community packages

Below you can find unofficial packages created by the community. They are not officially supported by us, so before reporting issues, please first confirm the issue also happens on official builds. When in doubt, consult with their packager first. The AppImage should work on any distro that supports them, so I recommend you just use that instead!

- Arch Linux: [Equibop on the Arch user repository](https://aur.archlinux.org/packages?K=equibop)
- Void Linux: [Equibop on the Void repository](https://void.creations.works/)
- NixOS: `nix-shell -p equibop`

## Global Keybinds

Configure them in the Equibop settings, or from Discord's Keybinds and Voice & Video settings.

- **Windows, Linux (X11)**: Bind any keys or mouse buttons in the Equibop keybind settings
- **macOS**: Same as above, but Equibop needs the Accessibility permission
- **Linux (Wayland)**: Wayland doesn't let apps listen to global input. Enable global shortcuts in the Equibop keybind settings and assign them in your system settings. This requires a desktop that supports the GlobalShortcuts portal, like GNOME or KDE

You can also trigger actions from other programs, for example your compositor's keybinds:

```sh
equibop --run-shortcut toggleMute
# Append :down or :up to only press or release, e.g. for push to talk
equibop --run-shortcut pushToTalk:down
equibop --run-shortcut pushToTalk:up
```

For lower latency, send the same commands as lines to the socket at `$XDG_RUNTIME_DIR/equibop.sock`:

```sh
echo "run-shortcut pushToTalk:down" | socat - UNIX-CONNECT:$XDG_RUNTIME_DIR/equibop.sock
```

Run `equibop --help` to see all actions.

## Building from Source

You need to have the following dependencies installed:

- [Git](https://git-scm.com/downloads)
- [Bun](https://bun.sh)

Packaging will create builds in the dist/ folder

```sh
git clone https://github.com/Equicord/Equibop
cd Equibop

# Install Dependencies
bun install

# Either run it without packaging
bun start

# Or package (will build packages for your OS)
bun package

# Or only build the Linux Pacman package
bun package --linux pacman

# Or package to a directory only
bun package:dir
```

## Building LibVesktop from Source

This is a small C++ helper library Equibop uses on Linux to emit D-Bus events. By default, prebuilt binaries for x64 and arm64 are used.

If you want to build it from source:

1. Install build dependencies:
    - Debian/Ubuntu: `apt install build-essential python3 curl pkg-config libglib2.0-dev`
    - Fedora: `dnf install @c-development @development-tools python3 curl pkgconf-pkg-config glib2-devel`
2. Run `bun buildLibVesktop`
3. From now on, building Equibop will use your own build
