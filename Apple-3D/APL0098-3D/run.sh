#!/usr/bin/env bash
# Serve APL0098-3D at http://localhost:8101
# (Apple-3D explorers use ports 81xx: M1-3D 8100, APL0098-3D 8101, the Apple-3D home page 8180.)
#   ./run.sh          this computer only (the safe default)
#   ./run.sh --phone  also reachable from a phone on the same Wi-Fi
cd "$(dirname "$0")" || exit 1
BIND=127.0.0.1
for a in "$@"; do
  case "$a" in
    --phone) BIND=0.0.0.0 ;;
  esac
done
echo "Open http://localhost:8101  (Ctrl+C to stop)"
if [ "$BIND" = 0.0.0.0 ]; then
  IP=$(hostname -I | awk '{print $1}')
  echo "On your phone (same Wi-Fi): http://$IP:8101"
  echo "If the phone cannot connect, the firewall may be closing the port: sudo firewall-cmd --add-port=8101/tcp  (lasts until restart)"
fi
python3 -m http.server 8101 --bind "$BIND"
