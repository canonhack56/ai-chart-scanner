#!/usr/bin/env bash
# Starts AI Chart Scanner. Usage:  ./start.sh            (this computer only)
#                                  HOST=0.0.0.0 ./start.sh   (reachable from other devices on your network)
cd "$(dirname "$0")" || exit 1
if ! command -v node >/dev/null 2>&1; then
  echo "Node.js is not installed. On Ubuntu run:  sudo apt update && sudo apt install -y nodejs"
  echo "(Need version 18 or newer. If 'node -v' shows older, install from https://nodejs.org or use nvm.)"
  exit 1
fi
MAJOR=$(node -p "process.versions.node.split('.')[0]")
if [ "$MAJOR" -lt 18 ]; then echo "Node $MAJOR is too old. Please install Node 18 or newer."; exit 1; fi
exec node server.js
