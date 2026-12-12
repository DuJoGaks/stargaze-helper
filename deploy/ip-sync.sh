#!/usr/bin/env bash
# 부팅 시 실행(systemd stargaze-ip-sync.service). 공인 IP가 바뀌었으면
# 인증서 재발급 → nginx reload → 문서의 주소 갱신·커밋·푸시까지 처리한다.
# VWorld 서비스 URL 재등록만은 API가 없어 사람이 해야 하므로 안내 파일을 남긴다.
set -uo pipefail
ROOT=/home/ec2-user/stargaze_helper
STATE=/srv/stargaze/public_ip
NOTICE=/srv/stargaze/IP_CHANGED.txt

T=$(curl -s -m 5 -X PUT -H "X-aws-ec2-metadata-token-ttl-seconds: 60" http://169.254.169.254/latest/api/token)
NEW=$(curl -s -m 5 -H "X-aws-ec2-metadata-token: $T" http://169.254.169.254/latest/meta-data/public-ipv4)
[[ "$NEW" =~ ^[0-9]+(\.[0-9]+){3}$ ]] || { echo "공인 IP 조회 실패: '$NEW'"; exit 1; }
OLD=$(cat "$STATE" 2>/dev/null || echo "")
if [ "$OLD" = "$NEW" ]; then
  grep -q '^DUCKDNS_TOKEN=.\+' "$ROOT/.env" && "$ROOT/deploy/duckdns-update.sh" "$NEW"
  echo "IP 변경 없음 ($NEW)"; exit 0
fi
echo "IP 변경: ${OLD:-없음} → $NEW"

if grep -q '^DUCKDNS_TOKEN=.\+' "$ROOT/.env"; then
  "$ROOT/deploy/duckdns-update.sh" "$NEW"
fi
if [ -f /etc/nginx/stargaze-certs/LETSENCRYPT ]; then
  echo "정식 인증서 사용 중 → 인증서 재발급 불필요"
else
  "$ROOT/deploy/gen-cert.sh" "$NEW" && systemctl reload nginx
fi

if [ -n "$OLD" ]; then
  runuser -u ec2-user -- bash -c "
    cd '$ROOT' && sed -i 's/${OLD//./\\.}/$NEW/g' PLAN.md README.md &&
    if git diff --quiet PLAN.md README.md; then echo '문서에 옛 IP 없음 (도메인 사용) → 커밋 생략'; exit 0; fi &&
    git -c user.name=stargaze -c user.email=dev@localhost commit -qm '서비스 주소 갱신: $OLD → $NEW (부팅 시 자동)' PLAN.md README.md &&
    GIT_TERMINAL_PROMPT=0 timeout 60 git push -q || echo '문서 커밋/푸시 실패 (수동 확인 필요)'"
fi
echo "$NEW" > "$STATE"
[ -f /etc/nginx/stargaze-certs/LETSENCRYPT ] && exit 0  # 도메인 접속은 그대로이므로 안내 불필요
cat > "$NOTICE" <<MSG
$(date '+%F %T') 공인 IP 변경: ${OLD:-없음} → $NEW
- 인증서·nginx·문서는 자동 갱신됨. 새 주소: https://$NEW:8000
- 남은 수동 작업: VWorld(https://www.vworld.kr) 인증키 서비스 URL을 https://$NEW:8000 으로 수정
  (수정 전까지 배경지도는 OSM, 주소 검색은 동작하지 않음)
MSG
chown ec2-user "$NOTICE"
