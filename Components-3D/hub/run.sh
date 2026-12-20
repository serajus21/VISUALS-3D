#!/usr/bin/env bash
# Serve the Components-3D home page at http://localhost:8080, and the four explorers on their own ports
# (RAM 8000, CPU 8001, GPU 8002, SSD 8003), so the links between explorers keep working.
#   ./hub/run.sh          this computer only (the safe default)
#   ./hub/run.sh --phone  also reachable from a phone on the same Wi-Fi
# Ctrl+C stops all of them. Each explorer's own run.sh still works on its own, as before.
cd "$(dirname "$0")/.." || exit 1   # this script lives in hub/; serve the Components-3D folder above it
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

if port_busy 8080; then
  echo "Port 8080 is already in use (perhaps this script is running in another terminal)."; exit 1
fi

for pair in RAM-3D:8000 CPU-3D:8001 GPU-3D:8002 SSD-3D:8003; do
  dir=${pair%%:*}; port=${pair##*:}
  [ -d "$dir" ] || continue
  if port_busy "$port"; then
    echo "$dir: port $port is already in use (perhaps its own run.sh is running); leaving it as it is"
    continue
  fi
  ( cd "$dir" && exec python3 -m http.server "$port" --bind "$BIND" >/dev/null 2>&1 ) &
  PIDS+=($!)
  echo "$dir at http://localhost:$port"
done

echo
echo "Home page: http://localhost:8080  (Ctrl+C stops everything)"
if [ "$BIND" = 0.0.0.0 ]; then
  IP=$(hostname -I | awk '{print $1}')
  echo "On your phone (same Wi-Fi): http://$IP:8080"
  echo "If the phone cannot connect, the firewall may be closing the ports: sudo firewall-cmd --add-port=8000-8003/tcp --add-port=8080/tcp  (lasts until restart)"
fi
python3 -m http.server 8080 --bind "$BIND"
