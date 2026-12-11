#!/usr/bin/env bash
set -euo pipefail

[[ $EUID == 0 ]]
systemctl is-active --quiet shashkapro
cd /opt/shashkaPRO
[[ $(git branch --show-current) == main ]]
git fetch --no-tags origin refs/heads/main:refs/remotes/origin/main

umask 022
deploy_script=$(mktemp)
trap 'rm -f "$deploy_script"' EXIT
git show origin/main:ops/contabo-deploy.sh > "$deploy_script"
bash -n "$deploy_script"
install -o root -g root -m 0755 "$deploy_script" /usr/local/sbin/shashkapro-deploy

cat > /etc/systemd/system/shashkapro-auto-deploy.service <<'UNIT'
[Unit]
Description=Update ShashkaPRO from GitHub main
After=network-online.target shashkapro.service
Wants=network-online.target

[Service]
Type=oneshot
StateDirectory=shashkapro-auto-deploy
ExecStart=/usr/local/sbin/shashkapro-deploy --pull
TimeoutStartSec=15min
UNIT

cat > /etc/systemd/system/shashkapro-auto-deploy.timer <<'UNIT'
[Unit]
Description=Check ShashkaPRO releases every minute

[Timer]
OnBootSec=30s
OnUnitInactiveSec=60s
AccuracySec=5s

[Install]
WantedBy=timers.target
UNIT

systemctl daemon-reload
systemctl enable --now shashkapro-auto-deploy.timer
systemctl start shashkapro-auto-deploy.service
systemctl is-active shashkapro-auto-deploy.timer
journalctl -u shashkapro-auto-deploy.service -n 12 --no-pager
