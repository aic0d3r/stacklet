// Stacklet: auto-tiling on Plasma's native tiles (master and stack, spiral, monocle, centered, dwindle).
// Tiles every normal window, or only the listed apps; the rest float. Layout per (screen, virtual desktop).

const HORIZONTAL = 1, VERTICAL = 2; // KWin::Tile::LayoutDirection

// Target rects (relative to the screen, 0..1) for n windows: `main` windows stacked in one column,
// the rest in the other. `mirror` puts the main column on the right. `portrait` turns the layout
// 90°: main row on top (bottom if mirrored), the rest side by side below.
function slotRects(n, ratio, main = 1, mirror = false, portrait = false) {
    if (n <= 1) return [{ x: 0, y: 0, width: 1, height: 1 }];
    const m = Math.max(1, Math.min(main, n - 1)), k = n - m;
    const rects = [];
    for (let i = 0; i < m; i++) rects.push({ x: 0, y: i / m, width: ratio, height: 1 / m });
    for (let i = 0; i < k; i++) rects.push({ x: ratio, y: i / k, width: 1 - ratio, height: 1 / k });
    return orient(rects, mirror, portrait);
}

// landscape rects -> mirrored left/right, then turned 90° for portrait screens
function orient(rects, mirror, portrait) {
    const flipped = mirror ? rects.map(r => ({ x: 1 - r.x - r.width, y: r.y, width: r.width, height: r.height })) : rects;
    return portrait ? flipped.map(r => ({ x: r.y, y: r.x, width: r.height, height: r.width })) : flipped;
}

// Spiral (dwindle): window 1 takes `ratio` of the screen, each next window takes half of what is
// left, turning left, top, right, bottom in turn; the last window gets the remainder.
function spiralRects(n, ratio, mirror = false, portrait = false) {
    const out = [];
    let x = 0, y = 0, w = 1, h = 1;
    for (let i = 0; i < n - 1; i++) {
        const r = i === 0 ? ratio : 0.5;
        switch (i % 4) {
            case 0: out.push({ x, y, width: w * r, height: h }); x += w * r; w *= 1 - r; break;
            case 1: out.push({ x, y, width: w, height: h * r }); y += h * r; h *= 1 - r; break;
            case 2: out.push({ x: x + w * (1 - r), y, width: w * r, height: h }); w *= 1 - r; break;
            default: out.push({ x, y: y + h * (1 - r), width: w, height: h * r }); h *= 1 - r;
        }
    }
    out.push({ x, y, width: w, height: h });
    return orient(out, mirror, portrait);
}

// Dwindle (as in Hyprland and bspwm): the windows are leaves of a binary tree; a node is a window or
// {kids: [a, b], ratio?, dir?}, dir being a split direction the user pinned (else it follows the tile's shape).
// A new window splits the tile of the window before it in `wins` (the focused one when it opened, see place);
// a closed window's sibling takes its space. Leaves get relabelled with `wins` in order, so swaps still work.
// dirOf(new window) -> a direction picked for its split beforehand, or undefined.
function dwindleSync(tree, wins, dirOf = () => undefined) {
    const node = (n, kids) => Object.assign({}, n, { kids }); // keeps the split's ratio
    const prune = n => !n ? null : !n.kids ? (wins.includes(n) ? n : null) :
        (([a, b]) => a && b ? node(n, [a, b]) : a || b)(n.kids.map(prune));
    const leaves = n => !n ? [] : n.kids ? [...leaves(n.kids[0]), ...leaves(n.kids[1])] : [n];
    const put = (n, at, r) => n === at ? r : n.kids ? node(n, n.kids.map(x => put(x, at, r))) : n;
    tree = prune(tree);
    wins.forEach((w, i) => {
        const have = leaves(tree);
        if (have.includes(w)) return;
        const before = wins.slice(0, i).reverse().find(x => have.includes(x));
        const after = wins.slice(i + 1).find(x => have.includes(x));
        const dir = dirOf(w), split = kids => dir ? { kids, dir } : { kids };
        tree = before ? put(tree, before, split([before, w])) : after ? put(tree, after, split([w, after])) : w;
    });
    let i = 0;
    const relabel = n => !n ? null : n.kids ? node(n, n.kids.map(relabel)) : wins[i++];
    return relabel(tree);
}

// Read every split's ratio back from where its windows sit now, so a border the user dragged sticks.
// rectOf(window) -> its tile's rect, or null; a split with a window that has no tile keeps its old ratio.
function dwindleRatios(tree, rectOf) {
    const union = (a, b) => a && b && { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y),
        width: Math.max(a.x + a.width, b.x + b.width) - Math.min(a.x, b.x), height: Math.max(a.y + a.height, b.y + b.height) - Math.min(a.y, b.y) };
    const walk = n => {
        if (!n.kids) return { n, r: rectOf(n) };
        const [a, b] = n.kids.map(walk), r = union(a.r, b.r), out = Object.assign({}, n, { kids: [a.n, b.n] });
        if (r && r.width > 0 && r.height > 0) {
            const side = Math.abs(a.r.height - r.height) < 1e-3; // first half spans the full height: side by side
            out.ratio = Math.min(0.9, Math.max(0.1, side ? a.r.width / r.width : a.r.height / r.height));
        }
        return { n: out, r };
    };
    return tree && walk(tree).n;
}

// Leaf rects in leaf order, plus the direction of each split in depth-first order. Each split goes side by side
// when its tile is wider than tall (`aspect` = screen width / height), else top and bottom. The root split takes
// `ratio`, the others their own (default half). `mirror` flips along the root split, so the first window's side moves.
function dwindleRects(tree, ratio, aspect, mirror = false) {
    const rects = [], splits = [], nodes = [];
    (function walk(n, r, f) {
        if (!n.kids) { rects.push(r); return; }
        const side = n.dir ? n.dir === HORIZONTAL : r.width * aspect >= r.height;
        splits.push(side ? HORIZONTAL : VERTICAL);
        nodes.push(n);
        const [a, b] = n.kids, own = k => k.ratio || 0.5;
        walk(a, side ? { x: r.x, y: r.y, width: r.width * f, height: r.height } : { x: r.x, y: r.y, width: r.width, height: r.height * f }, own(a));
        walk(b, side ? { x: r.x + r.width * f, y: r.y, width: r.width * (1 - f), height: r.height }
            : { x: r.x, y: r.y + r.height * f, width: r.width, height: r.height * (1 - f) }, own(b));
    })(tree, { x: 0, y: 0, width: 1, height: 1 }, ratio);
    if (!mirror || !splits.length) return { rects, splits, nodes };
    const flip = splits[0] === HORIZONTAL ? r => Object.assign({}, r, { x: 1 - r.x - r.width }) : r => Object.assign({}, r, { y: 1 - r.y - r.height });
    return { rects: rects.map(flip), splits, nodes };
}

// Pin the split that holds `win` to the other direction (i3's toggle split). Changes `tree` in place; false if
// `win` has no split (a lone window).
function dwindleFlip(tree, win, ratio, aspect) {
    const { splits, nodes } = dwindleRects(tree, ratio, aspect), i = nodes.findIndex(n => n.kids.includes(win));
    if (i < 0) return false;
    nodes[i].dir = splits[i] === HORIZONTAL ? VERTICAL : HORIZONTAL;
    return true;
}

// Centered master: main window in the middle at width `centre`, the stack alternating right and left
// (left first if mirrored), each side top to bottom. Portrait screens get master and stack turned 90°.
function centeredRects(n, centre, mirror = false, portrait = false) {
    if (portrait || n <= 1) return slotRects(n, centre, 1, mirror, portrait);
    const s = (1 - centre) / 2, k = n - 1, kr = Math.ceil(k / 2), kl = k - kr;
    const rects = [{ x: s, y: 0, width: centre, height: 1 }];
    for (let j = 0; j < k; j++) {
        const right = j % 2 === 0, count = right ? kr : kl;
        rects.push({ x: right ? s + centre : 0, y: (j >> 1) / count, width: s, height: 1 / count });
    }
    return orient(rects, mirror, false);
}

// Sizes are saved in percent (55) since 1.4.1, as a fraction (0.55) before; minimums are >= 5%, so <= 1 is a fraction.
function percentRatio(v) {
    const n = Number(v);
    return n > 1 ? n / 100 : n;
}

// Sizes still saved as fractions (up to 1.4.0), rewritten in percent so the settings page shows them. read(key, default)
function fractionSizes(read) {
    const out = {};
    for (const k of ["masterRatio", "centerRatio", "stashWidth", "scratchWidth", "scratchHeight"]) {
        const n = Number(read(k, ""));
        if (n > 0 && n <= 1) out[k] = String(Math.round(n * 100));
    }
    return out;
}

function clampRatio(r, lo = 0.15, hi = 0.85, d = 0.55) {
    r = Number(r);
    return r >= lo && r <= hi ? r : d;
}

