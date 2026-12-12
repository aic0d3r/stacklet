# KDE Store listing

Everything to paste into the store form, plus the files to upload.

## Files to upload

- **File:** the newest `build/stacklet-<version>.kwinscript` (`./package.sh` builds it)
- **Screenshots:** `docs/screenshot-tiling.png`, `docs/screenshot-settings.png`
- **Icon / logo:** `store/logo-256.png` (source: `docs/logo.svg`)
- **GitHub social preview:** `docs/social-preview.png` (Settings → Social preview)

## Category

Linux/Unix Desktops → Window Managers → KWin → **KWin scripts** (Plasma 6 section).

## Name

Stacklet

## Summary (one line)

Tiling window manager for KDE Plasma 6: auto-tile your windows on Plasma's own tiles with master and stack, spiral, dwindle, monocle or centered master, plus a scratchpad.

## Description (plain text only: the store mangles BBCode lists)

Stacklet is a tiling window manager script for KDE Plasma 6 (a KWin script). Every normal window tiles by default; system apps, games and media players stay floating, or you tile only the apps you choose. It drives Plasma's native tiles, so resizing, Meta+T layouts and per-desktop tile layouts keep working.

Five layouts, with a preview when you pick one:

• Master and stack: a main window, the rest stacked beside it. Good for 2 to 4 terminals.

• Spiral: each new window takes half of the space left. Good for many terminals on a big screen.

• Monocle: one window fills the area, cycle through the others. Good for small screens, or one job per desktop.

• Centered master: the main window in the middle, the others in columns on both sides. Good for wide screens. Optionally the side columns become a narrow stash of small, live windows.

• Dwindle, as in Hyprland: a new window splits the focused window's tile, side by side or top and bottom by the tile's shape. Meta+Alt+H / Meta+Alt+V pick the direction for the next window, Meta+Alt+E flips a split, and borders you drag stay put.

More

• Every normal window tiles by default. System apps, password managers, file pickers and "Configure" dialogs stay floating, and so do games and media players (each its own checkbox). Add your own apps to "Never tile".

• Dialogs, modal windows and windows that can't be resized always float.

• Pin an app as "always main", so a browser or editor stays big with terminals beside it.

• Portrait screens get the layout turned 90 degrees, and it re-tiles when you rotate.

• Gaps, with no gap around a lone window. Drag the border between tiles to resize. Dragging a window out floats it, or snaps it back if you turn that off.

• Per-screen and per-desktop layouts, and screens or desktops where tiling stays off. A layout switched by shortcut is usually kept after a restart.

• Spotlight: the focused window in the centre, every other window in the stash. Press again to go back.

• Scratchpad: hide windows and call them up centred over any desktop, one at a time.

Shortcuts (all changeable in System Settings → Shortcuts → KWin)

• Meta+Shift+Return: make the focused window main

• Meta+F: float or re-tile the focused window

• Meta+Shift+Space: switch layout

• Meta+Alt+H / Meta+Alt+V: dwindle, next window opens beside / below the focused one

• Meta+Alt+E: dwindle, flip the focused window's split

• Meta+Shift+M: monocle on / off

• Meta+Alt+. / Meta+Alt+,: focus next / previous window

• Meta+Alt+Shift+arrows: swap with a neighbour (optional setting: Meta+arrows focus, Meta+Shift+arrows swap)

