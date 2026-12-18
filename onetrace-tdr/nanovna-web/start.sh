#!/bin/sh
set -eu

SCRIPT_DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
cd "$SCRIPT_DIR"

if [ -x ./.venv/bin/python ] && ./.venv/bin/python -c "import serial.tools.list_ports" 2>/dev/null; then
    PYTHON=./.venv/bin/python
elif command -v python3 >/dev/null 2>&1 && python3 -c "import serial.tools.list_ports" 2>/dev/null; then
    PYTHON=python3
else
    echo "Setting up .venv and installing dependencies..." >&2
    python3 -m venv .venv
    ./.venv/bin/pip install -r requirements.txt
    PYTHON=./.venv/bin/python
fi

if [ -n "${DISPLAY:-}${WAYLAND_DISPLAY:-}" ]; then
    exec "$PYTHON" server.py --open "$@"
else
    exec "$PYTHON" server.py "$@"
fi
