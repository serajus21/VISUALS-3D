#!/usr/bin/env bash
# Serve the VISUALS-3D front page at http://localhost:5500, and every explorer on its usual port,
# so the links between explorers keep working (for example M1-3D -> RAM-3D).
#   ./_unified-data/run.sh            this computer only (the safe default)
#   ./_unified-data/run.sh --phone    also reachable from a phone on the same Wi-Fi
# Ctrl+C stops all of them. Each explorer's own run.sh still works on its own, as before.
cd "$(dirname "$0")/.." || exit 1   # this script lives in _unified-data/; serve VISUALS-3D above it
BIND=127.0.0.1
for a in "$@"; do
  case "$a" in
    --phone) BIND=0.0.0.0 ;;
  esac
done

PIDS=()
trap 'kill "${PIDS[@]}" 2>/dev/null' EXIT
trap 'exit 130' INT TERM

port_busy() { (exec 3<>"/dev/tcp/127.0.0.1/$1") 2>/dev/null; }

if port_busy 5500; then
  echo "Port 5500 is already in use (perhaps this script is running in another terminal)."; exit 1
fi

for pair in Components-3D/RAM-3D:8000 Components-3D/CPU-3D:8001 Components-3D/GPU-3D:8002 Components-3D/SSD-3D:8003 \
            Apple-3D/M1-3D:8100 Apple-3D/APL0098-3D:8101 MicroController-3D/ArduinoUno-3D:8200 \
            MicroController-3D/ESP32-3D:8201 MicroController-3D/STM32-3D:8202; do
  dir=${pair%%:*}; port=${pair##*:}
  [ -d "$dir" ] || continue
  if port_busy "$port"; then
    echo "${dir##*/}: port $port is already in use (perhaps its own run.sh is running); leaving it as it is"
    continue
  fi
  ( cd "$dir" && exec python3 -m http.server "$port" --bind "$BIND" >/dev/null 2>&1 ) &
  PIDS+=($!)
  echo "${dir##*/} at http://localhost:$port"
done

echo
echo "VISUALS-3D: http://localhost:5500  (Ctrl+C stops everything)"
if [ "$BIND" = 0.0.0.0 ]; then
  IP=$(hostname -I | awk '{print $1}')
  echo "On your phone (same Wi-Fi): http://$IP:5500"
  echo "If the phone cannot connect, the firewall may be closing the ports: sudo firewall-cmd --add-port=5500/tcp --add-port=8000-8003/tcp --add-port=8100-8101/tcp --add-port=8200-8202/tcp  (lasts until restart)"
fi
python3 -m http.server 5500 --bind "$BIND"
