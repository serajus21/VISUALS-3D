#!/usr/bin/env bash
# Serve this folder to your own browser only, at http://localhost:8000
cd "$(dirname "$0")" && echo "Open http://localhost:8000  (Ctrl+C to stop)" && python3 -m http.server 8000 --bind 127.0.0.1