• Meta+Alt+] / Meta+Alt+[: grow / shrink the main window

• Meta+Alt+T: rotate the stack

• Meta+Alt+C: spotlight on / off

• Meta+S: show the next scratchpad window, or hide it

• Meta+Ctrl+S: send to the scratchpad (on a shown one: put it back)

• Meta+Alt+A: tile or untile this app (saved), and show its window class

• Drag onto another tile: swap the two

Install, then enable Stacklet under System Settings → Window Management → KWin Scripts. Settings are behind the gear icon there; they apply when you close or leave System Settings.

Do not run it together with another tiling script (Kröhnkite, Polonium, ...).

Requires Plasma 6.8 or later. GPL-3.0-or-later.
Source and bug reports: https://github.com/aic0d3r/stacklet

## Tags

tiling, tiling window manager, window management, kwin script, plasma 6, terminals, i3, productivity

## Changelog 1.6.0

New "Hide titlebars" setting on the Behavior tab (Off, Terminals only, or All tiled windows): removes KWin titlebars while windows are tiled and restores them when a window floats, maximizes, or goes to the scratchpad, or when you turn the setting off (remembered across reloads). Fixes: Spotlight (Meta+Alt+C) restores the previous window order when turned off; in dwindle, Meta+Alt+] and Meta+Alt+[ step from a dragged border instead of jumping to the saved width; normal windows whose title starts with "Configure" no longer float as system dialogs.

## Changelog 1.5.1

Fixed: a tiled window that went fullscreen with another window on its screen could stay the size of its tile — the gap around it, the panel showing instead of covered — until it left fullscreen; its tile is now left alone while it is fullscreen, and the screen is laid out again when it comes back. Changing "Main window width" (and the centered and side column widths) now reaches screens that already had windows instead of keeping a dragged width; changing a width on the settings page also resets the widths you dragged for that layout, so the new width applies on every screen. Thanks to RixzZ.

## Changelog 1.5.0

Settings now apply in place: windows floated with Meta+F, the scratchpad and dwindle splits survive a settings change (only "Use Meta+arrows" still restarts Stacklet). Many layout fixes: a desktop laid out while not in view no longer stacks several windows in one slot; resizing a tiled window from an outer edge returns it to its tile; windows that go fullscreen, minimized or to another Activity keep their tile in dwindle, monocle and Spotlight; stacks of nine or more rows stay equal; dragged widths and dwindle splits survive a sleeping or unplugged monitor; an error on one screen no longer stops the others. `stacklet-keys off` now gives back only the keys `on` cleared.

## Changelog 1.4.2

Fixed settings Stacklet saves through Plasma's shell (including the size conversion from 1.4.1) being lost when plasmashell wasn't running yet at login: they are now sent again until they are stored. A scratchpad window shown while you changed a setting no longer stays pinned on top of every desktop. In dwindle, grow and shrink main window no longer undo inner borders you dragged. Monocle off goes back to the layout you came from. `stacklet-keys` no longer clears KWin shortcuts you set yourself. The website and the store listing share one set of images.

## Changelog 1.4.1

A tidier settings page: sizes in percent, click a layout preview to pick it, settings that don't apply are grayed out or hidden, and the Shortcuts tab shows the keys that are actually active. New option to turn Stacklet's on-screen messages off. Fixed the "Stacklet is on" message coming back every time you closed the settings.

## Changelog 1.4.0

Tile all apps is now on for new installs: every normal window tiles, while system apps, password managers, games and media players stay floating. Existing installs keep their setting. New optional setting: Meta+arrows focus and Meta+Shift+arrows swap, as in Hyprland.

## Changelog 1.3.3

Maximizing a tiled window now really maximizes it: the others re-tile around the gap, and restoring it puts it back in its own tile in every layout. No more brief stretch and snap-back. Windows that open already maximized float until restored.

## Changelog 1.3.2

Bug fixes. Maximizing a tiled window (for example double-clicking a browser's tab strip) no longer takes it out of the layout for good. A main window dragged wider than 85% stays at 85% instead of jumping back to 55%. A settings-page change to an app list right after Meta+Alt+A is no longer ignored. Screens plugged in after login re-tile when rotated. With two main windows set, spiral, centered master and dwindle no longer treat the second window as a main one.

## Changelog 1.3.1

Fixed a window you dragged out and then dropped into a tile: it looked tiled but stayed floating, so the shortcuts ignored it. Grow / shrink main window now says why when it can't act (window not tiled, monocle, one window, or already at its limit).

## Changelog 1.3.0

New dwindle layout (as in Hyprland): a new window splits the focused window's tile, and a closed window's neighbour takes its space. Meta+Alt+H / Meta+Alt+V pick whether the next window opens beside or below the focused one, Meta+Alt+E flips a split, and dragged borders stay put. Modal dialogs and windows that can't be resized now float in every mode. "Tile all apps" also floats KeePassXC, Bitwarden and 1Password; games, launchers and media players have their own checkbox, "Float games and media players". Fixed focus being pulled back to another window after a window closed.

## Changelog 1.2.0

The Apps tab has two lists, "Tile these apps" and "Never tile". "Tile all apps" floats system apps and utilities by default. Meta+Alt+A saves its change. Settings apply when you close or leave System Settings, no more turning Stacklet off and on. A short note on first start, and the Shortcuts tab starts with the five keys to learn first.

## Changelog 1.1.2

Fixed an empty tile taken by an invisible helper window (such as Xwayland Video Bridge): windows hidden from both the taskbar and the task switcher are no longer tiled. New setting under Behaviour: turn off "Dragging a window out of its tile floats it" and a dragged window snaps back when you let go; dropping it on another tile still swaps them, and Meta+F still floats it.

## Changelog 1.1.1

Fixed an empty gap in the layout when a window was on another Activity: Stacklet now only tiles windows on the current Activity and re-tiles when you switch.

## Changelog 1.1.0

New centered master layout (main window in the middle, optional narrow stash columns at the sides), in the layout cycle and per desktop as "centered". Spotlight (Meta+Alt+C): the focused window in the centre, the rest in the stash; press again to go back. Scratchpad: Meta+Ctrl+S hides a window, Meta+S shows the next one centred on top or hides it. Smart gaps also apply in monocle. Layouts switched by shortcut and dragged widths are usually kept after a restart. Settings page: bold section headings, smaller help text.

## Changelog 1.0.1

Fixed two shortcut clashes: "tile / untile this app" (was Meta+Shift+A, Plasma's "previous activity") is now Meta+Alt+A, and "rotate the stack" (was Meta+Alt+R, Spectacle's "Record Screen") is now Meta+Alt+T and Meta+Alt+Shift+T. Upgrading from 1.0.0 picks up the new keys; if you changed these two shortcuts yourself, set them again.

## Changelog 1.0.0

First public release: master and stack, spiral and monocle layouts with previews; app list or
tile-everything; always-main apps; gaps with smart gaps; portrait screens; per-desktop layouts;
screens and desktops where tiling is off; drag to swap; keyboard resize, rotate, focus and swap;
focus after close; a stress test that runs the script in a private virtual KWin.

## Before uploading

- Upload the `.kwinscript` file, not a zip of the repository.
- Repository: https://github.com/aic0d3r/stacklet (set as `Website` in `metadata.json`).
