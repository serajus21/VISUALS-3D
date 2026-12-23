#!/usr/bin/env bash
# Serve Wire-3D at http://localhost:8502
# (IoT-Parts-3D explorers use ports 85xx: Diode-3D 8500, Display-3D 8501, Wire-3D 8502, so all can run at once.)
#   ./run.sh          this computer only (the safe default)
#   ./run.sh --phone  also reachable from a phone on the same Wi-Fi
cd "$(dirname "$0")" || exit 1
BIND=127.0.0.1
for a in "$@"; do
  case "$a" in
    --phone) BIND=0.0.0.0 ;;
  esac
done
echo "Open http://localhost:8502  (Ctrl+C to stop)"
if [ "$BIND" = 0.0.0.0 ]; then
  IP=$(hostname -I | awk '{print $1}')
  echo "On your phone (same Wi-Fi): http://$IP:8502"
  echo "If the phone cannot connect, the firewall may be closing the port: sudo firewall-cmd --add-port=8502/tcp  (lasts until restart)"
fi
python3 -m http.server 8502 --bind "$BIND"
