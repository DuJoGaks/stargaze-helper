#!/usr/bin/env bash
# 빌드 후 /srv/stargaze/web 에 배포하고 API·워커를 재시작한다.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
(cd "$ROOT/server" && npm run -s build)
(cd "$ROOT/web" && npm run -s build)
rsync -a --delete "$ROOT/web/dist/" /srv/stargaze/web/
(cd "$ROOT/server" && npx pm2 startOrReload ecosystem.config.cjs)
echo "배포 완료"
