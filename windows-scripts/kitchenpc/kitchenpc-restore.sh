#!/bin/bash
# ============================================================================
# KitchenPC (HP TouchSmart 520) - FULL RESTORE after a fresh Ubuntu install.
# Written 2026-09-26 when the HDD was replaced by a Patriot P210 SSD and the box was reinstalled
# by PXE autoinstall. Rebuilds everything the 09-23/24 sessions set up by hand, in its FINAL
# state (docs/computers/kitchenpc_change_log_2026-09-23.md sec.4 + OPEN_ITEMS #202-#205):
#   touchscreen (nwfermi DKMS + daemon + xf86-input-nextwindow), audio + EasyEffects preset,
#   Bluetooth loudspeaker mode, kiosk + app screensaver, launchers (Edge since 2026-11-02, #259).
# The house-network half (ssh, samba, mounts, printer, handoff) is garage-hp-setup.sh; the look
# (panel, theme, no-lock, autologin, Firefox policy) is hcc-desktop-standard.sh.
#
# Run as the desktop user with passwordless sudo, AFTER the package list below is installed:
#   bash kitchenpc-restore.sh           (from a copy of windows-scripts/kitchenpc/ on the HP)
# Idempotent: safe to re-run.
#
# PACKAGES (installed first, 09-26):
#   xubuntu-desktop-minimal lightdm xinput onboard blueman pipewire-audio libspa-0.2-bluetooth
#   pulseaudio-utils pipewire-audio-client-libraries easyeffects calf-plugins lsp-plugins-lv2
#   vlc libreoffice-{writer,calc,impress,draw,gtk3} xfce4-{whiskermenu,clipman}-plugin
#   xfce4-taskmanager mousepad ristretto file-roller gvfs-backends xautolock unclutter
#   fonts-liberation fonts-liberation2 fonts-crosextra-{carlito,caladea} papirus-icon-theme
#   greybird-gtk-theme xprintidle wmctrl xdotool smartmontools alsa-utils lm-sensors
#   build-essential linux-headers-$(uname -r) dkms git autoconf xutils-dev libtool xserver-xorg-dev
#   libc6-i386 pkg-config evtest xserver-xorg-input-evdev
# ============================================================================
set -u
HERE=$(cd "$(dirname "$0")" && pwd)
U=$(id -un); H=$HOME
say() { printf '  %-44s %s\n' "$1" "$2"; }
echo "=== KitchenPC restore on $(hostname) as $U ==="

# ---- 1. TOUCHSCREEN (NextWindow Fermi, USB 1926:0dbe). ALL THREE PIECES ARE REQUIRED. --------
# (1) DKMS module, (2) the 32-bit daemon (needs libc6-i386), (3) the Xorg input driver built from
# source - without (3) the device attaches and creates an input node but never emits. Plus the
# user must be in 'input'. glorang/nwfermi, NOT the old zips on the USB stick.
if ! dkms status 2>/dev/null | grep -q 'nwfermi.*installed'; then
  rm -rf "$H/nwfermi" && git clone -q --depth 1 https://github.com/glorang/nwfermi.git "$H/nwfermi"
  sudo cp -r "$H/nwfermi/usr/src/nwfermi-0.7.0.1" /usr/src/
  # 2026-11-06: upstream's Makefile builds against $(shell uname -r) = the RUNNING kernel, so a kernel
  # update built a module for the OLD kernel and filed it under the new one - touch died at the next
  # reboot (11-04) while dkms said "installed". Make DKMS pass the TARGET kernel's headers.
  sudo sed -i 's#^MAKE\[0\]="make module #MAKE[0]="make module KERNEL_SOURCE=$kernel_source_dir #' /usr/src/nwfermi-0.7.0.1/dkms.conf
  # 2026-11-06 1:00 PM: 44 taps reached the kernel at the right spots, X gave 44 clicks and ZERO motion -
  # the module's malformed type-A multitouch stream sends evdev down the mtdev path. Build single-touch.
  sudo sed -i 's|^#define MULTITOUCH$|// #define MULTITOUCH  /* HCC 2026-11-06: OFF, see check-nwfermi-kernel test 5 */|' /usr/src/nwfermi-0.7.0.1/nw-fermi.c
  sudo dkms add -m nwfermi -v 0.7.0.1 >/dev/null 2>&1
  sudo dkms build -m nwfermi -v 0.7.0.1 >/dev/null 2>&1
  sudo dkms install -m nwfermi -v 0.7.0.1 >/dev/null 2>&1
