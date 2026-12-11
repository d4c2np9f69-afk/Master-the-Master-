#!/bin/bash
# Feature test for the four 11-15 defects in hcc-fox-news, run WITHOUT touching Jeff's kitchen
# screen (it is 2 AM and he is asleep - rule 6). The REAL watch) branch is executed; only the
# things that reach hardware are stubbed, and every stubbed call is recorded so the test can
# assert on what the script WOULD have done to the screen.
# quiet() itself is not stubbed as a behaviour claim - its arithmetic was unit-tested across all
# 24 hours separately. Here it is forced so each branch can be reached deterministically.
set -u
D="$(cd "$(dirname "$0")" && pwd)"
SRC="${SRC_OVERRIDE:-$D/hcc-fox-news.new}"
T="$D/fox-test-home"; rm -rf "$T"; mkdir -p "$T/.local/state" "$T/.config/hcc"
echo "https://watch.sling.com/1/channel/e78cd8c7cca443cba7a70c6008c0291f/browse" > "$T/.config/hcc/fox-news-url"
ACTIONS="$T/actions"

# build a testable copy: real code, stubbed hardware, inserted just before the case statement
cat > "$T/stubs.sh" <<'STUBS'
# ---- TEST STUBS (inserted by test_fox_news.sh, never shipped) -------------------
# Everything that reaches hardware is replaced and RECORDED, so the test can assert on what
# the script would have done to Jeff's kitchen screen. The decision logic above is untouched.
playing(){ return ${FAKE_PLAYING:-1}; }
# 2026-11-15: the root-cause fix for #281. unsilence() raises the PLAYER'S OWN volume, which is
# what was actually wrong (volume 0, measured). It must be tried BEFORE any prompt press or
# reload, and when it works nothing may touch the screen at all.
unsilence(){ echo "UNSILENCE" >> "$ACTIONS"; return ${FAKE_UNSILENCE:-1}; }
win(){ printf '%s' "${FAKE_WIN-0x0deadbee}"; }
idle_min(){ echo "${FAKE_IDLE:-0}"; }
quiet(){ return ${FAKE_QUIET:-1}; }
sling_url(){ printf '%s' "${FAKE_URL-https://watch.sling.com/1/channel/e78cd8c7cca443cba7a70c6008c0291f/browse}"; }
sling_title(){ printf '%s' "${FAKE_TITLE-Sling TV}"; }
prompts(){ echo "PROMPTS" >> "$ACTIONS"; }
fullscreen(){ echo "FULLSCREEN $*" >> "$ACTIONS"; }
click(){ echo "CLICK $*" >> "$ACTIONS"; return 1; }
goto(){ echo "GOTO $1" >> "$ACTIONS"; }
xdotool(){ echo "XDOTOOL $*" >> "$ACTIONS"; }
wmctrl(){ case "$*" in *-l*) return 0;; esac; echo "WMCTRL $*" >> "$ACTIONS"; }
pactl(){ echo "PACTL $*" >> "$ACTIONS"; }
xprintidle(){ echo $(( ${FAKE_IDLE:-0} * 60000 )); }
hcc_browser(){ echo "BROWSER $*" >> "$ACTIONS"; }
hcc-browser(){ echo "BROWSER $*" >> "$ACTIONS"; }
sleep(){ :; }
# --------------------------------------------------------------------------------
STUBS

awk -v stub="$T/stubs.sh" '
  /^case "\$1" in$/ && !done { while ((getline l < stub) > 0) print l; done=1 }
  { print }
' "$SRC" > "$D/fox-under-test.sh"
bash -n "$D/fox-under-test.sh" || { echo "HARNESS BROKE THE SCRIPT"; exit 1; }

run(){ # run <label> <arg> ; env: FAKE_*
  : > "$ACTIONS"
  HOME="$T" ACTIONS="$ACTIONS" bash "$D/fox-under-test.sh" "$2" >/dev/null 2>&1
  echo "--- $1"
  echo "    actions: $(tr '\n' ';' < "$ACTIONS" | sed 's/;$//')"
  echo "    log    : $(tail -1 "$T/.local/state/hcc-fox-news.log" 2>/dev/null | cut -c1-150)"
  echo "    armed  : $([ -f "$T/.local/state/hcc-fox-news.on" ] && echo yes || echo no)"
}
acted(){ grep -qE 'PROMPTS|F5' "$ACTIONS"; }
fail=0
chk(){ if [ "$2" = "$3" ]; then echo "    PASS  $1"; else echo "    FAIL  $1 (want $3, got $2)"; fail=$((fail+1)); fi; }

echo "=========== A. QUIET HOURS, SILENT, NOBODY THERE  (the 43-hour storm) ==========="
touch "$T/.local/state/hcc-fox-news.on"; echo 4 > "$T/.local/state/hcc-fox-news.miss"   # n=5 = an ACTING cycle, so untouched proves the GUARD
FAKE_QUIET=0 FAKE_PLAYING=1 FAKE_IDLE=26 run "quiet + silent + X idle 26 min" watch
chk "does NOT touch the screen" "$(acted && echo touched || echo untouched)" "untouched"
chk "disarms so it cannot loop all night" "$([ -f "$T/.local/state/hcc-fox-news.on" ] && echo armed || echo disarmed)" "disarmed"
chk "says WHY in the log" "$(grep -c 'QUIET HOURS' "$T/.local/state/hcc-fox-news.log")" "1"

