#!/usr/bin/env bash
# 광해 타일·제보 사진·DB 덤프를 S3 백업 버킷으로 올린다.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
set -a; . "$ROOT/.env"; set +a
BUCKET="${BACKUP_BUCKET:-gachon-genai-04-stargaze}"
STAMP=$(date -u +%Y%m%dT%H%MZ)
aws s3 sync /srv/stargaze/tiles "s3://$BUCKET/tiles/" --only-show-errors
aws s3 sync /srv/stargaze/photos "s3://$BUCKET/photos/" --only-show-errors
mysqldump -h"$DB_HOST" -P"$DB_PORT" -u"$DB_USER" -p"$DB_PASSWORD" --single-transaction "$DB_NAME" | gzip \
  | aws s3 cp - "s3://$BUCKET/db/stargaze-$STAMP.sql.gz" --only-show-errors
echo "백업 완료: s3://$BUCKET (db/stargaze-$STAMP.sql.gz)"
