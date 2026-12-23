#!/usr/bin/env bash
# Serve Diode-3D at http://localhost:8500
# (IoT-Parts-3D explorers use ports 85xx, so they can run beside Components-3D (80xx),
#  Apple-3D (81xx) and MicroController-3D (82xx).)
#   ./run.sh          this computer only (the safe default)
#   ./run.sh --phone  also reachable from a phone on the same Wi-Fi
cd "$(dirname "$0")" || exit 1
BIND=127.0.0.1
for a in "$@"; do
  case "$a" in
    --phone) BIND=0.0.0.0 ;;
  esac
done
echo "Open http://localhost:8500  (Ctrl+C to stop)"
if [ "$BIND" = 0.0.0.0 ]; then
  IP=$(hostname -I | awk '{print $1}')
  echo "On your phone (same Wi-Fi): http://$IP:8500"
  echo "If the phone cannot connect, the firewall may be closing the port: sudo firewall-cmd --add-port=8500/tcp  (lasts until restart)"
fi
python3 -m http.server 8500 --bind "$BIND"
