# Changelog

## 1.6.0

- New: "Hide titlebars" setting on the Behavior tab (Off, Terminals only, or All tiled windows). Removes KWin titlebars while windows are tiled and restores them when a window floats, maximizes, or goes to the scratchpad, or when you turn the setting off. Apps that draw their own titlebar (browsers, GTK apps) keep theirs, and Stacklet remembers which titlebars it hid across reloads.
- Fixed: turning Spotlight (Meta+Alt+C) off restores the previous window order even when Spotlight swapped the focused window into the center.
- Fixed: in dwindle, grow and shrink main window (Meta+Alt+] / Meta+Alt+[) now step from a dragged border instead of jumping to the saved width.
- Fixed: normal windows whose title starts with "Configure" (such as a browser tab) no longer float as if they were "Configure - App" dialogs.

## 1.5.1

- Fixed: changing "Main window width" (and the centered and side column widths) didn't reach a screen that already had windows: every screen laid out twice kept its width as if you had dragged it. Now only a border you really dragged keeps its width. Widths that older versions stored this way are dropped when they match the setting, so the setting applies again.
- Fixed: a tiled window that went fullscreen with another window on its screen could stay the size of its tile, with the gap around it and the panel showing instead of covered, until it left fullscreen. The layout now leaves its tile alone while it is fullscreen and lays the screen out again when the window comes back. Thanks to RixzZ (#3).
- Changed: changing a width on the settings page (main window width, centered main window width, side column width) now also resets the widths you dragged for that layout, so the new width applies on every screen. Thanks to RixzZ (#2).

## 1.5.0

- Changed: settings now apply in place, so windows floated with Meta+F, the scratchpad and dwindle splits survive a settings change. Only "Use Meta+arrows" still restarts Stacklet.
- Changed: on a Plasma older than 6.8 Stacklet now says in the journal why it stops (KWin scripts have no version check).
- Changed: the website and the store listing no longer say that Stacklet tiles terminals only (every normal window tiles since 1.4.0). Known limits now say how to remove the tiles Stacklet leaves behind when you turn it off.
- Fixed: a desktop laid out while not in view (a window sent there, a screen change, startup) could put several windows in one slot and leave others empty.
- Fixed: resizing a tiled window from an outer edge (any edge in monocle, or with Meta+right-drag) floated it; it now goes back to its tile.
- Fixed: in dwindle, a window that went fullscreen, minimized or to another Activity came back in a different place, and monocle or Spotlight forgot the splits. They now keep their tile.
- Fixed: borders dragged inside a stack snapped back on the next re-layout with the same windows (swap, rotate).
- Fixed: a window already fullscreen when Stacklet started was never tiled.
- Fixed: closing a floating or scratchpad window could switch to another desktop to focus its old neighbour.
- Fixed: a window that KWin moved into a tile Stacklet didn't give it stayed there, and could save a wrong dwindle split.
- Fixed: a window moved in from another desktop or screen now goes where "New windows go" says, not by age; one dragged to an empty screen tiles there.
- Fixed: a screen that sleeps or is unplugged keeps its dragged widths and dwindle splits for when it comes back. Saved layouts now follow the monitor rather than the port it's plugged into.
- Fixed: with many windows in spiral or dwindle, the smallest tiles were refused by KWin.
- Fixed: a column narrower than its windows' minimum width (common with the stash) now widens instead of the windows overlapping.
- Fixed: windows that set their parent, class or title after opening are sorted again. Picture-in-picture and keep-above windows float.
- Fixed: an error while laying out one screen no longer stops the others, or removes Stacklet at startup; it is logged to the journal.
- Fixed: stacks of nine or more rows came out wrong (one window in a thin strip over the others, another taking most of the column): KWin's minimum tile size got in the way while the tiles were built. Rows stay equal with 20 windows in a stack.
- Fixed: changing "Windows in the main column" kept the row sizes of the old setting until a window opened or closed on that desktop.
- Fixed: without plasmashell (at login before it starts, or on a session without it) every window focus and every shortcut made a failed D-Bus call and logged a warning in the journal. Stacklet now asks whether plasmashell is running first.
- Fixed: `stacklet-keys` clears a KWin shortcut only while it has exactly Plasma's default keys; before, one with the default key plus a key of your own lost both. `off` now gives back only the keys `on` cleared (it keeps a list in `~/.local/state/stacklet/keys`), not any KWin shortcut without a key. Keys cleared by hand or by 1.4.2 stay cleared: set those again if you want them.

## 1.4.2

- Fixed: settings Stacklet saves through Plasma's shell (including the size conversion from 1.4.1) were lost if plasmashell wasn't running yet at login. They are now sent again until they are stored.
- Fixed: changing a setting while a scratchpad window was shown left it pinned on top of every desktop. Stacklet now hands scratchpad windows back before it restarts.
- Fixed: in dwindle, Meta+Alt+] and Meta+Alt+[ undid inner borders you had dragged.
- Fixed: Meta+Shift+M turned monocle off into the settings layout; it now goes back to the layout you came from (until Stacklet restarts).
- Fixed: `stacklet-keys` no longer clears KWin shortcuts you set yourself, and `off` only restores keys it cleared.
- Changed: the website and the store listing share one set of images (`docs/`).

## 1.4.1

- Changed: on the Shortcuts tab, the "Use Meta+arrows" checkbox and its help now sit at the top, and the focus and swap rows name the Meta+arrows keys too. The README and the tab point to System Settings → Shortcuts (search for "Stacklet").
- Changed: settings page polish. Sizes are set in percent (55 %) instead of fractions (0.55); saved sizes convert on the next start. Clicking a layout preview picks it. Settings that don't apply are grayed out or hidden: the tile list while "Tile all apps" is on, the side column width without the stash, the centered width with it. The Centered settings have their own heading. The Shortcuts tab shows the focus and swap keys that are actually active, bolds every key, and shows the KWin key help only once Meta+arrows is ticked. Shorter layout hints and per-desktop help; American spelling throughout (Behavior, centered).
- New: "Show Stacklet's on-screen messages" (Shortcuts tab, on by default) turns Stacklet's popups off.
- Fixed: the "Stacklet is on" message could come back every time you closed the settings, because a setting Stacklet saves through Plasma's shell was sometimes not written to disk.
- Changed: a shorter description in the KWin Scripts list, so the settings button stays visible.

## 1.4.0

- Changed: "Tile all apps" is now on for new installs, so every normal window tiles. System apps and utilities, games and media players still float (their own checkboxes), and the Apps tab lists what to leave floating. Existing installs keep what they had, except one that skipped 1.2 to 1.3 (upgraded straight from 1.1.x or older) and never touched the setting: it counts as new, so untick "Tile all apps" to go back.
- New: optional "Use Meta+arrows" setting (Shortcuts tab): Meta+arrows focus the neighbouring tile and Meta+Shift+arrows swap, as in Hyprland. KWin's Quick Tile and Move to Screen shortcuts hold those keys; the bundled `stacklet-keys` script frees them (`on`) or gives them back (`off`); `stacklet-keys install` adds both as launchers to the app menu and KRunner. Or clear them by hand in System Settings. Off by default, so Meta+Alt+arrows (focus, KWin's own) and Meta+Alt+Shift+arrows (swap) work as before.

## 1.3.3

- Changed: maximizing a tiled window (button, double-click on the title bar or a tab strip, KWin's shortcut) now really maximizes it, and the others re-tile around the gap. Restoring it puts it back in its tile, in every layout, including dwindle borders you dragged before maximizing. This also ends the brief stretch-then-snap-back flash from 1.3.2. Windows that open already maximized float until restored.

## 1.3.2

- Fixed: dragging the main window wider than 85% (master and stack, spiral) made it jump back to 55% when the next window opened. It now stays at 85%, the largest main size.
- Fixed: after Meta+Alt+A changed an app list, a later change to that list on the settings page could be ignored until the next login.
- Fixed: a screen plugged in after login didn't re-tile when you rotated it to portrait.
- Fixed: with two main windows set, spiral, centered master and dwindle treated the second window as a main one too: "new windows go to the stack top" put them one place lower, and rotating the stack (Meta+Alt+T) skipped that window.
- Fixed: maximizing a tiled window (for example double-clicking a browser's tab strip) took it out of the layout for good, so after unmaximizing it floated and the Stacklet shortcuts ignored it. Only dragging a window out floats it now; anything else puts it straight back in its tile. Monocle (Meta+Shift+M) is the way to fill the screen.

## 1.3.1

- Grow / shrink main window (Meta+Alt+] / Meta+Alt+[) now shows an on-screen message when it can't act: the focused window isn't tiled, the layout is monocle, there's only one window, or the main window is already at its largest or smallest size.
- Fixed: a window you dragged out (so it floated) and then dropped into a tile looked tiled but stayed floating, so the Stacklet shortcuts ignored it. Dropping it into a tile now tiles it again.

## 1.3.0

- New fifth layout, **dwindle** (as in Hyprland): a new window splits the focused window's tile, and a closed window's neighbour takes its space. Pick it on the settings page or with Meta+Shift+Space.
- Split keys for dwindle: Meta+Alt+H / Meta+Alt+V open the next window beside / below the focused one, and Meta+Alt+E flips its split. Borders you drag between dwindle windows stay put.
- Modal dialogs and windows that can't be resized now float in every mode, also when the app opens them without a parent.
- "Tile all apps" floats KeePassXC, Bitwarden, 1Password and Stacklet's own settings page too. Steam, game launchers, Windows (.exe) apps and media players moved to their own checkbox, "Float games and media players" (on by default), so you can tile them and keep system apps floating.
- Fixed: after a window closed, the next window you focused could get focus pulled back to another one.

## 1.2.0

- The Apps tab has two lists: "Tile these apps" and "Never tile". The one "Tile all apps" doesn't use is greyed out. Before, one list meant opposite things depending on the checkbox, so ticking it made your terminals float.
- "Tile all apps" now floats system apps and utilities by default: System Settings, file pickers, prompts, games, viewers, media players and "Configure …" dialogs. Untick "Float system apps and utilities" for the old behaviour.
- Meta+Alt+A saves its change instead of lasting until restart.
- No more turning Stacklet off and on: settings apply when you close or leave System Settings.
- The first start shows a short note on what gets tiled. The Shortcuts tab starts with the five keys to learn first, and the Apps tab explains why a window might not tile.
- Upgrading with "Tile every window" on: your old exclude list moves to "Never tile" on the first start (with plasmashell running).

## 1.1.2

- Fixed an empty tile taken by an invisible helper window (such as Xwayland Video Bridge): windows hidden from both the taskbar and the task switcher are no longer tiled.
- New setting under Behaviour: turn off "Dragging a window out of its tile floats it" and a dragged window snaps back when you let go; dropping it on another tile still swaps them, and Meta+F still floats it.

## 1.1.1

- Fixed an empty gap in the layout when a window was on another Activity: Stacklet now only tiles windows on the current Activity and re-tiles when you switch.

## 1.1.0

- New centered master layout (main window in the middle, optional narrow stash columns at the sides), in the layout cycle and per desktop as "centered".
- Spotlight (Meta+Alt+C): the focused window in the centre, the rest in the stash; press again to go back.
- Scratchpad: Meta+Ctrl+S hides a window, Meta+S shows the next one centred on top or hides it.
- Smart gaps also apply in monocle. Layouts switched by shortcut and dragged widths are usually kept after a restart.
- Settings page: bold section headings, smaller help text.

## 1.0.1

- Fixed two shortcut clashes: "tile / untile this app" (was Meta+Shift+A, Plasma's "previous activity") is now Meta+Alt+A, and "rotate the stack" (was Meta+Alt+R, Spectacle's "Record Screen") is now Meta+Alt+T and Meta+Alt+Shift+T. Upgrading from 1.0.0 picks up the new keys; if you changed these two shortcuts yourself, set them again.

## 1.0.0

- First public release: master and stack, spiral and monocle layouts with previews; app list or tile-everything; always-main apps; gaps with smart gaps; portrait screens; per-desktop layouts; screens and desktops where tiling is off; drag to swap; keyboard resize, rotate, focus and swap; focus after close; a stress test that runs the script in a private virtual KWin.
