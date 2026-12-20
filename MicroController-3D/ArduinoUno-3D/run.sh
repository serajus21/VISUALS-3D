#!/usr/bin/env bash
# Serve ArduinoUno-3D at http://localhost:8200
# (MicroController-3D explorers use ports 82xx, so they can run beside Components-3D (8000-8003, 8080) and Apple-3D (81xx).)
#   ./run.sh          this computer only (the safe default)
#   ./run.sh --phone  also reachable from a phone on the same Wi-Fi
cd "$(dirname "$0")" || exit 1
BIND=127.0.0.1
for a in "$@"; do
  case "$a" in
    --phone) BIND=0.0.0.0 ;;
  esac
done
echo "Open http://localhost:8200  (Ctrl+C to stop)"
if [ "$BIND" = 0.0.0.0 ]; then
  IP=$(hostname -I | awk '{print $1}')
  echo "On your phone (same Wi-Fi): http://$IP:8200"
  echo "If the phone cannot connect, the firewall may be closing the port: sudo firewall-cmd --add-port=8200/tcp  (lasts until restart)"
fi
python3 -m http.server 8200 --bind "$BIND"
