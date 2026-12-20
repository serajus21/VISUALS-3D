#!/usr/bin/env bash
# Serve M1-3D at http://localhost:8100
# (Apple-3D explorers use ports 81xx, so they can run beside the Components-3D ones on 8000-8003 and 8080.)
#   ./run.sh          this computer only (the safe default)
cd "$(dirname "$0")" || exit 1
echo "Open http://localhost:8100  (Ctrl+C to stop)"
python3 -m http.server 8100 --bind 127.0.0.1