// Index of the rect nearest to rects[i] in direction dir ("left"|"right"|"up"|"down"), or -1.
function pickNeighbor(rects, i, dir) {
    const c = r => ({ x: r.x + r.width / 2, y: r.y + r.height / 2 });
    const a = c(rects[i]);
    let best = -1, bestScore = Infinity;
    rects.forEach((r, j) => {
        if (j === i) return;
        const b = c(r), dx = b.x - a.x, dy = b.y - a.y;
        const along = { left: -dx, right: dx, up: -dy, down: dy }[dir];
        if (along <= 0) return;
        const score = along + 2 * Math.abs(dir === "left" || dir === "right" ? dy : dx); // prefer straight neighbours
        if (score < bestScore) { bestScore = score; best = j; }
    });
    return best;
}

// Swap two entries of order; rotate the `stack` windows one step inside the slots they hold in order.
function swapOrder(order, a, b) { [order[a], order[b]] = [order[b], order[a]]; }
function rotateOrder(order, stack, dir) {
    placeInSlots(order, dir > 0 ? [...stack.slice(1), stack[0]] : [stack[stack.length - 1], ...stack.slice(0, -1)]);
}
// Put `wins` (those still in order) into the slots they hold in order, in the sequence given.
function placeInSlots(order, wins) {
    const keep = wins.filter(x => order.includes(x));
    const slots = keep.map(x => order.indexOf(x)).sort((a, b) => a - b);
    keep.forEach((x, i) => { order[slots[i]] = x; });
}

const TERMINALS = "kitty,org.kde.konsole,Alacritty,com.mitchellh.ghostty,foot,org.wezfurlong.wezterm";
const list = s => String(s).split(",").map(x => x.trim().toLowerCase()).filter(Boolean);
// "Float system apps and utilities" in tile-all mode. `x*` matches a prefix, `*x` a suffix.
const SYSTEM_FLOAT = list(
    "systemsettings,kcmshell6,org.kde.kcmshell6,kcm_*,org.kde.kinfocenter,org.kde.partitionmanager,org.kde.discover,org.kde.kwalletmanager," +
    "org.kde.kmenuedit,pavucontrol,org.pulseaudio.pavucontrol,nm-connection-editor,blueman-manager," + // settings & system
    "xdg-desktop-portal-kde,org.freedesktop.impl.portal.desktop.kde,xdg-desktop-portal-gtk,xdg-desktop-portal-gnome," +
    "org.kde.polkit-kde-authentication-agent-1,polkit-kde-authentication-agent-1,pinentry*,gcr-prompter," +
    "org.kde.ksecretd,kwalletd6,kwalletd5," + // portals & prompts
    "org.keepassxc.keepassxc,keepassxc,bitwarden,com.bitwarden.desktop,1password," + // password managers
    "org.kde.kcalc,org.kde.kalk,org.kde.spectacle,org.kde.kcolorchooser,org.kde.kruler,org.kde.kcharselect,org.kde.kdeconnect.*," +
    "org.kde.ark,org.kde.gwenview,org.gnome.loupe,eog,qimgv,feh,imv"); // viewers & small tools
// "Float games and media": a matter of taste, so its own switch
const GAMES_MEDIA = list(
    "steam,steam_app_*,steamwebhelper,net.lutris.lutris,lutris,heroic,com.heroicgameslauncher.hgl,com.usebottles.bottles," +
    "*.exe,wine," + // games & launchers
    "mpv,vlc,org.kde.haruna,io.github.celluloid_player.celluloid,spotify,org.kde.elisa,strawberry"); // media
const SYSTEM_TITLE = /^(configure\s+[—–-]\s+[^—–-]+$|settings$|preferences$)/i; // parentless "Configure — App" dialogs
const PIP_TITLE = /^picture[- ]in[- ]picture$/i; // browsers' video popouts: plain toplevels, always float
const matches = (l, c) => l.some(p => p.endsWith("*") ? c.startsWith(p.slice(0, -1)) : p.startsWith("*") ? c.endsWith(p.slice(1)) : p === c);
// Should a window of class `c` titled `title` tile? o: {tileAll, system, media, tileClasses, floatClasses, tileAnyway}
function appTiles(c, title, o) {
    if (PIP_TITLE.test(title)) return false;
    if (!o.tileAll) return matches(o.tileClasses, c);
    if (matches(o.floatClasses, c)) return false;
    if (o.tileAnyway.includes(c)) return true; // Meta+Alt+A over the built-in list
    return !(o.system && (matches(SYSTEM_FLOAT, c) || SYSTEM_TITLE.test(title))) && !(o.media && matches(GAMES_MEDIA, c));
}
// Meta+Alt+A: flip `c` and return the list entries that change. Tile-all edits floatClasses and the
// hidden tileAnyway list (to beat the built-in list), otherwise tileClasses.
function toggleApp(c, title, o) {
    const tiled = !appTiles(c, title, o), drop = l => l.filter(x => x !== c);
    if (!o.tileAll) return { tiled, lists: { tileClasses: tiled ? [...o.tileClasses, c] : drop(o.tileClasses) } };
    const n = { floatClasses: drop(o.floatClasses), tileAnyway: drop(o.tileAnyway) };
    if (tiled !== appTiles(c, title, Object.assign({}, o, n))) (tiled ? n.tileAnyway : n.floatClasses).push(c);
    return { tiled, lists: n };
}
// Up to 1.1.x one list was the exclude list in tile-all mode. Move it to floatClasses once (`done` marks it).
// Skipped once floatClasses was edited: at login plasmashell may not be up yet, so this can run again.
function migrateApps(done, tileAll, tileRaw, floatRaw = "") {
    if (done) return null;
    const out = { appListsV2: "true" };
    if (tileAll && list(tileRaw).join() !== list(TERMINALS).join() && !list(floatRaw).length) Object.assign(out, { floatClasses: list(tileRaw).join(","), tileClasses: TERMINALS });
    return out;
}

// Restart check when KWin re-reads its config. seen: key -> [default, value in kwinrc, values we sent since...];
// any of those is no change. read(key, default) -> the value now.
function settingsChanged(seen, read) {
    return Object.keys(seen).some(k => !seen[k].slice(1).includes(String(read(k, seen[k][0]))));
}
// plasmashell stored `v` for `k`: the values before it are no longer in kwinrc, so they count as a change again
function confirmWrite(seen, k, v) {
    const l = seen[k];
    if (l && l.indexOf(v, 1) > 1) l.splice(1, l.indexOf(v, 1) - 1);
}

// Main size moved just enough that no column is narrower than its widest window's minimum (fractions of the
// screen), unchanged if both can't fit. sides: columns sharing what's left (centered: 2).
function fitMain(ratio, mainMin, sideMin, sides = 1) {
    const hi = 1 - sides * sideMin;
    return mainMin > hi ? ratio : Math.min(hi, Math.max(mainMin, ratio));
}

// Main size as laid out in root's tiles, or undefined if the layout isn't ours. Not clamped: the caller caps it.
function draggedRatio(root, portrait, kind = "m", mirror = false) {
    if (kind !== "m" && !portrait) // centered: three columns, main in the middle
        return root.tiles.length === 3 && root.layoutDirection === HORIZONTAL ? root.tiles[1].relativeGeometry.width : undefined;
    if (root.tiles.length !== 2 || root.layoutDirection !== (portrait ? VERTICAL : HORIZONTAL)) return undefined;
    const g = root.tiles[mirror ? 1 : 0].relativeGeometry;
    return portrait ? g.height : g.width;
}

// A main size read back from the tiles, if the user moved it off the `laid` one we set; KWin hands ours back unchanged.
// Without this every screen laid out twice saved its width as dragged, and a new "Main window width" reached none of them.
function movedRatio(live, laid) {
    return live && !(laid && Math.abs(live - laid) < 0.01) ? live : undefined;
}

// A width setting changed from `was` to `now` (WIDTHS): drop the widths dragged for that kind, so the new one applies everywhere.
function dropChangedWidths(ratios, was, now) {
    for (const k in ratios) {
        for (const kind in ratios[k]) if (was[kind] && now[kind] && was[kind][0] !== now[kind][0]) delete ratios[k][kind];
        if (!Object.keys(ratios[k]).length) delete ratios[k];
    }
}

// Hide titlebars on `tiled` windows when `hide` is on, remembering which ones we changed so we never add a titlebar to a
// window that had none, and restore them when a window leaves tiling or the setting turns off.
function syncBorders(tiled, borderless, hide) {
    const keep = hide ? new Set(tiled) : null;
    // snapshot before deleting: QJSEngine's Set iterator skips entries when deleted in place
    for (const w of [...borderless]) if (!keep || !keep.has(w)) {
        if (!w.deleted && w.fullScreen && hide) continue; // fullscreen already has no border; wait for exit
        if (!w.deleted) w.noBorder = false;
        borderless.delete(w);
    }
    if (!hide) return;
    for (const w of tiled) if (!w.deleted && !w.noBorder) {
        w.noBorder = true;
        borderless.add(w);
    }
}

