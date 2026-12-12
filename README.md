# 별빛 지도 — MVP

광해가 적고 오늘 밤 맑은 관측 스팟을 추천하는 웹 서비스. 기획은 [`PLAN.md`](PLAN.md) 참고.

- 접속: **https://54.92.140.8:8000** (자체 서명 인증서 → 브라우저 경고에서 "고급 → 계속"을 한 번 누르면 GPS 사용 가능)
- 관리자: https://54.92.140.8:8000/admin (토큰은 `.env`의 `ADMIN_TOKEN`)

## 구조
```
pipeline/   Python 광해 전처리 (Black Marble → 1km 셀·등급 → DB, XYZ 타일)
server/     Node.js + Express API (TypeScript), 배치 워커
web/        React + Vite (react-leaflet, recharts)
db/         SQL 마이그레이션
deploy/     Nginx 설정, 인증서 생성, 배포 스크립트
```
런타임 구성: Nginx(:8000, HTTPS) → `/` React 빌드, `/tiles` 광해 타일, `/photos` 제보 사진, `/api` → Node(127.0.0.1:3000).
PM2가 `stargaze-api`, `stargaze-worker`를 실행하고 재부팅 시 자동 시작한다.

## 설정 (`.env`)
| 키 | 설명 |
|---|---|
| `DB_*` | 현재 로컬 MariaDB. RDS로 옮길 때 `DB_HOST`만 바꾸고 `cd server && npm run migrate` |
| `DATA_GO_KR_KEY` | 공공데이터포털 **일반 인증키(Decoding)** — 기상청 단기예보, 천문연 월령·출몰시각 |
| `KMA_DAILY_LIMIT` | 기상청 개발계정 일일 한도 (마이페이지 값으로 수정) |
| `VWORLD_KEY` | VWorld 키 — 배경지도(midnight)와 주소 검색. 없으면 OSM 배경 + 주소 검색 비활성 |
| `EARTHDATA_TOKEN` | NASA Earthdata 토큰 — Black Marble 다운로드용 |
| `ADMIN_TOKEN`, `IP_HASH_SALT` | 생성되어 있음 |

키를 바꾼 뒤에는 `cd server && npx pm2 reload ecosystem.config.cjs --update-env`.

## 광해 데이터 갱신
```bash
cd pipeline
./download_blackmarble.sh 2025      # EARTHDATA_TOKEN 필요
./run.sh                            # 추출 → 스카이글로우·등급 → 검증 출력 → DB 적재 → 타일
```
지금 DB와 타일은 **개발용 합성 데이터**(`src/dev_synthetic.py`, 행정동 면적 기반)다. 실제 데이터를 넣으면 같은 셀 ID로 덮어쓰고, 지도 범례의 "개발용 합성 데이터" 표시가 사라진다.
출입 제한 지역(민간인 통제구역 등)은 `restricted_areas` 테이블에 행정동 단위로 추가한다.

## 개발
```bash
cd server && npm run dev          # API (tsx watch)
cd web && npm run dev             # Vite (/api 프록시)
cd server && npm test             # 단위 테스트 (vitest)
./deploy/deploy.sh                # 빌드 → /srv/stargaze/web 배포 → PM2 reload
```
배치 작업 수동 실행: `cd server && node dist/src/worker.js weather-warm|moon-daily|cleanup`

## 알려진 한계
- 공인 IP가 바뀌면 `deploy/gen-cert.sh <새 IP>` 후 `sudo systemctl reload nginx`, VWorld 서비스 URL도 다시 등록.
- 천문연 출몰시각 API의 오퍼레이션 이름(`getLCRiseSetInfo`)과 VWorld WMTS 레이어 ID(`midnight`)는 키 발급 후 실제 호출로 확인이 필요하다. 실패해도 자체 계산·OSM 배경으로 대체된다.
