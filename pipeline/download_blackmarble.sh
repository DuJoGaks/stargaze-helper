#!/usr/bin/env bash
# NASA LAADS에서 VNP46A4(연간 합성) 한국 타일 2장(h30v05, h31v05)을 내려받는다.
# 사용법: EARTHDATA_TOKEN=<토큰> ./download_blackmarble.sh [연도]   (연도 생략 시 2025)
# 토큰: https://urs.earthdata.nasa.gov → Generate Token (또는 .env 의 EARTHDATA_TOKEN)
set -euo pipefail
cd "$(dirname "$0")"
[ -f ../.env ] && set -a && . ../.env && set +a
YEAR="${1:-2025}"
: "${EARTHDATA_TOKEN:?EARTHDATA_TOKEN 이 필요합니다}"
DEST=../data/raw/blackmarble
mkdir -p "$DEST"
LIST="https://ladsweb.modaps.eosdis.nasa.gov/archive/allData/5200/VNP46A4/$YEAR/001.json"
for TILE in h30v05 h31v05; do
  NAME=$(curl -sf "$LIST" | python3 -c "import sys,json; print(next(x['name'] for x in json.load(sys.stdin)['content'] if '.$TILE.' in x['name']))")
  echo "내려받기: $NAME"
  curl -f -L --retry 3 -H "Authorization: Bearer $EARTHDATA_TOKEN" -o "$DEST/$NAME" \
    "https://ladsweb.modaps.eosdis.nasa.gov/archive/allData/5200/VNP46A4/$YEAR/001/$NAME"
done
# 합성 데이터용 이전 결과와 섞이지 않도록 다른 연도 파일은 지운다
find "$DEST" -name 'VNP46A4*.h5' ! -name "*.A${YEAR}001.*" -delete
ls -la "$DEST"