if (typeof module !== "undefined") module.exports = { slotRects, spiralRects, dwindleSync, dwindleRatios, dwindleRects, dwindleFlip, centeredRects, clampRatio, percentRatio, fractionSizes, pickNeighbor, swapOrder, rotateOrder, placeInSlots, appTiles, toggleApp, migrateApps, settingsChanged, confirmWrite, draggedRatio, movedRatio, dropChangedWidths, fitMain, syncBorders, list, TERMINALS }; // node self-test

const kwinRead = typeof readConfig !== "undefined" ? readConfig : null;
if (typeof workspace !== "undefined") {
    // KWin reads no minimum version for scripts: on an older Plasma (no readConfig, no rootTile) say why we stop
    if (!kwinRead || !workspace.rootTile) throw new Error("Stacklet needs KDE Plasma 6.8 or later: this KWin has no " + (kwinRead ? "workspace.rootTile" : "readConfig"));
    // Every setting read at start, to restart when one changes (see settingsChanged)
    const seen = {};
    const readConfig = (k, d) => { const v = kwinRead(k, d); seen[k] = [d, String(v)]; return v; };
    const flag = (k, d = false) => String(readConfig(k, d)) === "true";
    // Tile all apps is on for new installs. appListsV2 is set on the first run of 1.2+, so an install without it is new;
    // older installs that never touched the setting keep false, and get it written so the settings page agrees.
    const tileAllUnset = String(kwinRead("tileAll", "unset")) === "unset";
    // KWin 6.8 scripts can read their config but have no writeConfig; Plasma's desktop scripting can write it.
    // plasmashell's method, but only while plasmashell runs (at login it can start after KWin): a call to a name without an
    // owner fails, and KWin logs a warning for each one
    const shellCall = (path, iface, method, ...args) => callDBus("org.freedesktop.DBus", "/org/freedesktop/DBus", "org.freedesktop.DBus",
        "NameHasOwner", "org.kde.plasmashell", owned => { if (owned) callDBus("org.kde.plasmashell", path, iface, method, ...args); });
    // Writes plasmashell hasn't confirmed yet: sent again on the next window focus.
    const pending = {};
    const sendWrites = () => {
        const sent = Object.assign({}, pending);
        if (!Object.keys(sent).length) return;
        shellCall("/PlasmaShell", "org.kde.PlasmaShell", "evaluateScript",
        "const c = ConfigFile('kwinrc', 'Script-stacklet');" +
        // write "" first: plasmashell caches kwinrc and skips a value equal to its stale copy, even if the file lost it
        Object.keys(sent).map(k => "c.writeEntry(" + JSON.stringify(k) + ", ''); c.writeEntry(" + JSON.stringify(k) + ", " + JSON.stringify(sent[k]) + ");").join(""),
        () => { // called on success only
            for (const k in sent) { confirmWrite(seen, k, String(sent[k])); if (pending[k] === sent[k]) delete pending[k]; }
        });
    };
    const writeConfig = entries => {
        // our own writes are no reason to restart, whether plasmashell stored them yet or not
        for (const k in entries) { if (seen[k]) seen[k].push(String(entries[k])); pending[k] = entries[k]; }
        sendWrites();
    };
    const TILE = 0, SPIRAL = 1, MONOCLE = 2, CENTERED = 3, DWINDLE = 4; // saved by number: append only
    const LAYOUT_LABELS = ["master and stack", "spiral", "monocle", "centered master", "dwindle"];
    const layoutNames = { master: TILE, tile: TILE, spiral: SPIRAL, dwindle: DWINDLE, monocle: MONOCLE, centered: CENTERED, center: CENTERED, centre: CENTERED };
    // Settings. Read again in place when the settings page changes them, so floated windows, the scratchpad
    // and dwindle trees survive (see options.configChanged).
    const apps = {};
    let defaultRatio, mirror, mainCount, newWindow, gap, smartGaps, mainClasses, focusAfterClose, dragFloats, hideTitlebars, offScreens, offDesktops,
        layoutDefault, stashDefault, stashSide, WIDTHS, scratchSize, desktopLayouts, showOsd;
    function loadSettings() {
        Object.assign(apps, { tileAll: flag("tileAll", !flag("appListsV2")), system: flag("floatSystem", true), media: flag("floatMedia", true),
            tileClasses: list(readConfig("tileClasses", TERMINALS)), floatClasses: list(readConfig("floatClasses", "")), tileAnyway: list(readConfig("tileAnyway", "")) });
        // string defaults: a typed default would make KWin drop a value saved in the other format
        defaultRatio = clampRatio(percentRatio(readConfig("masterRatio", "55")));
        mirror = Number(readConfig("mainSide", 0)) === 1;
        mainCount = Math.max(1, Math.min(2, Number(readConfig("maxMain", 1)) || 1));
        newWindow = Number(readConfig("newWindow", 0)); // 0 stack bottom, 1 stack top, 2 becomes main
        gap = Math.max(0, Number(readConfig("gap", 0)) || 0);
        smartGaps = flag("smartGaps", true); // no gap around a lone window
        mainClasses = list(readConfig("mainClasses", "")); // apps that always take the main slot
        focusAfterClose = flag("focusAfterClose", true);
        dragFloats = flag("dragFloats", true);
        const hb = readConfig("hideTitlebars", 0);
        hideTitlebars = String(hb) === "true" ? 2 : Math.max(0, Math.min(2, Number(hb) || 0)); // 0 off, 1 terminals, 2 all
        offScreens = list(readConfig("disabledScreens", ""));
        offDesktops = list(readConfig("disabledDesktops", ""));
        layoutDefault = flag("layoutDwindle") ? DWINDLE : flag("layoutCentered") ? CENTERED : flag("layoutMonocle") ? MONOCLE : flag("layoutSpiral") ? SPIRAL : TILE;
        stashDefault = flag("stash"); // centered master starts with narrow side columns
        stashSide = clampRatio(percentRatio(readConfig("stashWidth", "15")), 0.05, 0.3, 0.15);
        // main width per kind of layout: m = master/spiral, c = centered, s = centered with stash
        WIDTHS = {
            m: [defaultRatio, 0.15, 0.85],
            c: [clampRatio(percentRatio(readConfig("centerRatio", "50")), 0.15, 0.85, 0.5), 0.15, 0.85],
            s: [1 - 2 * stashSide, 0.4, 0.9],
        };
        scratchSize = ["scratchWidth", "scratchHeight"].map(k => clampRatio(percentRatio(readConfig(k, "60")), 0.2, 1, 0.6));
        desktopLayouts = {}; // desktop number -> layout, from "2=monocle,3=spiral"
        String(readConfig("desktopLayouts", "")).split(",").forEach(s => {
            const [d, n] = s.split("=").map(x => x.trim().toLowerCase());
            if (d && n in layoutNames) desktopLayouts[d] = layoutNames[n];
        });
        showOsd = flag("showOsd", true);
    }
    loadSettings();
    const metaArrows = flag("metaArrows"); // not in loadSettings: shortcuts can't be unregistered, so a change restarts Stacklet
    const tileAll = apps.tileAll;
    if (tileAllUnset) writeConfig({ tileAll: String(tileAll) });
    const migrated = migrateApps(flag("appListsV2"), tileAll, readConfig("tileClasses", TERMINALS), readConfig("floatClasses", ""));
    if (migrated) {
        for (const k of ["tileClasses", "floatClasses"]) if (k in migrated) apps[k] = list(migrated[k]);
        writeConfig(migrated);
    }
    const oldSizes = fractionSizes(kwinRead);
    if (Object.keys(oldSizes).length) writeConfig(oldSizes);
    const baseOf = desktop => String(desktop.x11DesktopNumber) in desktopLayouts ? desktopLayouts[String(desktop.x11DesktopNumber)] : layoutDefault;
    // group key -> {mode, stash, base, prev?} picked with the shortcuts, kept across restarts in `savedState`.
    // `base` is the settings layout at the time: once the settings page changes it, the entry is ignored.
    let modes = {}, ratios = {}, savedBorderless = []; // ratios: group key -> {m, c, s} main widths the user dragged or set
    let savedJson = String(kwinRead("savedState", "")); // not in `seen`: our own state, no reason to restart
    try {
        const s = JSON.parse(savedJson || "{}");
        if (s && typeof s.modes === "object" && typeof s.ratios === "object") {
            ({ modes, ratios } = s);
            if (Array.isArray(s.borderless)) savedBorderless = s.borderless;
        }
    } catch (e) { /* unreadable: start fresh */ }
    // up to 1.5.0 every screen saved its width as dragged (see movedRatio): one equal to the setting is no drag, so it follows the setting again
    // shortcut: one saved under an older setting can't be told from a real drag and stays; drag that border once
    for (const k in ratios) {
        for (const kind in ratios[k]) if (WIDTHS[kind] && Math.abs(ratios[k][kind] - WIDTHS[kind][0]) < 0.01) delete ratios[k][kind];
        if (!Object.keys(ratios[k] || {}).length) delete ratios[k];
    }
    const modeOf = (k, desktop) => {
        const m = modes[k];
        return m && m.base === baseOf(desktop) && LAYOUT_LABELS[m.mode] ? m : { mode: baseOf(desktop), stash: stashDefault };
    };
    const setMode = (k, desktop, m) => { modes[k] = Object.assign({}, m, { base: baseOf(desktop) }); };
    const kindOf = m => m.mode !== CENTERED ? "m" : m.stash ? "s" : "c";
    const widthOf = (k, kind) => clampRatio((ratios[k] || {})[kind], WIDTHS[kind][1], WIDTHS[kind][2], WIDTHS[kind][0]);
    const setWidth = (k, kind, v) => { (ratios[k] = ratios[k] || {})[kind] = Math.min(WIDTHS[kind][2], Math.max(WIDTHS[kind][1], Number(v) || WIDTHS[kind][0])); };
    function save() {
        const b = [...borderless].filter(w => !w.deleted).map(w => String(w.internalId));
        const json = JSON.stringify(b.length ? { modes, ratios, borderless: b } : { modes, ratios });
        if (json === savedJson) return;
        savedJson = json;
        writeConfig({ savedState: json });
    }

    let order = [];             // tracked windows, oldest first; index 0 of a group = master
    const floating = new Set(); // windows the user took out of the layout
    // Never use WeakSet/WeakMap with windows: after KWin destroys a window the weak table keeps a dangling
    // entry and the next lookup segfaults KWin. Plain Set/Map, cleaned in windowRemoved, instead.
    const hooked = new Set();     // windows whose signals we already connected
    const moving = new Set();     // windows being dragged right now
    const resizing = new Set();   // windows being resized with the mouse right now
    const forced = new Set();     // windows tiled with Meta+F although the app lists say float
    const draggedOut = new Set(); // tiled windows the current drag pulled out of the layout
    const home = new Map();       // window -> {output, desktop} it was last laid out in
    const parked = new Map();     // window out of the layout for now -> {k, tree}: its group's dwindle tree from before, so coming back puts it in the same tile
    const assigned = new Map();   // window -> the tile we last put it in
    const maxing = new Set();     // windows asked to maximize whose client hasn't answered yet: already out of the layout
    const borderless = new Set(); // windows whose titlebar Stacklet hid (so we restore only those)
    const terminalClasses = list(TERMINALS);
    const inTree = (n, w) => n && (n.kids ? n.kids.some(x => inTree(x, w)) : n === w);
    let active = null, prevActive = null, closedActive = null, pendingFocus = null;
    const trees = {};           // group key -> dwindle tree (not saved: rebuilt in layout order after a restart)
    let nextSplit = null;       // dwindle: direction the next new window splits the focused one in (Meta+Alt+H / V)
    const newSplit = new Map(); // new window -> that direction, until its group is laid out
    let scratch = [];           // windows in the scratchpad, in the order they were sent
    const focusOrder = new Map(); // group key -> its windows in layout order before the focus shortcut
    const laid = {};            // group key -> {kind, mode, portrait, mirror, ratio, slots} of the tiles we built last, to read drags from
    let groups = {};            // group key -> {output, desktop} that we laid out last time
    let busy = false;           // ignore tile changes we cause ourselves
    // a window's tile rect, if it is still in the tile we gave it (KWin may have moved it, or put two in one tile)
    const tileRect = w => !w.deleted && w.tile && w.tile === assigned.get(w) ? w.tile.relativeGeometry : null;

    // a monitor by its identity, like KWin's own tile config: the connector name (DP-1) changes with the port or dock.
    // Name when there's no serial, or two screens share it.
    const outKey = o => o.serialNumber && workspace.screens.filter(x => x.serialNumber === o.serialNumber && x.model === o.model).length < 2 ?
        [o.manufacturer, o.model, o.serialNumber].join(" ") : o.name;
    // up to 1.4.2 saved groups were keyed by connector name: move them to the monitor's identity
    for (const o of workspace.screens) for (const m of [modes, ratios]) for (const k of Object.keys(m)) {
        const i = k.lastIndexOf("|"), id = outKey(o) + k.slice(i);
        if (k.slice(0, i) === o.name && id !== k && !(id in m)) { m[id] = m[k]; delete m[k]; }
    }
    // is desktop d the one on screen o? (KWin can switch desktops per screen)
    const shown = (o, d) => (workspace.currentDesktopForScreen ? workspace.currentDesktopForScreen(o) : workspace.currentDesktop) === d;
    const key = (o, d) => outKey(o) + "|" + d.x11DesktopNumber; // saved across restarts, so no desktop uuid
    const cls = w => String(w.resourceClass).toLowerCase();
    // same min and max size: a window that can't be resized, even if KWin calls it resizeable
    const fixedSize = w => w.minSize && w.maxSize && w.minSize.width > 0 && w.minSize.width === w.maxSize.width && w.minSize.height === w.maxSize.height;
    // modal: a dialog opened without a parent (dialog and utility types aren't normalWindow already).
    // KWin calls a fullscreen window not resizeable: it still counts, else one that is fullscreen at start is never tracked
    // keepAbove: asked to stay on top (picture-in-picture and the like), not a window to tile
    const wanted = w => w.normalWindow && !w.specialWindow && !w.transient && !w.modal && !w.keepAbove &&
        (w.resizeable || w.fullScreen) && !fixedSize(w) && appTiles(cls(w), String(w.caption), apps);
    // a window on another Activity still sits on this screen and desktop: counting it leaves an empty tile
    const onActivity = w => !w.activities.length || w.activities.includes(workspace.currentActivity);
    // hidden from taskbar and switcher = not a window the user manages (e.g. Xwayland Video Bridge: invisible, type normal)
    const helper = w => w.skipTaskbar && w.skipSwitcher;
    const tileable = w => !w.deleted && !floating.has(w) && !scratch.includes(w) && !w.minimized && !w.fullScreen && !w.maximizeMode && !maxing.has(w) &&
        !helper(w) && w.output && w.desktops.length === 1 && onActivity(w) &&
        !offScreens.includes(String(w.output.name).toLowerCase()) &&
        !offDesktops.includes(String(w.desktops[0].x11DesktopNumber));
    // windows of a screen + desktop in layout order; apps pinned as "always main" come first (except in Spotlight)
    const groupOf = (output, desktop) => {
        const g = order.filter(w => tileable(w) && w.output === output && w.desktops[0] === desktop);
        if (modeOf(key(output, desktop), desktop).prev) return g;
        const pinned = w => mainClasses.includes(cls(w));
        return [...g.filter(pinned), ...g.filter(w => !pinned(w))];
    };
    const osd = text => showOsd && shellCall("/org/kde/osdService", "org.kde.osdService", "showText", "view-split-left-right", text);

    const isPortrait = o => o.geometry.height > o.geometry.width;
    // main windows of a layout: only master and stack has a setting for it
    const mainsOf = mode => mode === TILE ? mainCount : 1;

    // n tiles in a row (or column) inside one tile, split along dir. Splits the last tile again and again, so the rows go
    // 1/2, 1/4, 1/8 ... until the two passes in layOut set them all to 1/n: that only works while the tiles have no minimum size.
    function column(col, n, dir) {
        if (n === 1) return [col];
        col.split(dir);
        while (col.tiles.length < n) col.tiles[col.tiles.length - 1].split(dir);
        return col.tiles.slice();
    }

    function layOut(output, desktop) {
        const k = key(output, desktop);
        const wins = groupOf(output, desktop);
        if (!wins.length) return false;
        const root = workspace.rootTile(output, desktop);
        if (!root) return false;
        const portrait = isPortrait(output);
        const [outer, inner] = portrait ? [VERTICAL, HORIZONTAL] : [HORIZONTAL, VERTICAL];
        const st = modeOf(k, desktop), mode = st.mode, kind = kindOf(st), one = mode === MONOCLE;
        const last = groups[k] && laid[k] && laid[k].kind === kind ? laid[k] : null; // the tiles we built last, if for this kind
        // keep a main size the user dragged, if the tiles are still the ones we built for this kind
        const dragged = last && movedRatio(draggedRatio(root, portrait, kind, mirror), last.ratio);
        if (dragged) setWidth(k, kind, dragged);
        // dwindle: every split keeps a border the user dragged (the root one is the main width)
        if (mode === DWINDLE && trees[k] && last && last.mode === DWINDLE) {
            trees[k] = dwindleRatios(trees[k], tileRect);
            const moved = movedRatio(trees[k].ratio, last.ratio);
            if (moved) setWidth(k, kind, moved);
        }
        let ratio = widthOf(k, kind);
        if (mode === DWINDLE) {
            // A window away for a moment (fullscreen, minimized, other Activity; maximized: see maximizedAboutToChange) keeps
            // the tree it left, so coming back puts it in the same tile. The tree is kept in the other layouts too, for the way back.
            // shortcut: borders dragged while it was away are lost on its return, if that brings the old tree back
            const leaves = n => !n ? [] : n.kids ? [...leaves(n.kids[0]), ...leaves(n.kids[1])] : [n];
            // order first: a leaf may be a window already gone, whose properties can't be read
            for (const w of leaves(trees[k])) if (!wins.includes(w) && order.includes(w) && !w.deleted && !parked.has(w) && (w.fullScreen || w.minimized || !onActivity(w)) &&
                w.output === output && w.desktops.includes(desktop))
                parked.set(w, { k, tree: trees[k] });
            for (const w of wins) {
                const p = parked.get(w);
                parked.delete(w);
                if (p && p.k === k && !inTree(trees[k], w)) trees[k] = p.tree;
            }
            trees[k] = dwindleSync(trees[k], wins, w => newSplit.get(w));
        }
        for (const w of wins) newSplit.delete(w);
        // apps have minimum sizes KWin's tiles ignore: widen a column rather than have its windows overlap the next one
        if ((mode === TILE || mode === CENTERED) && wins.length > 1) {
            const area = workspace.clientArea(KWin.MaximizeArea, output, desktop), len = portrait ? area.height : area.width;
            if (len > 0) {
                const need = ws => Math.max(0, ...ws.map(w => (w.minSize ? (portrait ? w.minSize.height : w.minSize.width) : 0) + gap)) / len;
                const m = Math.min(mainsOf(mode), wins.length - 1);
                ratio = fitMain(ratio, need(wins.slice(0, m)), need(wins.slice(m)), mode === CENTERED && !portrait ? 2 : 1);
            }
        }

        // where the slots go (relative to the screen)
        let rects = null, splits = [];
        if (wins.length > 1 && mode === DWINDLE) ({ rects, splits } = dwindleRects(trees[k], ratio, output.geometry.width / output.geometry.height, mirror));
        else if (wins.length > 1 && mode === SPIRAL) rects = spiralRects(wins.length, ratio, mirror, portrait);
        else if (wins.length > 1 && mode === CENTERED && !portrait) rects = centeredRects(wins.length, ratio, mirror);
        else if (wins.length > 1 && !one) rects = slotRects(wins.length, ratio, mainsOf(mode), mirror, portrait);
        // same layout, windows count, main windows and main size (dragged or not): keep borders dragged inside a stack, not only the main one
        if (rects && last && last.mode === mode && mode !== DWINDLE && last.portrait === portrait && last.mirror === mirror &&
            last.mains === mainsOf(mode) && last.slots.length === rects.length && Math.abs(ratio - (dragged || last.ratio)) < 1e-3) {
            try {
                const old = last.slots.map(t => t.relativeGeometry);
                if (old.every(r => r && r.width > 0 && r.height > 0)) rects = old.map(r => ({ x: r.x, y: r.y, width: r.width, height: r.height }));
            } catch (e) { /* tiles gone: use the computed ones */ }
        }

        busy = true;
        try {
            // On a desktop not in view, KWin doesn't move windows into the tiles we give them, and tiles we remove later
            // re-home what they still hold to the new tile nearest the window's old spot: the wrong slot. Let go of them first.
            if (!shown(output, desktop)) {
                const drop = t => { for (const x of t.tiles) { for (const w of x.windows) x.unmanage(w); drop(x); } };
                drop(root);
            }
            for (const t of root.tiles.slice()) t.remove();
            root.padding = smartGaps && (wins.length === 1 || one) ? 0 : gap; // KWin spreads it: full at screen edges, half between tiles
            // KWin refuses tiles smaller than the minimum (its default 0.15 breaks stacks of 7+ windows); children inherit it
            // when split. Tiny while building: a real minimum clamps the rows column() halves (from 1/32 on) and pushes the
            // new tile off the column. The real one is set afterwards, for borders the user drags.
            const small = d => Math.min(0.05, ...(rects || []).map(r => r[d] * 0.9));
            root.minimumSize = { width: 1e-6, height: 1e-6 };
            let slots = [root]; // monocle: every window shares the root tile, the focused one is on top
            let cols = [], colRects = []; // centered's columns
            if (wins.length > 1 && mode === DWINDLE) {
                slots = [];
                let s = 0;
                const build = (n, tile) => {
                    if (!n.kids) { slots.push(tile); return; }
                    const dir = splits[s++], halves = tile.split(dir), swap = mirror && dir === splits[0];
                    build(n.kids[0], halves[swap ? 1 : 0]);
                    build(n.kids[1], halves[swap ? 0 : 1]);
                };
                build(trees[k], root);
            } else if (wins.length > 1 && mode === SPIRAL) {
                slots = [];
                let cur = root;
                for (let i = 0; i < wins.length - 1; i++) {
                    // landscape frame: split left|right, top|bottom, ...; portrait turns the directions
                    let dir = i % 2 === 0 ? HORIZONTAL : VERTICAL;
                    let first = i % 4 < 2; // does window i take the first (left/top) half?
                    if (mirror && dir === HORIZONTAL) first = !first;
                    if (portrait) dir = dir === HORIZONTAL ? VERTICAL : HORIZONTAL;
                    const halves = cur.split(dir);
                    slots.push(halves[first ? 0 : 1]);
                    cur = halves[first ? 1 : 0];
                }
                slots.push(cur);
            } else if (wins.length > 1 && mode === CENTERED && !portrait) {
                // left | main | right columns; with 2 windows one side stays empty so the main stays centred
                const k1 = wins.length - 1;
                cols = column(root, 3, HORIZONTAL);
                const first = column(cols[mirror ? 0 : 2], Math.ceil(k1 / 2), VERTICAL);
                const second = k1 > 1 ? column(cols[mirror ? 2 : 0], Math.floor(k1 / 2), VERTICAL) : [];
                slots = [cols[1]];
                for (let j = 0; j < k1; j++) slots.push((j % 2 ? second : first)[j >> 1]);
                // columns from the main slot's rect, so kept stack borders and the main width agree
                const c = rects[0], left = c.x, right = 1 - c.x - c.width;
                colRects = [{ x: 0, y: 0, width: left, height: 1 }, { x: c.x, y: 0, width: c.width, height: 1 }, { x: c.x + c.width, y: 0, width: right, height: 1 }];
            } else if (wins.length > 1 && !one) {
                const m = Math.min(mainsOf(mode), wins.length - 1); // centered on a portrait screen: one main row on top
                const halves = root.split(outer);
                slots = [...column(halves[mirror ? 1 : 0], m, inner), ...column(halves[mirror ? 0 : 1], wins.length - m, inner)];
            }
            // KWin shifts neighbours when one tile is resized, so a second pass settles longer stacks
            if (rects) for (let pass = 0; pass < 2; pass++) {
                cols.forEach((t, i) => { t.relativeGeometry = colRects[i]; });
                slots.forEach((t, i) => { t.relativeGeometry = rects[i]; });
            }
            const all = t => [t].concat(...[...t.tiles].map(all));
            all(root).forEach(t => { t.minimumSize = { width: small("width"), height: small("height") }; });
            laid[k] = { kind, mode, mains: mainsOf(mode), portrait, mirror, ratio, slots };
            wins.forEach((w, i) => {
                const t = slots[one ? 0 : i];
                if (t.manage(w)) assigned.set(w, t);
                else { // root.manage can refuse; fall back to filling the work area
                    assigned.delete(w);
                    w.frameGeometry = workspace.clientArea(KWin.MaximizeArea, output, desktop);
                }
            });
        } finally {
            busy = false;
        }
        return true;
    }

    // keys of the groups a window touches: where it was laid out last and where it is now
    function keysOf(w) {
        const h = home.get(w), ks = h ? [key(h.output, h.desktop)] : [];
        if (!w.deleted && w.output && w.desktops.length === 1) ks.push(key(w.output, w.desktops[0]));
        return ks;
    }
    const tracked = () => {
        const w = workspace.activeWindow;
        return w && order.includes(w) ? w : null;
    };
    const tiledWindow = () => { const w = tracked(); return w && tileable(w) ? w : null; };
    function release(w) { busy = true; try { w.tile.unmanage(w); } finally { busy = false; } }

    // Re-lay out the groups named in `only` (keys), or all of them when omitted.
    function retileAll(only) {
        const tiled = order.filter(tileable);
        const strip = hideTitlebars === 2 ? tiled : hideTitlebars === 1 ? tiled.filter(w => terminalClasses.includes(cls(w))) : [];
        syncBorders(strip, borderless, hideTitlebars > 0);
        const next = {};
        for (const w of tiled) next[key(w.output, w.desktops[0])] = { output: w.output, desktop: w.desktops[0] };
        for (const k in next) {
            if (only && !only.includes(k)) continue;
            try { layOut(next[k].output, next[k].desktop); } catch (e) { print("Stacklet: laying out " + k + " failed: " + e); } // one bad group shouldn't stop the rest
            for (const w of groupOf(next[k].output, next[k].desktop)) home.set(w, next[k]);
        }
        // groups that just lost their last window: nothing to lay out, forget the saved ratio
        // (windows on other Activities keep it: visiting an empty Activity shouldn't reset a dragged width)
        const held = new Set(order.filter(w => !w.deleted && w.output && w.desktops.length === 1).map(w => key(w.output, w.desktops[0])));
        // A screen that went away (asleep, unplugged) keeps its tree and sizes for when it comes back.
        // shortcut: state of a screen that never comes back stays in savedState; prune it if that ever grows
        const outs = workspace.screens.map(outKey);
        for (const k in groups) if (!next[k]) {
            delete laid[k];
            if (!outs.includes(k.slice(0, k.lastIndexOf("|")))) continue;
            delete trees[k];
            if (!held.has(k)) delete ratios[k];
        }
        groups = next;
        save();
    }

    // true if w was newly tracked
    // force: tile it even though the app lists / resize rule say float (Meta+F on a floating window)
    function track(w, force) {
        if (!(force ? w.normalWindow && !w.specialWindow : wanted(w)) || order.includes(w)) return false;
        order.push(w);
        if (force) forced.add(w);
        if (!hooked.has(w)) {
            hooked.add(w);
            // moved in from another desktop or screen: placed like a new window, not by age (a screen that went away doesn't count)
            for (const sig of ["desktopsChanged", "outputChanged"]) w[sig].connect(() => {
                const h = home.get(w);
                if (h && tileable(w) && key(h.output, h.desktop) !== key(w.output, w.desktops[0]) && workspace.screens.includes(h.output)) place(w);
                retileAll(keysOf(w));
            });
            for (const sig of ["minimizedChanged", "activitiesChanged", "skipTaskbarChanged", "skipSwitcherChanged"])
                w[sig].connect(() => retileAll(keysOf(w)));
            w.fullScreenChanged.connect(() => { if (!w.fullScreen) retileAll(keysOf(w)); });
            // fires before KWin drops the tile and before the client answers: the tree and the tiles are still intact
            w.maximizedAboutToChange.connect(mode => {
                if (!mode) { maxing.delete(w); return; }
                const h = home.get(w), k = h && key(h.output, h.desktop);
                if (!h || floating.has(w) || maxing.has(w) || w.maximizeMode || !tileable(w)) return;
                // take in borders dragged since the last layout, or restoring would bring the old ones back
                if (laid[k] && laid[k].mode === DWINDLE && inTree(trees[k], w)) parked.set(w, { k, tree: dwindleRatios(trees[k], tileRect) });
                maxing.add(w);
            });
            w.maximizedChanged.connect(() => { maxing.delete(w); retileAll(keysOf(w)); });
            w.tileChanged.connect(() => {
                // KWin moves windows out of tiles we remove into another tile, later (Wayland is async):
                // one we don't lay out (helper, other Activity, ...) would sit invisibly in someone else's tile
                if (!busy && w.tile && order.includes(w) && !floating.has(w) && !tileable(w)) { release(w); return; }
                // KWin put it in a tile we didn't give it (a removed tile re-homing it, KWin's own tile keys): back to its own
                if (!busy && w.tile && assigned.has(w) && w.tile !== assigned.get(w) && order.includes(w) && !floating.has(w) && !moving.has(w)) { retileAll(keysOf(w)); return; }
                // user dropped a floating window into a tile (KWin's snap): it's tiled again, else it sits there untracked
                if (!busy && w.tile && order.includes(w) && floating.has(w)) { floating.delete(w); retileAll(keysOf(w)); return; }
                // dragFloats off: leave its tile empty while dragging; on drop it swaps or snaps back
                if (!dragFloats && !busy && moving.has(w) && order.includes(w) && !w.tile && tileable(w)) { draggedOut.add(w); return; }
                // user dragged a tiled window out: let it float instead of snapping it back.
                // Lost its tile some other way (KWin's own keys): back into the layout. Maximized windows aren't tileable: they float until restored.
                if (!busy && !w.tile && maxing.has(w)) { retileAll(keysOf(w)); return; } // maximizing: close the gap now
                if (resizing.has(w)) return; // resized from an outer edge: it goes back in when the resize ends
                // KWin lets go of the tile of a window on a desktop not in view when we lay that desktop out: nothing lost
                if (!busy && order.includes(w) && !w.tile && tileable(w) && shown(w.output, w.desktops[0])) {
                    if (moving.has(w)) { floating.add(w); draggedOut.add(w); }
                    retileAll(keysOf(w));
                }
            });
            // resizes fire these too: KWin drops the tile when an edge the tile can't move is dragged (any edge in monocle)
            w.interactiveMoveResizeStarted.connect(() => (w.resize ? resizing : moving).add(w));
            w.interactiveMoveResizeFinished.connect(() => {
                moving.delete(w);
                if (resizing.delete(w)) { if (order.includes(w) && !w.tile && tileable(w)) retileAll(keysOf(w)); return; } // back into its tile
                if (!draggedOut.delete(w) || !order.includes(w)) return;
                const h = home.get(w);
                if (dragFloats && (!h || h.output === w.output)) return; // stay floating on the same screen
                // dropped onto another tile: take its place, it takes ours
                const p = workspace.cursorPos;
                const hit = order.find(x => x !== w && tileable(x) && x.output === w.output && x.desktops[0] === w.desktops[0] && (g => p.x >= g.x && p.x < g.x + g.width && p.y >= g.y && p.y < g.y + g.height)(x.frameGeometry));
                floating.delete(w);
                if (hit) swapOrder(order, order.indexOf(w), order.indexOf(hit));
                retileAll(keysOf(w));
            });
        }
        return true;
    }

    // move a freshly added (or arrived) window to where the "new windows go" setting wants it; else last
    function place(w) {
        if (!w.output || w.desktops.length !== 1) return;
        const mode = modeOf(key(w.output, w.desktops[0]), w.desktops[0]).mode;
        order = order.filter(x => x !== w);
        order.push(w);
        if (mode === DWINDLE) {
            // dwindle: right after the window that had focus, so it splits that one (KWin focuses w before windowAdded)
            const f = active === w ? prevActive : active;
            if (!f || f === w || !groupOf(w.output, w.desktops[0]).includes(f)) return;
            order = order.filter(x => x !== w);
            order.splice(order.indexOf(f) + 1, 0, w);
            if (nextSplit) { newSplit.set(w, nextSplit); nextSplit = null; }
            return;
        }
        if (newWindow !== 1 && newWindow !== 2) return;
        const target = groupOf(w.output, w.desktops[0]).filter(x => x !== w)[newWindow === 2 ? 0 : mainsOf(mode)];
        if (!target) return;
        order = order.filter(x => x !== w);
        order.splice(order.indexOf(target), 0, w);
    }

    // an app that sets its parent, class or title after mapping: decide again (not for Meta+F or scratchpad windows)
    function reclassify(w, retile = true) {
        if (w.deleted || forced.has(w) || scratch.includes(w) || order.includes(w) === wanted(w)) return;
        if (order.includes(w)) untile(w);
        else if (track(w)) place(w);
        if (retile) retileAll(keysOf(w));
    }
    const watch = w => { for (const sig of ["transientChanged", "windowClassChanged", "captionChanged"]) w[sig].connect(() => reclassify(w)); };

    function untile(w) {
        order = order.filter(x => x !== w);
        floating.delete(w);
        if (w.tile && !w.deleted) release(w);
    }

    // rotation: hook every screen once, also those plugged in later
    let screens = [];
    const hookScreens = () => {
        for (const o of workspace.screens) if (!screens.includes(o)) o.geometryChanged.connect(retileAll);
        screens = [...workspace.screens];
    };
    hookScreens();
    workspace.screensChanged.connect(() => { hookScreens(); retileAll(); });
    workspace.currentActivityChanged.connect(() => retileAll());
    workspace.windowAdded.connect(w => { watch(w); if (track(w)) { place(w); retileAll(keysOf(w)); } });
    // Apply on the settings page only writes kwinrc: KWin neither re-reads it nor restarts scripts. So when the
    // user leaves or closes System Settings, have KWin re-read it, and restart Stacklet if its settings changed.
    // kcmshell6 <module> windows take the module's id as class, e.g. kcm_kwin4_genericscripted for our own page
    const settingsApp = w => w && (["systemsettings", "kcmshell6", "org.kde.kcmshell6"].includes(cls(w)) || cls(w).startsWith("kcm_"));
    const reconfigure = () => callDBus("org.kde.KWin", "/KWin", "org.kde.KWin", "reconfigure");
    options.configChanged.connect(() => {
        if (!settingsChanged(seen, kwinRead)) return;
        if ((String(kwinRead("metaArrows", false)) === "true") === metaArrows) {
            // apply in place: floated windows, the scratchpad and dwindle trees stay
            const was = WIDTHS;
            loadSettings();
            dropChangedWidths(ratios, was, WIDTHS);
            for (const x of workspace.windowList()) reclassify(x, false);
            for (const w of order) if (!w.deleted && w.tile && !floating.has(w) && !tileable(w)) release(w); // on a screen or desktop now off
            retileAll();
            return;
        }
        // Shortcuts can't be unregistered, so the Meta+arrows switch needs a clean off and on. Unload only deletes us later, so a direct Scripting.start would still see us
        // loaded; reconfigure runs start after its timer, once we're gone.
        // The scratchpad list dies with us: hand its windows back first (a shown one is pinned on top, on every desktop).
        for (const w of scratch) { w.keepAbove = false; w.onAllDesktops = false; w.minimized = false; }
        syncBorders([], borderless, false);
        callDBus("org.kde.KWin", "/Scripting", "org.kde.kwin.Scripting", "unloadScript", "stacklet");
        reconfigure();
    });
    workspace.windowActivated.connect(a => {
        if (settingsApp(active) && !settingsApp(a)) reconfigure();
        sendWrites();
        // KWin may move focus before windowRemoved fires: remember if the old active window just died
        if (active && active !== a && active.deleted) closedActive = active;
        if (a && a !== active) prevActive = active;
        if (a) active = a;
        const t = pendingFocus;
        pendingFocus = null;
        if (t && a !== t && order.includes(t)) workspace.activeWindow = t; // KWin picked its own; ours wins
    });
    workspace.windowRemoved.connect(w => {
        if (settingsApp(w)) reconfigure();
        let next = null;
        const h = home.get(w), ks = keysOf(w);
        // only on the desktop in view: a floating or scratchpad window's last tiled home may be elsewhere, and focusing there switches desktop
        if (focusAfterClose && (w === active || w === closedActive) && h && order.includes(w) && shown(h.output, h.desktop)) {
            // focus the tile before the closed one, else the first remaining
            const g = groupOf(h.output, h.desktop).filter(x => x !== w), pos = order.indexOf(w);
            next = g.filter(x => order.indexOf(x) < pos).pop() || g[0] || null;
        }
        order = order.filter(x => x !== w);
        scratch = scratch.filter(x => x !== w);
        for (const [k, g] of focusOrder) focusOrder.set(k, g.filter(x => x !== w));
        floating.delete(w);
        moving.delete(w);
        resizing.delete(w);
        forced.delete(w);
        draggedOut.delete(w);
        hooked.delete(w);
        home.delete(w);
        parked.delete(w);
        assigned.delete(w);
        maxing.delete(w);
        borderless.delete(w);
        if (active === w) active = null;
        if (closedActive === w) closedActive = null;
        if (prevActive === w) prevActive = null;
        newSplit.delete(w);
        if (pendingFocus === w) pendingFocus = null;
        retileAll(ks);
        // already focused (KWin picked it too): no activation follows, and a pending one would steal the next focus change
        if (next && workspace.activeWindow !== next) { pendingFocus = next; workspace.activeWindow = next; }
    });

    registerShortcut("StackletSetMaster", "Stacklet: Make focused window the main one", "Meta+Shift+Return", () => {
        const w = tracked();
        if (!w) return;
        floating.delete(w);
        const g = tileable(w) ? groupOf(w.output, w.desktops[0]) : [];
        // centered: swap with the main window, so the stash keeps its places
        if (g[0] && g[0] !== w && modeOf(key(w.output, w.desktops[0]), w.desktops[0]).mode === CENTERED)
            swapOrder(order, order.indexOf(w), order.indexOf(g[0]));
        else order = [w, ...order.filter(x => x !== w)];
        retileAll(keysOf(w));
    });

    // Scratchpad: hidden windows (minimized, so still in the taskbar if the script stops), shown one at a
    // time centred over the current screen and desktop.
    function showScratch(w) {
        const o = workspace.activeScreen, d = workspace.currentDesktop;
        if (w.output !== o) workspace.sendClientToScreen(w, o);
        w.onAllDesktops = true; // follows you to other desktops while shown
        w.keepAbove = true;     // floats over the tiles
        w.minimized = false;
        const a = workspace.clientArea(KWin.MaximizeArea, o, d);
        const width = Math.round(a.width * scratchSize[0]), height = Math.round(a.height * scratchSize[1]);
        w.frameGeometry = { x: Math.round(a.x + (a.width - width) / 2), y: Math.round(a.y + (a.height - height) / 2), width, height };
        workspace.activeWindow = w;
    }

    // Each press shows the next scratchpad window; the press after the last one hides it.
    registerShortcut("StackletScratchpad", "Stacklet: Show / hide the scratchpad (next window on each press)", "Meta+S", () => {
        if (!scratch.length) { osd("Stacklet: the scratchpad is empty. Meta+Ctrl+S sends a window there."); return; }
        const shown = scratch.filter(w => !w.minimized), last = shown.length ? scratch.indexOf(shown[shown.length - 1]) : -1;
        for (const w of shown) w.minimized = true;
        if (last + 1 < scratch.length) showScratch(scratch[last + 1]);
    });

    // Meta+Alt+S is the screen reader toggle on a fresh Plasma. New id: 1.1.0 saved Meta+Alt+Shift+S under StackletToScratchpad.
    registerShortcut("StackletSendToScratchpad", "Stacklet: Send focused window to the scratchpad (on a shown one: put it back)", "Meta+Ctrl+S", () => {
        const w = workspace.activeWindow;
        if (!w || !w.normalWindow || w.specialWindow) return;
        if (scratch.includes(w)) {
            scratch = scratch.filter(x => x !== w);
            w.keepAbove = false;
            w.onAllDesktops = false; // KWin puts it on the current desktop
            floating.delete(w);
            retileAll(keysOf(w));
            return;
        }
        const ks = keysOf(w);
        scratch.push(w);
        if (w.tile) release(w);
        w.minimized = true;
        retileAll(ks);
        osd("Stacklet: sent to the scratchpad. Meta+S shows it.");
    });

    // Spotlight: the focused window in the centre, every other tiled window in the stash; again restores.
    // Id says FocusMode (its name in the plan); the label avoids "focus", which means keyboard focus elsewhere.
    registerShortcut("StackletFocusMode", "Stacklet: Spotlight on / off (focused window centred, the rest in the stash)", "Meta+Alt+C", () => {
        const w = tiledWindow();
        if (!w) { osd("Stacklet: focus a tiled window first"); return; }
        const d = w.desktops[0], k = key(w.output, d), st = modeOf(k, d);
        if (st.prev) {
            setMode(k, d, st.prev);
            if (focusOrder.has(k)) placeInSlots(order, focusOrder.get(k));
            focusOrder.delete(k);
            osd("Stacklet: spotlight off, back to " + LAYOUT_LABELS[st.prev.mode]);
        } else {
            focusOrder.set(k, groupOf(w.output, d));
            setMode(k, d, { mode: CENTERED, stash: true, prev: { mode: st.mode, stash: st.stash } });
            const g = groupOf(w.output, d);
            if (g[0] !== w) swapOrder(order, order.indexOf(w), order.indexOf(g[0]));
            osd("Stacklet: spotlight on. Meta+Alt+C again goes back.");
        }
        retileAll([k]);
    });

    registerShortcut("StackletToggleFloat", "Stacklet: Float / tile focused window", "Meta+F", () => {
        const w = workspace.activeWindow;
        if (!w) return;
        if (!order.includes(w)) {
            // a window Stacklet leaves floating (not in the tile list, system app, ...): tile this one window
            if (!track(w, true)) { osd("Stacklet: this window can't be tiled"); return; }
            osd("Stacklet: tiling this window. Meta+F again floats it.");
        } else if (floating.has(w)) floating.delete(w);
        else {
            floating.add(w);
            if (w.tile) release(w);
        }
        retileAll(keysOf(w));
    });

    // Saved to the list the settings page shows for the current mode.
    // New id (was StackletToggleApp): 1.0.0 saved Meta+Shift+A under the old one, which would hide the new default.
    registerShortcut("StackletToggleAppClass", "Stacklet: Tile / untile this app (shows its window class)", "Meta+Alt+A", () => {
        const w = workspace.activeWindow;
        if (!w || !w.normalWindow || w.specialWindow) return;
        const c = cls(w), t = toggleApp(c, String(w.caption), apps), now = t.tiled;
        Object.assign(apps, t.lists);
        const out = {};
        for (const k in t.lists) out[k] = t.lists[k].join(",");
        writeConfig(out);
        for (const x of workspace.windowList()) {
            if (cls(x) !== c) continue;
            if (now) track(x); else untile(x);
        }
        retileAll();
        osd("Stacklet: " + (now ? "tiling " : "not tiling ") + c + " (saved)");
    });

    // Default: focus is KWin's own Meta+Alt+arrows, swap is Meta+Alt+Shift+arrows.
    // metaArrows (Hyprland style): Meta+arrows focus, Meta+Shift+arrows swap. KWin's Quick Tile and Move to Screen keys hold those
    // and a script can't free them (callDBus can't send typed arrays), so the user clears them. Own ids per style: saved keys beat defaults.
    for (const dir of ["Left", "Right", "Up", "Down"]) {
        const d = dir.toLowerCase();
        if (metaArrows) registerShortcut("StackletFocus" + dir, "Stacklet: Focus window " + d, "Meta+" + dir, () => {
            const w = tiledWindow();
            if (!w) return;
            const wins = groupOf(w.output, w.desktops[0]);
            const j = pickNeighbor(wins.map(x => x.frameGeometry), wins.indexOf(w), d);
            if (j >= 0) workspace.activeWindow = wins[j];
        });
        registerShortcut(metaArrows ? "StackletSwapWindow" + dir : "StackletSwap" + dir, "Stacklet: Swap with window " + d, (metaArrows ? "Meta+Shift+" : "Meta+Alt+Shift+") + dir, () => {
            const w = tiledWindow();
            if (!w) return;
            const wins = groupOf(w.output, w.desktops[0]);
            const j = pickNeighbor(wins.map(x => x.frameGeometry), wins.indexOf(w), d);
            if (j < 0) return;
            swapOrder(order, order.indexOf(w), order.indexOf(wins[j]));
            retileAll(keysOf(w));
        });
    }

    // Layout shortcuts act on the focused tile's screen + desktop, or on the current ones when focus is on
    // something Stacklet doesn't tile, and always say what happened.
    function switchLayout(pick) {
        const w = tracked();
        const output = w && tileable(w) ? w.output : workspace.activeScreen;
        const desktop = w && tileable(w) ? w.desktops[0] : workspace.currentDesktop;
        const n = groupOf(output, desktop).length;
        if (!n) { osd("Stacklet: no tiled windows on this screen and desktop"); return; }
        const k = key(output, desktop);
        const now = pick(modeOf(k, desktop).mode, baseOf(desktop), k);
        setMode(k, desktop, { mode: now, stash: stashDefault }); // also ends focus
        focusOrder.delete(k);
        retileAll([k]);
        // spiral and master and stack only differ from the fourth window on
        osd("Stacklet: " + LAYOUT_LABELS[now] + (now === SPIRAL && n < 4 ? " (same as master and stack until 4 windows)" : ""));
    }

    // Dwindle split control, i3 style: pick how the focused window splits for the next new window, or flip a split.
    const dwindleWindow = () => {
        const w = tiledWindow();
        if (w && modeOf(key(w.output, w.desktops[0]), w.desktops[0]).mode === DWINDLE) return w;
        osd("Stacklet: split keys work in the dwindle layout (Meta+Shift+Space)");
        return null;
    };
    for (const [name, keys, dir, label] of [["Beside", "Meta+Alt+H", HORIZONTAL, "beside"], ["Below", "Meta+Alt+V", VERTICAL, "below"]]) {
        registerShortcut("StackletSplit" + name, "Stacklet: Next window opens " + label + " the focused one (dwindle; again: automatic)", keys, () => {
            if (!dwindleWindow()) return;
            nextSplit = nextSplit === dir ? null : dir;
            osd("Stacklet: " + (nextSplit ? "next window opens " + label + " this one" : "next split follows the tile's shape again"));
        });
    }
    registerShortcut("StackletFlipSplit", "Stacklet: Flip the focused window's split (dwindle)", "Meta+Alt+E", () => {
        const w = dwindleWindow();
        if (!w) return;
        const k = key(w.output, w.desktops[0]), g = w.output.geometry;
        if (!trees[k] || !dwindleFlip(trees[k], w, widthOf(k, "m"), g.width / g.height)) return;
        retileAll([k]);
    });

    // shortcut: the layout before monocle is forgotten on restart, then monocle off goes back to the settings layout.
    const beforeMonocle = {};
    registerShortcut("StackletMonocle", "Stacklet: Monocle on / off (focused window fills the screen)", "Meta+Shift+M", () =>
        switchLayout((cur, base, k) => {
            if (cur !== MONOCLE) { beforeMonocle[k] = cur; return MONOCLE; }
            const b = beforeMonocle[k];
            delete beforeMonocle[k];
            return b !== undefined ? b : base === MONOCLE ? TILE : base;
        }));

    registerShortcut("StackletNextLayout", "Stacklet: Switch layout (master and stack / spiral / monocle / centered / dwindle)", "Meta+Shift+Space", () =>
        switchLayout((cur, base, k) => { delete beforeMonocle[k]; return (cur + 1) % LAYOUT_LABELS.length; }));

    // focus the next / previous tile in layout order (cycles windows in monocle, where directions don't apply)
    for (const [name, keys, dir] of [["Next", "Meta+Alt+.", 1], ["Prev", "Meta+Alt+,", -1]]) {
        registerShortcut("StackletFocus" + name, "Stacklet: Focus " + name.toLowerCase() + " window", keys, () => {
            const w = tiledWindow();
            if (!w) return;
            const g = groupOf(w.output, w.desktops[0]);
            const t = g[(g.indexOf(w) + dir + g.length) % g.length];
            workspace.activeWindow = t;
            if (modeOf(key(w.output, w.desktops[0]), w.desktops[0]).mode === MONOCLE) osd("Stacklet: " + (g.indexOf(t) + 1) + " of " + g.length);
        });
    }

    // rotate the stack (everything after the main windows) one step; Shift rotates back
    // New ids and keys: Meta+Alt+R (1.0.0) is Spectacle's Record Screen, and 1.0.0 saved it under StackletRotate*.
    for (const [name, keys, dir] of [["Next", "Meta+Alt+T", 1], ["Prev", "Meta+Alt+Shift+T", -1]]) {
        registerShortcut("StackletTurn" + name, "Stacklet: Rotate stack " + name.toLowerCase(), keys, () => {
            const w = tiledWindow();
            if (!w) return;
            const g = groupOf(w.output, w.desktops[0]);
            const main = mainsOf(modeOf(key(w.output, w.desktops[0]), w.desktops[0]).mode);
            const stack = g.slice(Math.min(main, g.length - 1));
            if (stack.length < 2) return;
            rotateOrder(order, stack, dir);
            retileAll(keysOf(w));
        });
    }

    // keyboard resize of the main size, in 5% steps, for the focused window's screen + desktop
    for (const [name, keys, delta] of [["Grow", "Meta+Alt+]", 0.05], ["Shrink", "Meta+Alt+[", -0.05]]) {
        registerShortcut("Stacklet" + name + "Main", "Stacklet: " + name + " main window", keys, () => {
            const w = tiledWindow();
            if (!w) { osd("Stacklet: focus a tiled window first"); return; }
            const o = w.output, d = w.desktops[0], k = key(o, d), root = workspace.rootTile(o, d);
            const st = modeOf(k, d), kind = kindOf(st);
            if (st.mode === MONOCLE) { osd("Stacklet: monocle has no main window to resize"); return; }
            if (groupOf(o, d).length < 2) { osd("Stacklet: only one window here, nothing to resize"); return; }
            const [, lo, hi] = WIDTHS[kind];
            const dw = st.mode === DWINDLE && trees[k] && trees[k].kids && laid[k] && laid[k].kind === kind && laid[k].mode === DWINDLE ? dwindleRatios(trees[k], tileRect) : null;
            const live = dw ? dw.ratio : root && laid[k] && laid[k].kind === kind && draggedRatio(root, isPortrait(o), kind, mirror);
            const cur = Math.min(hi, Math.max(lo, live || widthOf(k, kind)));
            setWidth(k, kind, cur + delta);
            if (Math.abs(ratios[k][kind] - cur) < 0.001) {
                osd("Stacklet: main window is already at its " + (delta > 0 ? "largest" : "smallest") +
                    " (" + Math.round((delta > 0 ? hi : lo) * 100) + "%)");
                return;
            }
            // take in inner dwindle borders dragged since the last layout; the root ratio is the new main size
            if (dw) { trees[k] = dw; delete trees[k].ratio; }
            delete laid[k]; // so layOut uses this value instead of re-reading the old tiles
            retileAll([k]);
        });
    }

    // an error here at the top level makes KWin delete the script while it still shows as enabled
    try {
        for (const w of workspace.windowList()) {
            if (savedBorderless.includes(String(w.internalId))) borderless.add(w);
            watch(w); track(w);
        }
        retileAll();
    } catch (e) { print("Stacklet: start failed: " + e); }
    if (!flag("welcomed")) { // once: nothing visible happens until a tiled app opens
        osd(tileAll ? "Stacklet is on: tiling all apps. Meta+F floats a window."
            : "Stacklet is on: tiling terminals only. Meta+Alt+A tiles an app; Tile all apps is in its settings.");
        writeConfig({ welcomed: "true" });
    }
}
