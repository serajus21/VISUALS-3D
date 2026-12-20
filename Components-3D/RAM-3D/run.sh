#!/usr/bin/env bash
# Serve RAM-3D at http://localhost:8000 (port 8000, so the explorers can run side by side: RAM 8000, CPU 8001, GPU 8002).
#   ./run.sh              this computer only (the safe default)
#   ./run.sh --phone      also reachable from a phone on the same Wi-Fi (see README, "On a phone")
cd "$(dirname "$0")" || exit 1
BIND=127.0.0.1; WITH_RAM=0
for a in "$@"; do
  case "$a" in
    --phone) BIND=0.0.0.0 ;;
  esac
done
echo "Open http://localhost:8000  (Ctrl+C to stop)"
if [ "$BIND" = 0.0.0.0 ]; then
  IP=$(hostname -I | awk '{print $1}')
  echo "On your phone (same Wi-Fi): http://$IP:8000"
  echo "If the phone cannot connect, the firewall may be closing the port: sudo firewall-cmd --add-port=8000-8002/tcp  (lasts until restart)"
fi
python3 -m http.server 8000 --bind "$BIND"
