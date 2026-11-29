#!/bin/bash
# Fullscreen check in a private virtual KWin (1600x900, gap 8 without smart gaps, so no tile is the whole screen;
# own D-Bus session and config, your session is not touched). The windows are X11 clients on the private Xwayland:
# KWin sets an X11 window's geometry itself, so a wrong size shows at once (a Wayland client may keep its own).
#   1. w1 alone goes fullscreen and back: nothing else to lay out, w1 covers the screen while it is
#   2. w2 opens; w1 is maximized and restored once (KWin then keeps a geometry to fall back to: the tile)
#   3. w1 goes fullscreen: w1 must cover the screen (0,0 1600x900), w2 keeps its tile
#   4. w1 comes back: both where they were
#   5. w1 fullscreen again, w3 opens: w1 must still cover the screen
#   6. w1 comes back: three windows tiled
# Needs kwin_wayland, Xwayland, dbus-run-session, qdbus6 and python3 with PyQt6 (xcb and wayland platform plugins).
set -u
HERE=$(cd "$(dirname "$0")" && pwd)
[ "${STACKLET_FULLSCREEN_INNER:-}" = 1 ] || { STACKLET_FULLSCREEN_INNER=1 timeout 150 dbus-run-session -- "$0"; r=$?; [ $r -eq 0 ] && echo PASS || echo FAIL; exit $r; }

KWINRC=$'[Script-stacklet]\nwelcomed=true\ngap=8\nsmartGaps=false'
. "$HERE/../common.sh"
trap 'exec 3>&- 2>/dev/null; kill $(jobs -p) 2>/dev/null; rm -rf "$WORK"' EXIT # the window helper reads from a fifo on fd 3
locks=$(ls /tmp/.X*-lock 2>/dev/null)
start_kwin --no-global-shortcuts --xwayland
# the private Xwayland's display: the lowest display KWin just took a socket for (the other one is Xwayland's own)
display=""
for l in /tmp/.X*-lock; do
    grep -qx "$l" <<< "$locks" || { n=${l#/tmp/.X}; n=${n%-lock}; [ -z "$display" ] || [ "$n" -lt "$display" ] && display=$n; }
done
[ -n "$display" ] || { echo "no X11 socket for the private KWin"; exit 1; }

# F11 on the window named $1 (the client asks KWin, as an app does); KWin re-homes a window a moment after its tile goes, so wait
fs() { echo "fullscreen $1 $2" >&3; sleep 3; }
# the title bar menu on w1: maximize, or restore again
max() { kjs "max$RANDOM" "workspace.windowList().find(w => w.caption === 'w1').setMaximize($1, $1);"; sleep 2; }

mkfifo "$WORK/cmd"
env -u WAYLAND_DISPLAY DISPLAY=:"$display" QT_QPA_PLATFORM=xcb python3 "$HERE/../dwindle/steps.py" org.kde.konsole < "$WORK/cmd" > /dev/null 2>&1 &
exec 3> "$WORK/cmd"

win open w1
check alone "w1=8,8 1584x884"
fs w1 in
check alonefs "w1=0,0 1600x900"
fs w1 out
check aloneback "w1=8,8 1584x884"

win open w2
check two "w1=8,8 868x884 w2=884,8 708x884"
max true
check max "w1=0,0 1600x900 w2=8,8 1584x884"
max false
check restored "w1=8,8 868x884 w2=884,8 708x884"
fs w1 in
check fs "w1=0,0 1600x900 w2=884,8 708x884"
fs w1 out
check back "w1=8,8 868x884 w2=884,8 708x884"
fs w1 in
win open w3
sleep 3
check fsnew "w1=0,0 1600x900 w2=8,8 868x884 w3=884,8 708x884"
fs w1 out
check back3 "w1=8,8 868x884 w2=884,8 708x438 w3=884,454 708x438"
win quit
kill -0 $KWIN 2>/dev/null || { echo "KWin died"; exit 1; }
exit $bad