echo "=========== A2. QUIET HOURS BUT SOMEBODY IS AT THE SCREEN ==========="
touch "$T/.local/state/hcc-fox-news.on"; rm -f "$T/.local/state/hcc-fox-news.quiet-tried" "$T/.local/state/hcc-fox-news.miss"
echo 1 > "$T/.local/state/hcc-fox-news.miss"
FAKE_QUIET=0 FAKE_PLAYING=1 FAKE_IDLE=0 run "quiet + silent + somebody present" watch
chk "ONE recovery attempt is allowed" "$(acted && echo touched || echo untouched)" "touched"
echo 4 > "$T/.local/state/hcc-fox-news.miss"   # acting cycle again
FAKE_QUIET=0 FAKE_PLAYING=1 FAKE_IDLE=0 run "same night, second check" watch
chk "and then it stops (no storm)" "$(acted && echo touched || echo untouched)" "untouched"

echo "=========== B. AUDIO IS FLOWING - NEVER INTERFERE, WHATEVER IS ON ==========="
touch "$T/.local/state/hcc-fox-news.on"; rm -f "$T/.local/state/hcc-fox-news.quiet-tried"; echo 4 > "$T/.local/state/hcc-fox-news.miss"
FAKE_QUIET=1 FAKE_PLAYING=0 FAKE_IDLE=0 FAKE_TITLE="Watch Ancient Aliens | S8 E9" run "Jeff's own channel playing" watch
chk "leaves his stream completely alone" "$(acted && echo touched || echo untouched)" "untouched"
chk "stays armed" "$([ -f "$T/.local/state/hcc-fox-news.on" ] && echo armed || echo disarmed)" "armed"

echo "=========== C. DAYTIME SILENCE - THE OLD BEHAVIOUR MUST SURVIVE ==========="
touch "$T/.local/state/hcc-fox-news.on"; echo 1 > "$T/.local/state/hcc-fox-news.miss"
FAKE_QUIET=1 FAKE_PLAYING=1 FAKE_IDLE=0 run "daytime, 2nd silent check" watch
chk "still clears prompts and reloads" "$(acted && echo touched || echo untouched)" "touched"

echo "=========== D. THE BOUND - IT MUST GIVE UP, NOT RELOAD FOR TWO DAYS ==========="
touch "$T/.local/state/hcc-fox-news.on"; echo 59 > "$T/.local/state/hcc-fox-news.miss"
FAKE_QUIET=1 FAKE_PLAYING=1 FAKE_IDLE=0 run "60th consecutive silent check" watch
chk "gives up instead of reloading" "$(acted && echo touched || echo untouched)" "untouched"
chk "disarms" "$([ -f "$T/.local/state/hcc-fox-news.on" ] && echo armed || echo disarmed)" "disarmed"
chk "logs GAVE UP" "$(grep -c 'GAVE UP' "$T/.local/state/hcc-fox-news.log")" "1"

echo "=========== E. WINDOW CLOSED = JEFF TURNED IT OFF (must still work) ==========="
touch "$T/.local/state/hcc-fox-news.on"
FAKE_QUIET=1 FAKE_PLAYING=1 FAKE_IDLE=0 FAKE_WIN="" run "no Sling window" watch
chk "hands off until tomorrow" "$(grep -c 'window closed' "$T/.local/state/hcc-fox-news.log")" "1"
chk "disarms" "$([ -f "$T/.local/state/hcc-fox-news.on" ] && echo armed || echo disarmed)" "disarmed"

echo "=========== F. THE REAL ROOT CAUSE - SILENT BECAUSE volume=0, NOT BECAUSE DEAD ==========="
# MEASURED 11-15 10:4x: paused=false muted=false volume=0 readyState=4, currentTime advancing.
# The stream was playing the whole time. A reload cannot move a volume slider, so 170 "no sound"
# retries were all true and all aimed at the wrong layer. Raising the volume must be tried FIRST,
# and when it works the screen must not be touched at all.
touch "$T/.local/state/hcc-fox-news.on"; echo 1 > "$T/.local/state/hcc-fox-news.miss"
FAKE_QUIET=1 FAKE_PLAYING=1 FAKE_UNSILENCE=0 FAKE_IDLE=0 run "silent, raising the volume fixes it" watch
chk "tries to raise the volume" "$(grep -c UNSILENCE "$ACTIONS")" "1"
chk "does NOT press or reload once audible" "$(acted && echo touched || echo untouched)" "untouched"
chk "stays armed" "$([ -f "$T/.local/state/hcc-fox-news.on" ] && echo armed || echo disarmed)" "armed"
chk "clears the miss counter" "$([ -f "$T/.local/state/hcc-fox-news.miss" ] && echo kept || echo cleared)" "cleared"
chk "says so in the log" "$(grep -c "raising the player's volume" "$T/.local/state/hcc-fox-news.log")" "1"

echo "--- and when raising the volume does NOT help, the old recovery must still run"
touch "$T/.local/state/hcc-fox-news.on"; echo 1 > "$T/.local/state/hcc-fox-news.miss"
FAKE_QUIET=1 FAKE_PLAYING=1 FAKE_UNSILENCE=1 FAKE_IDLE=0 run "silent, volume was not the problem" watch
chk "still clears prompts and reloads" "$(acted && echo touched || echo untouched)" "touched"
chk "tried the volume first anyway" "$(grep -c UNSILENCE "$ACTIONS")" "1"

echo
if [ "$fail" -eq 0 ]; then echo "ALL CHECKS PASSED"; else echo "$fail CHECK(S) FAILED"; exit 1; fi
