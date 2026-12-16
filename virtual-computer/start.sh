#!/usr/bin/env bash
set -e

rm -f /tmp/.X99-lock
Xvfb :99 -screen 0 1366x768x24 -ac &
sleep 1
fluxbox >/dev/null 2>&1 &
x11vnc -display :99 -forever -shared -rfbport 5900 -nopw -localhost >/dev/null 2>&1 &

exec node /app/server.mjs
