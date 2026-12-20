#!/usr/bin/env bash
# Serve SSD-3D at http://localhost:8003 (port 8003, so the explorers can run side by side: RAM 8000, CPU 8001, GPU 8002, SSD 8003).
#   ./run.sh              this computer only (the safe default)
#   ./run.sh --with-ram   also serve ../RAM-3D on port 8000, for the links into RAM-3D
#   ./run.sh --phone      also reachable from a phone on the same Wi-Fi (see README, "On a phone")
cd "$(dirname "$0")" || exit 1
BIND=127.0.0.1; WITH_RAM=0
for a in "$@"; do
  case "$a" in
    --phone) BIND=0.0.0.0 ;;
    --with-ram) WITH_RAM=1 ;;
  esac
done
if [ "$WITH_RAM" = 1 ] && [ -d ../RAM-3D ]; then
  ( cd ../RAM-3D && python3 -m http.server 8000 --bind "$BIND" >/dev/null 2>&1 ) &
  RAM_PID=$!
  trap 'kill $RAM_PID 2>/dev/null' EXIT
  echo "RAM-3D at http://localhost:8000"
fi
echo "Open http://localhost:8003  (Ctrl+C to stop)"
if [ "$BIND" = 0.0.0.0 ]; then
  IP=$(hostname -I | awk '{print $1}')
  echo "On your phone (same Wi-Fi): http://$IP:8003"
  echo "If the phone cannot connect, the firewall may be closing the port: sudo firewall-cmd --add-port=8000-8003/tcp  (lasts until restart)"
fi
python3 -m http.server 8003 --bind "$BIND"
