#!/usr/bin/env bash
# 공인 IP용 자체 서명 인증서 생성. IP가 바뀌면 다시 실행하고 nginx를 reload 한다.
set -euo pipefail
IP="${1:?사용법: gen-cert.sh <공인IP>}"
DIR=/etc/nginx/stargaze-certs
sudo mkdir -p "$DIR"
sudo openssl req -x509 -nodes -newkey rsa:2048 -days 825 \
  -keyout "$DIR/key.pem" -out "$DIR/cert.pem" \
  -subj "/CN=$IP" -addext "subjectAltName=IP:$IP"
echo "인증서 생성 완료: $DIR (IP=$IP)"
