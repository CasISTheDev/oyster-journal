#!/bin/bash
# Start the Oyster API on http://127.0.0.1:8000 (local machine only).
cd "$(dirname "$0")"

if [ -d ".venv" ]; then
    source .venv/bin/activate
fi

uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
