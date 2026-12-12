#!/usr/bin/env bash
# 광해 전처리 전체 실행: ./run.sh
set -euo pipefail
cd "$(dirname "$0")/src"
PY=../.venv/bin/python
$PY extract.py
$PY build.py
$PY sanity.py
$PY load_db.py
$PY tiles.py
