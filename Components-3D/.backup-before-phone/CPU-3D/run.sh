#!/usr/bin/env bash
# Serve this folder to your own browser only, at http://localhost:8001
# (8001, so that RAM-3D can run at the same time on 8000.)
#   ./run.sh             CPU-3D only
#   ./run.sh --with-ram  also serve ../RAM-3D on port 8000, for the Instruction journey's last leg
cd "$(dirname "$0")" || exit 1
if [ "$1" = "--with-ram" ] && [ -d ../RAM-3D ]; then
  ( cd ../RAM-3D && python3 -m http.server 8000 --bind 127.0.0.1 >/dev/null 2>&1 ) &
  RAM_PID=$!
  trap 'kill $RAM_PID 2>/dev/null' EXIT
  echo "RAM-3D at http://localhost:8000"
fi
echo "Open http://localhost:8001  (Ctrl+C to stop)"
python3 -m http.server 8001 --bind 127.0.0.1
