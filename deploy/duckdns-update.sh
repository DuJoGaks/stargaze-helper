#!/usr/bin/env bash
# DuckDNS 도메인이 현재 공인 IP를 가리키도록 갱신한다. 사용법: duckdns-update.sh <IP>
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
set -a; . "$ROOT/.env"; set +a
IP="${1:?IP 필요}"
: "${DUCKDNS_DOMAIN:?}" "${DUCKDNS_TOKEN:?}"
R=$(curl -s -m 15 "https://www.duckdns.org/update?domains=${DUCKDNS_DOMAIN%%.duckdns.org}&token=$DUCKDNS_TOKEN&ip=$IP")
[ "$R" = "OK" ] && echo "DuckDNS 갱신: ${DUCKDNS_DOMAIN%%.duckdns.org}.duckdns.org → $IP" || { echo "DuckDNS 갱신 실패: $R"; exit 1; }
