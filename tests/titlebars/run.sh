#!/bin/bash
# Hide titlebars check in a private, virtual KWin (own D-Bus session and config, real session untouched):
#   1. off (default): all 4 tiled windows (2 terminals, 2 GUI apps) keep their titlebars
#   2. all tiled (2): all 4 lose their titlebars
#   3. floating t1 and maximizing g1 restores only those two; unfloating/unmaximizing hides them again
#   4. terminals only (1): terminals stay borderless, both GUI apps restore their titlebars
#   5. back to all (2) then off (0): all 4 restore their titlebars (catches Set delete-while-iterating)
#
#   tests/titlebars/run.sh

set -u
HERE=$(cd "$(dirname "$0")" && pwd)

if [ "${STACKLET_TB_INNER:-}" != 1 ]; then
    STACKLET_TB_INNER=1 exec timeout 120 dbus-run-session -- "$0"
fi

KWINRC=$'[Script-stacklet]\nwelcomed=true'
. "$HERE/../common.sh"
start_kwin

python3 "$HERE/../layouts/hold.py" org.kde.konsole 2 90 t > /dev/null 2>&1 &
python3 "$HERE/../layouts/hold.py" org.kde.kate 2 90 g > /dev/null 2>&1 &
sleep 6

check_nb() {
    local tag=$1 expected=$2 got
    kjs "nb$tag" 'print("NB'"$tag"' " + workspace.windowList().filter(w => w.normalWindow).sort((a, b) => a.caption < b.caption ? -1 : 1).map(w => w.caption + "=" + (w.noBorder ? "1" : "0")).join(" "));'
    got=$(kwin_log | grep -o "NB$tag .*" | tail -1 | cut -d' ' -f2-)
    printf '%-14s %s\n' "$tag:" "$got"
    [ "$got" = "$expected" ] || { echo "!! expected      $expected"; bad=1; }
}
set_mode() {
    kwriteconfig6 --file kwinrc --group Script-stacklet --key hideTitlebars "$1"
    qdbus6 org.kde.KWin /KWin org.kde.KWin.reconfigure
    sleep 2
}

check_nb off0 "g1=0 g2=0 t1=0 t2=0"

set_mode 2
check_nb all "g1=1 g2=1 t1=1 t2=1"

# float t1, maximize g1 -> both restore titlebars while t2 and g2 stay borderless
kjs focus_t1 'workspace.activeWindow = workspace.windowList().find(w => w.caption === "t1");'
fire StackletToggleFloat
kjs max_g1 'workspace.windowList().find(w => w.caption === "g1").setMaximize(true, true);'
sleep 1
check_nb floatmax "g1=0 g2=1 t1=0 t2=1"

# unmaximize g1, unfloat t1 -> all 4 borderless again
kjs unmax_g1 'workspace.windowList().find(w => w.caption === "g1").setMaximize(false, false);'
kjs focus_t1b 'workspace.activeWindow = workspace.windowList().find(w => w.caption === "t1");'
fire StackletToggleFloat
sleep 1
check_nb backall "g1=1 g2=1 t1=1 t2=1"

# terminals only -> GUI apps restore, terminals stay borderless
set_mode 1
check_nb terms "g1=0 g2=0 t1=1 t2=1"

# all -> off -> every single window restores
set_mode 2
check_nb all2 "g1=1 g2=1 t1=1 t2=1"
set_mode 0
check_nb off1 "g1=0 g2=0 t1=0 t2=0"

# reload survival: borderless windows remembered via savedState still restore after unload + reload
set_mode 2
check_nb pre_rl "g1=1 g2=1 t1=1 t2=1"
kjs ids 'print("IDS " + JSON.stringify(workspace.windowList().filter(w => w.normalWindow).map(w => String(w.internalId))));'
ids=$(kwin_log | grep -o 'IDS \[.*' | tail -1 | cut -d' ' -f2-)
kwriteconfig6 --file kwinrc --group Script-stacklet --key savedState "{\"modes\":{},\"ratios\":{},\"borderless\":$ids}"
kwriteconfig6 --file kwinrc --group Script-stacklet --key hideTitlebars 0
qdbus6 org.kde.KWin /Scripting org.kde.kwin.Scripting.unloadScript stacklet > /dev/null
qdbus6 org.kde.KWin /KWin org.kde.KWin.reconfigure
sleep 3
check_nb post_rl "g1=0 g2=0 t1=0 t2=0"

kill -0 $KWIN 2>/dev/null || { echo "!! KWin died"; bad=1; }
[ $bad -eq 0 ] && echo PASS || echo FAIL
exit $bad