fi
cd "$H/nwfermi" || exit 1
sudo install -m755 usr/sbin/nwfermi_daemon usr/sbin/fwprod /usr/sbin/
sudo install -m644 etc/udev/rules.d/40-nw-fermi.rules /etc/udev/rules.d/
sudo install -m644 etc/systemd/system/nwfermi@.service /etc/systemd/system/
sudo mkdir -p /etc/X11/xorg.conf.d
sudo install -m644 etc/X11/xorg.conf.d/10-nwfermi.conf /etc/X11/xorg.conf.d/ 2>/dev/null || true
# 🔴 2026-10-26: THE KIT'S OWN 10-nwfermi.conf IS DELIBERATELY OVERWRITTEN BELOW. DO NOT REMOVE.
# The kit ships a single InputClass with MatchProduct + Driver "nextwindow" and NO
# MatchDevicePath. The nwfermi daemon publishes ONE virtual device through THREE nodes
# (mouse0, js0, event7), so that section matched all three and forced the legacy
# out-of-tree driver onto each. X built three devices; two ended up disabled+floating and
# the third spewed "Read error: Resource temporarily unavailable" because that 2010-era
# driver cannot parse evdev packets. Touch MOVED the pointer but never produced a BUTTON
# PRESS. Jeff, 2026-10-26: "The mouse moves but the buttons don't."
# Handing event7 to libinput fixed the buttons and broke the motion instead (udev tags this
# panel ID_INPUT_MOUSE=1, so libinput treats it as a RELATIVE pointer and ignores its
# absolute axes - and it has no EV_REL at all). evdev in Absolute mode is the only one that
# does both: Xorg then logs "Found absolute touchscreen ... type: TOUCHSCREEN".
# The nwfermi DKMS kernel module above is STILL REQUIRED - it creates input7 and was never
# the fault. The xf86-input-nextwindow build below is now unused but harmless.
sudo tee /etc/X11/xorg.conf.d/10-nwfermi.conf >/dev/null <<'NWEOF'
# KitchenPC NextWindow (HP TouchSmart 520) touch panel. Written by kitchenpc-restore.sh.
# 2026-10-26: see the comment block in that script before changing ANY of this.
# Working axes are ABS_X / ABS_Y (0-32767). The ABS_MT_* axes are a malformed type-A
# multitouch stream - no ABS_MT_SLOT, and libevdev throws "double tracking ID in slot 0".
# DO NOT re-add a bare MatchProduct section, and do not put the "nextwindow" driver back.

Section "InputClass"
        Identifier      "Nextwindow Fermi Touchscreen"
        MatchProduct    "Nextwindow Fermi Touchscreen"
        MatchDevicePath "/dev/input/event*"
        Driver          "evdev"
        Option          "Mode" "Absolute"
EndSection

Section "InputClass"
        Identifier      "Nextwindow Fermi - ignore the legacy mouse node"
        MatchProduct    "Nextwindow Fermi Touchscreen"
        MatchDevicePath "/dev/input/mouse*"
        Option          "Ignore" "true"
EndSection

Section "InputClass"
        Identifier      "Nextwindow Fermi - ignore the joystick node"
        MatchProduct    "Nextwindow Fermi Touchscreen"
        MatchDevicePath "/dev/input/js*"
        Option          "Ignore" "true"
EndSection
NWEOF
if [ ! -f /usr/lib/xorg/modules/input/nextwindow_drv.so ]; then
  cd usr/src/xf86-input-nextwindow-0.3.4 && chmod +x autogen.sh
  ./autogen.sh >/tmp/nw-agen.log 2>&1 && make >/tmp/nw-make.log 2>&1 && sudo make install >/tmp/nw-mi.log 2>&1
  sudo cp -f /usr/local/lib/xorg/modules/input/nextwindow_drv.so /usr/lib/xorg/modules/input/
