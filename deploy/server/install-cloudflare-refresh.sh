#!/usr/bin/env bash
# Installs the weekly refresh of the firewall's Cloudflare lists. Run once on the server, from a checkout or after
# copying this directory over:   sudo deploy/server/install-cloudflare-refresh.sh
set -euo pipefail
[ "$(id -u)" -eq 0 ] || { echo "run as root (sudo)" >&2; exit 1; }
here="$(cd "$(dirname "$0")" && pwd)"

install -m 755 "$here/refresh-cloudflare-ips.sh" /usr/local/sbin/refresh-cloudflare-ips

cat >/etc/systemd/system/refresh-cloudflare-ips.service <<'UNIT'
[Unit]
Description=Refresh the firewall's Cloudflare address lists
Wants=network-online.target
After=network-online.target

[Service]
Type=oneshot
ExecStart=/usr/local/sbin/refresh-cloudflare-ips
UNIT

cat >/etc/systemd/system/refresh-cloudflare-ips.timer <<'UNIT'
[Unit]
Description=Weekly refresh of the firewall's Cloudflare address lists

[Timer]
OnCalendar=weekly
RandomizedDelaySec=6h
Persistent=true

[Install]
WantedBy=timers.target
UNIT

systemctl daemon-reload
systemctl enable --now refresh-cloudflare-ips.timer
echo "installed; running it once now:"
systemctl start refresh-cloudflare-ips.service || true
journalctl -u refresh-cloudflare-ips.service -n 5 --no-pager
