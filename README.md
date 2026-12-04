<img src="docs/logo.svg" width="96" align="right" alt="Stacklet logo">

# Stacklet: tiling window manager script for KDE Plasma 6

[![Release](https://img.shields.io/github/v/release/aic0d3r/stacklet?color=3daee9)](https://github.com/aic0d3r/stacklet/releases)
[![KDE Plasma 6.8+](https://img.shields.io/badge/KDE%20Plasma-6.8%2B-1d99f3?logo=kde&logoColor=white)](https://kde.org/plasma-desktop/)
[![Wayland](https://img.shields.io/badge/Wayland-supported-1abc9c)](#install)
[![KDE Store](https://img.shields.io/badge/KDE%20Store-Stacklet-3daee9?logo=kde&logoColor=white)](https://store.kde.org/p/2380552/)
[![License: GPL-3.0-or-later](https://img.shields.io/github/license/aic0d3r/stacklet?color=blue)](LICENSE)

Auto-tiling for KDE Plasma 6.8+ and Wayland, built on Plasma's native tile system so you get i3-style tiling without leaving Plasma. Kröhnkite replaces Plasma's tiling with its own, and Polonium uses Plasma's tiles, though I found both confusing and fiddly to configure. Stacklet drives Plasma's built-in tiles directly: resizing and `Meta+T` per-desktop layouts keep working, and you control everything from one settings page.

[**Get it on the KDE Store**](https://store.kde.org/p/2380552/) · [Install](#install) · [Layouts](#layouts) · [Shortcuts](#shortcuts) · [Known limits](#known-limits) · [Releases](https://github.com/aic0d3r/stacklet/releases) · [Changelog](CHANGELOG.md)

![Stacklet tiling terminal windows in a master and stack layout on KDE Plasma](docs/screenshot-tiling.png)

> [!TIP]
> ⭐ If Stacklet saves you window shuffling, star the repo at the top right or [rate it on the KDE Store](https://store.kde.org/p/2380552/) so other Plasma users can find it.

## Install

From the KDE Store: open **System Settings > Window Management > KWin Scripts > Get New Scripts**, search for *Stacklet*, install it, and tick its checkbox.

From [Releases](https://github.com/aic0d3r/stacklet/releases), download `stacklet-<version>.kwinscript` and run:

```sh
kpackagetool6 -t KWin/Script -i stacklet-<version>.kwinscript
```

From a git checkout:

```sh
kpackagetool6 -t KWin/Script -i package        # first install
kpackagetool6 -t KWin/Script -u package        # update
./package.sh                                   # build build/stacklet-<version>.kwinscript
```

Enable **Stacklet** under **System Settings > Window Management > KWin Scripts** and click the gear icon to configure layouts and app rules. Settings apply when you close or leave System Settings, and shortcuts work right away. Do not run Stacklet alongside another tiling script such as Kröhnkite or Polonium.

## Layouts

Stacklet includes five layouts, each with a live preview on the settings page. You can pick a starting layout or assign one per screen and virtual desktop, and switch anytime; a lone window always fills the screen.

| Layout | Behavior |
| --- | --- |
| Master and stack | Places the first window on the left or right and stacks the rest beside it |
| Spiral | Gives each new window half of the remaining space |
| Monocle | Fills the screen with one window at a time (`Meta+Shift+M` toggles on/off) |
| Centered master | Keeps the main window centered (default 50% width), even with two windows, with others in side columns; optional stash shrinks side columns to 15% strips of live windows |
| Dwindle | Splits the focused window's tile like Hyprland (side by side when wider than tall, else top and bottom) and returns closed-window space to its split neighbor |

## Features

- Normal windows tile by default ("Tile all apps"), while "Float system apps and utilities" (on by default) floats System Settings, file pickers, password prompts, password managers, calculators, screenshot tools, image viewers, and "Configure ..." dialogs.
- "Float games and media players" (also on by default) keeps Steam, game launchers, Windows `.exe` apps, and video or music players floating; add custom exceptions under "Never tile", or press `Meta+Alt+A` to toggle the focused app without looking up a window class.
- Drag any inner border between tiles to resize; dragged widths stick until you change that width in settings or the desktop has no tiled windows left.
- Spotlight (`Meta+Alt+C`) moves the focused window to the center and pushes all other tiled windows into the stash; press it again to restore the previous layout.
- Scratchpad hides windows and summons them centered over any desktop (default 60% × 60% of the screen), one at a time.
- Portrait monitors rotate the layout 90 degrees (main window on top, stack below) and re-tile when you rotate a screen.
- Pin apps as "always main" (for example, keeping a browser wide beside terminals), and closing a window moves focus to the tile before it.
- Configure main width, side, 1–2 main windows, new-window placement, gaps, drag-to-float behavior, and excluded screens or virtual desktops from the settings page.

![Stacklet settings page in KDE System Settings: layout choice with preview, app list and gaps](docs/screenshot-settings.png)

## Shortcuts

Change any binding in **System Settings > Shortcuts** (search for "Stacklet").

| Key | Action |
| --- | --- |
| `Meta+Shift+Return` | Move focused window to main |
| `Meta+F` | Float or re-tile focused window (also tiles one app-floated window; dragging out floats unless disabled) |
| `Meta+Alt+A` | Toggle tiling for focused window's app and save to settings |
| `Meta+Alt+arrows` | Focus neighboring tile (KWin built-in) |
| `Meta+Alt+Shift+arrows` | Swap with neighboring tile (`Meta+Shift+arrows` with "Use Meta+arrows") |
| `Meta+Alt+]` / `Meta+Alt+[` | Grow or shrink main window by 5% |
| `Meta+Shift+Space` | Cycle layout on this screen and desktop (saved across restarts) |
| `Meta+Alt+H` / `Meta+Alt+V` | Set next new window beside or below focused one (`dwindle`; press again for auto) |
| `Meta+Alt+E` | Flip focused window's split (`dwindle`) |
| `Meta+Shift+M` | Toggle monocle on this screen and desktop |
| `Meta+Alt+.` / `Meta+Alt+,` | Focus next or previous tiled window (cycles in monocle) |
| `Meta+Alt+T` / `Meta+Alt+Shift+T` | Rotate stack forward or backward |
| `Meta+Alt+C` | Toggle Spotlight (focused window centered, rest in stash) |
| `Meta+S` | Show next scratchpad window (hides after the last one) |
| `Meta+Ctrl+S` | Send focused window to scratchpad, or return a shown one |
| Drag window onto another tile | Swap the two windows |

To use Hyprland-style `Meta+arrows` for focus and `Meta+Shift+arrows` for swap, tick **Use Meta+arrows to focus and Meta+Shift+arrows to swap** on the Shortcuts tab in Stacklet's settings. KWin's Quick Tile and Move to Screen bindings hold those keys and a script cannot clear them on its own, so run this once after ticking the box:

```sh
bash ~/.local/share/kwin/scripts/stacklet/contents/stacklet-keys install
```

From a git checkout, run `package/contents/stacklet-keys install`. This adds "Stacklet: use Meta+arrows" and "Stacklet: give Meta+arrows back to KWin" to the app menu and KRunner, or you can run `stacklet-keys` with `on` or `off` (`off` restores only the keys `on` cleared, tracked in `~/.local/state/stacklet/keys`). To do it by hand instead, clear **Quick Tile Window to the Left / Right / Top / Bottom** and **Move Window to Next / Previous Screen** in **System Settings > Shortcuts > System Services > Window Management** (or **Shortcuts > KWin** on older Plasma).

<details>
<summary><h2>Tests</h2></summary>

Check the layout math with:

```sh
node test.js
```

Each integration suite below runs Stacklet inside a private virtual KWin (`tests/common.sh`) with its own D-Bus session, config, data, cache, and state folders so your live session stays untouched. They need `kwin_wayland`, `dbus-run-session`, `qdbus6`, and Python 3 with PyQt6 (`tests/save` also needs Python's `dbus` module).

```sh
tests/stress/run.sh            # or: tests/stress/run.sh spiral
```

Opens and closes several hundred windows per layout and fails if KWin crashes (added after holding windows in a `WeakSet`/`WeakMap` crashed KWin on close).

```sh
tests/layouts/run.sh            # check 2-20 windows across all layouts and portrait mode
```

Prints every window's geometry and fails if any window misses its calculated slot (20 windows in master and stack and centered, 10 in the rest, then 4 on a portrait screen) or if monocle fails to stack. Reproduce a setup with `KWINRC=$'[Script-stacklet]\nlayoutSpiral=true' tests/layouts/run.sh - 5` or pick a screen size with `SIZE=2560x1080`.

```sh
tests/dwindle/run.sh
```

Opens three windows, focuses the first, opens a fourth, and closes the third to verify split targeting and neighbor recovery, then checks dragged inner borders and `Meta+Alt+H`, `Meta+Alt+V`, and `Meta+Alt+E`.

```sh
tests/shortcuts/run.sh         # fire every shortcut and verify key availability
```

Tests all shortcuts across four windows, checks migration from a 1.0.0-style config, and fails if Stacklet makes a failed call to Plasma's shell. Because the test environment includes KWin and service defaults (Spectacle, screen reader) without `plasmashell`, check new bindings against `kglobalshortcutsrc` too.

```sh
tests/dialogs/run.sh           # verify dialogs, About boxes, and tool windows stay floating
```

Tests the app list and "Tile all apps" against normal windows, dialogs (parented/parentless, modal/non-modal), an About box, a tool window, a fixed-size window, and an invisible helper window (hidden from taskbar and switcher, like Xwayland Video Bridge). Also checks that `mpv` tiles when "Float games and media players" is off and floats when it is on.

```sh
tests/activities/run.sh        # verify windows on other Activities leave no gap
```

Starts Plasma's activity service with a second Activity, moves one of three windows there, and checks that the original stack closes up, the moved window tiles alone on its Activity, and switching back restores the layout.

```sh
tests/reload/run.sh            # verify in-place settings reload without restarting Stacklet
```

Floats a window, triggers an unchanged config re-read (Stacklet must stay running so the window stays floating), changes the gap (applies in place), and toggles "Use Meta+arrows" (restarts Stacklet).

```sh
tests/keys/run.sh             # verify stacklet-keys clears and restores only KWin defaults
```

Runs `stacklet-keys` against a private `kglobalaccel` config with "Use Meta+arrows" enabled: `on` clears KWin's Quick Tile and Move to Screen bindings while leaving custom user bindings intact, and `off` restores only what `on` cleared.

```sh
tests/save/run.sh             # verify config persistence through Plasma's shell
```

Starts a `shell.py` stand-in for `plasmashell` after startup and checks that queued layout switches, grown main widths, and `Meta+Alt+A` app changes flush to `kwinrc` on the next window focus and survive a Stacklet restart. Because `shell.py` runs alongside your session's D-Bus-activated services (activities, portals, KDE Connect), run it knowing those services share your real user config.

```sh
tests/desktops/run.sh          # check hidden desktops, stack borders, and dwindle round trips
```

Lays out a hidden desktop across three desktops and sends it a window from another desktop to confirm every window gets its own slot, verifies stack border drag persistence across rotation and "Windows in the main column" changes, and checks dwindle split retention across fullscreen, minimize, and monocle round trips.

```sh
tests/fullscreen/run.sh        # check fullscreen geometry and tile restoration
```

Checks on Xwayland clients that a fullscreen window covers the full screen while sibling windows keep their tiles, then restores every window to its tile.

I test the settings page by hand in a live Plasma session.

</details>

If Stacklet works well on your Plasma desktop, consider [starring the repo](https://github.com/aic0d3r/stacklet) or [rating it on the KDE Store](https://store.kde.org/p/2380552/). You can also [sponsor development on GitHub](https://github.com/sponsors/aic0d3r).

## Known limits

- Stacklet leaves alone windows on all desktops, minimized, maximized, or fullscreen (they re-tile when restored, returning to their tile in dwindle), along with always-on-top windows, browsers' picture-in-picture windows, and helpers hidden from both the taskbar and task switcher (such as Xwayland Video Bridge).
- Parented dialogs, About boxes, tool windows, modal dialogs, and non-resizable windows (including windows where minimum and maximum size match) never tile. A non-modal dialog opened without a parent looks like a normal window on Wayland and tiles (`Meta+F` floats it).
- Settings apply when you close or leave System Settings; toggling "Use Meta+arrows" restarts Stacklet (the only way to unregister shortcuts), which re-tiles `Meta+F` floated windows and brings back hidden scratchpad windows.
- Resizing a tiled window from an outer screen edge (or any edge in monocle) snaps back to the tile on release.
- A window's minimum size widens its column in master and stack and centered master, though a stack can still end up shorter than its windows need.
- Spiral matches master and stack until a fourth window opens.
- Dwindle remembers which window split which until Stacklet restarts; after a restart, it rebuilds splits in layout order with each window splitting the previous one.
- Stacklet replaces the `Meta+T` tile layout on every desktop where it tiles a window, and KWin gives scripts no unload hook to clean them up when you disable Stacklet. To clear leftover tiles, hold `Meta+T` and delete each tile (keeping the full-screen root) on every affected screen and desktop, or delete the `[Tiling]` group from `~/.config/kwinrc` and log out and back in if you have no custom tiles of your own.
- Moving multiple windows to another screen in one batch moves only the first, because Stacklet re-tiles right after the first move and cancels the rest; send them one at a time.
- Layout switches, resized widths, and `Meta+Alt+A` app changes save through `plasmashell` (KWin scripts cannot write their own config), so nothing saves while `plasmashell` is not running. Close the settings page before pressing `Meta+Alt+A` or clicking Apply will overwrite the change, and dragged widths reset once a desktop has no tiled windows left (typically on logout).
- Stacklet minimizes scratchpad windows while hidden, so they stay in the taskbar; restoring one from the taskbar shows it.

## Bugs and ideas

Report bugs in [GitHub Issues](https://github.com/aic0d3r/stacklet/issues/new/choose) and share ideas or questions in [Discussions](https://github.com/aic0d3r/stacklet/discussions). This is a personal project, so replies may take a day or two.

## License

GPL-3.0-or-later. See [LICENSE](LICENSE).