fi
sudo usermod -a -G input "$U"
sudo systemctl daemon-reload; sudo udevadm control --reload-rules; sudo udevadm trigger --subsystem-match=usb --action=add
say "touchscreen driver (3 pieces)" "dkms:$(dkms status 2>/dev/null | grep -c 'nwfermi.*installed') xorg:$(ls /usr/lib/xorg/modules/input/nextwindow_drv.so 2>/dev/null | wc -l)"
# "dkms installed" is NOT proof - it said that through 11-04..11-06 while touch was dead. Check vermagic.
bash "$(dirname "$0")/check-nwfermi-kernel.sh" || echo "!! TOUCH DRIVER CHECK FAILED - see output above"
cd "$H"

# ---- 2. AUDIO (#203 final) ---------------------------------------------------------------
# Hardware gains measured 09-23: two stages were stacked at -24 + -18.75 dB. All playback stages 0 dB.
amixer -q -c 0 sset Master 0dB unmute 2>/dev/null; amixer -q -c 0 sset 'Speaker+LO' 0dB unmute 2>/dev/null
amixer -q -c 0 sset PCM 0dB unmute 2>/dev/null; amixer -q -c 0 sset Capture 40 2>/dev/null
amixer -q -c 0 sset 'Internal Mic Boost' 1 2>/dev/null; sudo alsactl store 0 2>/dev/null
systemctl --user enable --now pipewire.socket pipewire-pulse.socket pipewire pipewire-pulse wireplumber >/dev/null 2>&1
mkdir -p "$H/.local/share/easyeffects/output" "$H/.config/autostart"
cp -f "$HERE/easyeffects-KitchenPC-FINAL-2026-09-24-wide.json" "$H/.local/share/easyeffects/output/KitchenPC.json"
printf '[Desktop Entry]\nType=Application\nName=EasyEffects preset\nExec=sh -c "sleep 12; easyeffects -l KitchenPC"\nX-GNOME-Autostart-enabled=true\n' > "$H/.config/autostart/easyeffects-preset.desktop"
# #203: the HARDWARE sink must be default (the taskbar volume did nothing on easyeffects_sink);
# EasyEffects still captures every app stream.
cat > "$H/.config/autostart/hcc-default-sink.desktop" <<'EOF'
[Desktop Entry]
Type=Application
Name=Default sink = speakers
Exec=sh -c "sleep 20; pactl set-default-sink $(pactl list short sinks | awk '/alsa_output/{print $2; exit}')"
X-GNOME-Autostart-enabled=true
EOF
say "audio gains 0 dB + EasyEffects preset (wide)" "KitchenPC.json"

# ---- 3. BLUETOOTH LOUDSPEAKER (#203) ------------------------------------------------------
sudo mkdir -p /etc/wireplumber/wireplumber.conf.d
sudo tee /etc/wireplumber/wireplumber.conf.d/51-hcc-bluetooth.conf >/dev/null <<'EOF'
# HCC 2026-09-23 - KitchenPC is a wall panel: it must RECEIVE audio from Jeff's phone (a2dp_sink)
# and act as a speakerphone for calls (hfp_hf).
monitor.bluez.properties = {
  bluez5.roles = [ a2dp_sink a2dp_source hfp_hf hfp_ag hsp_hs hsp_ag ]
  bluez5.enable-sbc-xq   = true
  bluez5.enable-msbc     = true
  bluez5.enable-hw-volume = true
  bluez5.hfphsp-backend  = native
  bluez5.autoswitch-profile = true
}
EOF
sudo tee /etc/systemd/system/hcc-bt-loudspeaker.service >/dev/null <<'EOF'
[Unit]
Description=HCC - advertise KitchenPC as a Bluetooth Loudspeaker, not a Computer
# iOS filters its audio picker by Class of Device: a 'Computer' is never offered as a speaker.
# BlueZ ignores Class= in main.conf AND resets the class after registering profiles, so this runs
# LATE and repeats. Proven 2026-09-23. The phone must FORGET and re-pair after a class change.
After=bluetooth.service
Requires=bluetooth.service

[Service]
Type=oneshot
RemainAfterExit=yes
ExecStart=/bin/sh -c 'for d in 15 45 90; do sleep $d; /usr/bin/hciconfig hci0 class 0x240414; done; /usr/bin/bluetoothctl discoverable-timeout 0; /usr/bin/bluetoothctl discoverable on; /usr/bin/bluetoothctl pairable on'

