#!/usr/bin/env bash
# Installs AI Chart Scanner as a systemd service so it starts on boot and restarts if it crashes.
# Run on your Ubuntu/Linux server:  sudo ./install-service.sh
set -e
if [ "$(id -u)" -ne 0 ]; then echo "Please run with sudo:  sudo ./install-service.sh"; exit 1; fi
DIR="$(cd "$(dirname "$0")" && pwd)"
RUN_USER="${SUDO_USER:-root}"
NODE_BIN="$(command -v node || true)"
if [ -z "$NODE_BIN" ]; then echo "Node.js not found. Install it first (sudo apt install -y nodejs)."; exit 1; fi
chown -R "$RUN_USER":"$RUN_USER" "$DIR/data" 2>/dev/null || true
cat > /etc/systemd/system/chart-scanner.service <<UNIT
[Unit]
Description=AI Chart Scanner
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
User=$RUN_USER
WorkingDirectory=$DIR
EnvironmentFile=-$DIR/.env
Environment=NODE_ENV=production
ExecStart=$NODE_BIN $DIR/server.js
Restart=always
RestartSec=3

[Install]
WantedBy=multi-user.target
UNIT
systemctl daemon-reload
systemctl enable --now chart-scanner
sleep 1
systemctl --no-pager status chart-scanner | head -n 12 || true
echo
echo "Installed. Setup code for the first admin login:  journalctl -u chart-scanner | grep 'setup code'"
echo "Logs:    journalctl -u chart-scanner -f"
echo "Restart: sudo systemctl restart chart-scanner"
