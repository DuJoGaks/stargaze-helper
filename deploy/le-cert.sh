#!/usr/bin/env bash
# DuckDNS 도메인으로 Let's Encrypt 정식 인증서를 발급(DNS-01)하고 nginx에 적용한다.
# 80번 포트가 필요 없다. 갱신은 systemd 타이머(acme-renew.timer)가 매일 점검한다.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
set -a; . "$ROOT/.env"; set +a
: "${DUCKDNS_DOMAIN:?}" "${DUCKDNS_TOKEN:?}"
SUB="${DUCKDNS_DOMAIN%%.duckdns.org}"; FQDN="$SUB.duckdns.org"
DIR=/etc/nginx/stargaze-certs
ACME=/root/.acme.sh/acme.sh
if ! sudo test -x $ACME; then
  curl -fsSL https://raw.githubusercontent.com/acmesh-official/acme.sh/master/acme.sh -o /tmp/acme.sh
  (cd /tmp && sudo sh ./acme.sh --install-online --home /root/.acme.sh --nocron >/dev/null || sudo sh ./acme.sh --install --home /root/.acme.sh --nocron)
fi
# 자동 갱신: Amazon Linux 2023에는 cron이 없으므로 systemd 타이머로 매일 점검
sudo tee /etc/systemd/system/acme-renew.service >/dev/null <<UNIT
[Unit]
Description=acme.sh certificate renewal
[Service]
Type=oneshot
ExecStart=$ACME --cron --home /root/.acme.sh
UNIT
sudo tee /etc/systemd/system/acme-renew.timer >/dev/null <<UNIT
[Unit]
Description=Daily acme.sh renewal check
[Timer]
OnCalendar=*-*-* 03:17
Persistent=true
[Install]
WantedBy=timers.target
UNIT
sudo systemctl daemon-reload && sudo systemctl enable --now acme-renew.timer
sudo DuckDNS_Token="$DUCKDNS_TOKEN" $ACME --issue --server letsencrypt --dns dns_duckdns -d "$FQDN" --dnssleep 60 || [ $? -eq 2 ]  # 2 = 이미 유효
sudo $ACME --install-cert -d "$FQDN" --key-file $DIR/key.pem --fullchain-file $DIR/cert.pem --reloadcmd "systemctl reload nginx"
echo "$FQDN" | sudo tee $DIR/LETSENCRYPT >/dev/null
echo "정식 인증서 적용 완료: https://$FQDN:8000"