[Install]
WantedBy=bluetooth.target
EOF
sudo systemctl daemon-reload; sudo systemctl enable hcc-bt-loudspeaker >/dev/null 2>&1
command -v hciconfig >/dev/null || say "WARNING" "hciconfig missing - the loudspeaker class cannot be set"
printf '[Desktop Entry]\nType=Application\nName=Bluetooth Manager\nExec=blueman-applet\nX-GNOME-Autostart-enabled=true\n' > "$H/.config/autostart/blueman.desktop"
say "bluetooth loudspeaker mode" "class 0x240414 service + wireplumber roles"

# ---- 4. KIOSK + APP SCREENSAVER (Edge since 2026-11-02, #259) ---------------------------
curl -fsSL https://packages.microsoft.com/keys/microsoft.asc | gpg --dearmor | sudo tee /usr/share/keyrings/microsoft-edge.gpg >/dev/null
echo 'deb [arch=amd64 signed-by=/usr/share/keyrings/microsoft-edge.gpg] https://packages.microsoft.com/repos/edge stable main' | sudo tee /etc/apt/sources.list.d/microsoft-edge.list >/dev/null
sudo apt-get update -qq && sudo apt-get install -y -qq microsoft-edge-stable
sudo mkdir -p /etc/opt/edge/policies/managed
echo '{ "HardwareAccelerationModeEnabled": false, "HideFirstRunExperience": true }' | sudo tee /etc/opt/edge/policies/managed/hcc-205-no-gpu.json >/dev/null
echo '{ "ExtensionInstallForcelist": ["nngceckbapebfimnlniiiahkandclblb;https://clients2.google.com/service/update2/crx"] }' | sudo tee /etc/opt/edge/policies/managed/hcc-bitwarden.json >/dev/null
sudo install -m755 "$HERE/hcc-browser" "$HERE/hcc-kiosk-start" "$HERE/hcc-screensaver" /usr/local/bin/
printf '[Desktop Entry]\nType=Application\nName=HCC Wall Panel\nComment=Bring the Home Command Center up on screen at login and keep it there\nExec=/usr/local/bin/hcc-kiosk-start\nX-GNOME-Autostart-enabled=true\n' > "$H/.config/autostart/hcc-kiosk.desktop"
say "kiosk + screensaver" "/usr/local/bin/hcc-kiosk-start, hcc-screensaver"

