#!/bin/sh
# Installs a 5-minute self-heal for the network-share mounts, then runs it once.
# Why: one blip on the Beast trips systemd's start limit, the automount goes "failed", and it never retries.
set -e
sudo -n tee /usr/local/bin/hcc-mount-heal >/dev/null <<'EOF'
#!/bin/sh
# 2026-11-02: re-arm any /mnt share automount that systemd gave up on after a network blip.
for u in $(systemctl list-units --all --state=failed --no-legend --plain 'mnt-*' | awk '{print $1}'); do
  systemctl reset-failed "$u"
done
for a in $(systemctl list-unit-files --no-legend --plain 'mnt-*.automount' | awk '{print $1}') $(systemctl list-units --all --no-legend --plain 'mnt-*.automount' | awk '{print $1}'); do
  systemctl is-active --quiet "$a" || systemctl start "$a"
done
exit 0
EOF
sudo -n chmod 755 /usr/local/bin/hcc-mount-heal
sudo -n tee /etc/systemd/system/hcc-mount-heal.service >/dev/null <<'EOF'
[Unit]
Description=HCC re-arm network share mounts after a blip

[Service]
Type=oneshot
ExecStart=/usr/local/bin/hcc-mount-heal
EOF
sudo -n tee /etc/systemd/system/hcc-mount-heal.timer >/dev/null <<'EOF'
[Unit]
Description=HCC re-arm network share mounts every 5 minutes

[Timer]
OnBootSec=2min
OnUnitActiveSec=5min

[Install]
WantedBy=timers.target
EOF
sudo -n systemctl daemon-reload
sudo -n systemctl enable --now hcc-mount-heal.timer
sudo -n systemctl start hcc-mount-heal.service
echo "$(hostname): timer=$(systemctl is-active hcc-mount-heal.timer) failed-mnt=$(systemctl list-units --all --state=failed --no-legend --plain 'mnt-*' | wc -l)"
echo "OneDrive entries: $(ls /mnt/beast/OneDrive 2>/dev/null | wc -l) | Jeff: $(ls /mnt/beast/Jeff 2>/dev/null | wc -l) | Acer jeffl: $(ls /mnt/acer/jeffl 2>/dev/null | wc -l) | Acer Users: $(ls /mnt/acer/Users 2>/dev/null | wc -l)"