# ---- 5. STREAMING LAUNCHERS (#204 - HP DESKTOP ONLY, never in the shared app / iPad) -----
mkdir -p "$H/Desktop"
for L in "Sling TV|https://watch.sling.com" "Braves|https://braves.tv"; do
  n=${L%%|*}; url=${L#*|}
  printf '[Desktop Entry]\nVersion=1.0\nType=Application\nName=%s\nExec=/usr/local/bin/hcc-browser --new-window %s\nIcon=microsoft-edge\nTerminal=false\n' "$n" "$url" > "$H/Desktop/$n.desktop"
  chmod +x "$H/Desktop/$n.desktop"
done

# 🔴 2026-10-26: MARK EVERY DESKTOP LAUNCHER AS TRUSTED, OR THEY DO NOT RUN.
# xfdesktop refuses a .desktop launcher unless the GIO attribute
# `metadata::xfce-exe-checksum` equals the SHA-256 of the file CONTENT. Instead of
# launching it throws "Untrusted application launcher - the desktop file ... is in an
# insecure location and not marked as secure". chmod +x alone is NOT enough. This stamp is
# exactly what that dialog's "Mark As Secure And Launch" button writes. Without it Jeff
# gets the box on EVERY launcher on first use - found 2026-10-26 when he tapped Sling TV
# to watch Fox News with his coffee and got the dialog instead.
# The checksum covers the CONTENT, so editing a launcher correctly invalidates its stamp:
# re-run this loop after changing one. Stamps persist in ~/.local/share/gvfs-metadata.
for f in "$H"/Desktop/*.desktop; do
  [ -e "$f" ] || continue
  chmod +x "$f"
  gio set -t string "$f" metadata::xfce-exe-checksum "$(sha256sum "$f" | cut -d' ' -f1)" 2>/dev/null
done
say "Sling + Braves launchers (desktop)" "Edge, $(ls "$H"/Desktop/*.desktop 2>/dev/null | wc -l) trusted"

# 2026-10-27: xfdesktop CACHES the trust state in memory, so stamping the launchers above
# is not enough on its own - without a reload xfdesktop keeps serving the OLD cache and every
# double-tap on the kitchen touchscreen does nothing. Jeff morning: "I go in the kitchen this
# morning... the fucking computer is still not fixed". The autostart below reloads xfdesktop
# ~5s after every login so a reboot or re-login can never leave the icons dead again.
mkdir -p "$H"/.config/autostart
cat > "$H"/.config/autostart/hcc-xfdesktop-reload.desktop <<'XFDR'
[Desktop Entry]
Type=Application
Name=HCC - reload xfdesktop so icon trust state is fresh
Comment=Yesterday's fix (per-launcher StartupNotify=false and xfce-exe-checksum stamps) did not take effect until xfdesktop was reloaded. Doing it on every login so a reboot/relogin never leaves the kitchen touchscreen with dead icons again.
Exec=bash -c 'sleep 5; xfdesktop --reload'
X-GNOME-Autostart-enabled=true
Hidden=false
XFDR
# And reload it RIGHT NOW so the current session picks the stamps up immediately.
if [ -n "${DISPLAY:-}" ]; then xfdesktop --reload 2>/dev/null & fi
say "xfdesktop trust-cache reload" "autostart written, reload fired"

# ---- 6. CLOCK: Central -------------------------------------------------------------------
sudo timedatectl set-timezone America/Chicago; sudo timedatectl set-ntp true
say "timezone" "$(timedatectl show -p Timezone --value)"

# ---- 7. NETWORK ICON: netplan -> NetworkManager (else the tray shows an X on a working link) --
# Found again 09-26 after the reinstall (subiquity writes a networkd-only config). Applied via
# systemd-run so an SSH session that runs this survives the brief link bounce.
if ! sudo grep -q 'renderer: NetworkManager' /etc/netplan/*.yaml 2>/dev/null; then
  IF=$(ip route show default | awk '{print $5; exit}')
  sudo cp /etc/netplan/00-installer-config.yaml /root/00-installer-config.yaml.bak 2>/dev/null
  printf 'network:\n  version: 2\n  renderer: NetworkManager\n  ethernets:\n    %s:\n      dhcp4: true\n      dhcp-identifier: mac\n      wakeonlan: true\n' "$IF" | sudo tee /etc/netplan/00-installer-config.yaml >/dev/null
  sudo chmod 600 /etc/netplan/00-installer-config.yaml
  sudo netplan generate && sudo systemd-run --unit=hcc-netplan-apply netplan apply
fi
say "network renderer" "NetworkManager"

# ---- 8. SESSION SETTINGS (need the logged-in desktop's D-Bus; re-run this script from the desktop
#         or it prints SKIPPED) - on-screen keyboard pops up on text fields, 12-hour clock --------
if [ -n "${DBUS_SESSION_BUS_ADDRESS:-}" ]; then
  # 09-26: without this, Onboard's auto-show puts an "Enable accessibility now?" box in the middle
  # of the wall panel at every login (seen on the first reboot after the rebuild).
  gsettings set org.gnome.desktop.interface toolkit-accessibility true
  gsettings set org.onboard.auto-show enabled true
  gsettings set org.onboard.auto-show tablet-mode-detection-enabled false 2>/dev/null
  gsettings set org.onboard.auto-show keyboard-device-detection-enabled false 2>/dev/null
  gsettings set org.onboard.icon-palette in-use true; gsettings set org.onboard show-status-icon true
  gsettings set org.onboard.window docking-enabled true; gsettings set org.onboard.window docking-edge bottom
  gsettings set org.onboard start-minimized true
  for p in $(xfconf-query -c xfce4-panel -l 2>/dev/null | grep -E '/plugins/plugin-[0-9]+/digital-(time-)?format$'); do
    xfconf-query -c xfce4-panel -p "$p" -s '%a %b %d, %l:%M %p'
  done
  easyeffects -l KitchenPC >/dev/null 2>&1
  say "keyboard auto-show + 12-hour clock + preset" "applied"
else
  say "SKIPPED session settings" "run again from the desktop session"
fi
sudo systemctl start --no-block hcc-bt-loudspeaker
echo "=== restore done. Next: hcc-desktop-standard.sh (sudo AND as the user in the session), restart lightdm. ==="
