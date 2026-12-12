# 별빛 지도 — MVP

광해가 적고 오늘 밤 맑은 관측 스팟을 추천하는 웹 서비스. 기획은 [`PLAN.md`](PLAN.md) 참고.

- 접속: **https://stargaze-ktw0313.duckdns.org:8000** (Let's Encrypt 정식 인증서)
- 관리자: https://stargaze-ktw0313.duckdns.org:8000/admin (토큰은 `.env`의 `ADMIN_TOKEN`)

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
| `DB_*` | 같은 EC2의 MariaDB 10.5 (RDS 대신 사용) |
| `DATA_GO_KR_KEY` | 공공데이터포털 **일반 인증키(Decoding)** — 기상청 단기예보, 천문연 월령·출몰시각 |
| `KMA_DAILY_LIMIT` | 기상청 개발계정 일일 한도 (마이페이지 값으로 수정) |
| `VWORLD_KEY` | VWorld 키 — 배경지도(midnight)와 주소 검색. 서비스 URL은 `https://stargaze-ktw0313.duckdns.org:8000`로 등록. 없으면 OSM 배경 + 주소 검색 비활성 |
| `EARTHDATA_TOKEN` | NASA Earthdata 토큰 — Black Marble 다운로드용 |
| `DUCKDNS_DOMAIN`, `DUCKDNS_TOKEN` | DuckDNS 서브도메인·토큰 — 고정 주소와 Let's Encrypt 발급용 |
| `BACKUP_BUCKET` | S3 백업 버킷 (`gachon-genai-04-stargaze`) |
| `ADMIN_TOKEN`, `IP_HASH_SALT` | 생성되어 있음 |

키를 바꾼 뒤에는 `cd server && npx pm2 reload ecosystem.config.cjs --update-env`.

## 광해 데이터 갱신
```bash
cd pipeline
./download_blackmarble.sh 2025      # EARTHDATA_TOKEN 필요
./run.sh                            # 추출 → 스카이글로우·등급 → 검증 출력 → DB 적재 → 타일
```
현재 DB와 타일은 **VNP46A4 2025년 실제 데이터**다. `src/dev_synthetic.py`는 토큰 없이 개발할 때 쓰는 합성 데이터 생성기다.
출입 제한 지역(민간인 통제구역 등)은 `restricted_areas` 테이블에 행정동 단위로 추가한다.

## 개발
```bash
cd server && npm run dev          # API (tsx watch)
cd web && npm run dev             # Vite (/api 프록시)
cd server && npm test             # 단위 테스트 (vitest)
./deploy/deploy.sh                # 빌드 → /srv/stargaze/web 배포 → PM2 reload
```
배치 작업 수동 실행: `cd server && node dist/src/worker.js weather-warm|moon-daily|cleanup`

## AWS 리소스
- S3 `gachon-genai-04-stargaze`: 백업 전용 (퍼블릭 차단). `./deploy/backup.sh`로 타일·사진·DB 덤프 업로드
- RDS: 사용하지 않음. SafeRole에 보안그룹·DB 서브넷 그룹 권한이 없어 같은 EC2의 MariaDB를 계속 쓰기로 결정 (2026-12-12). 백업은 S3

## 알려진 한계
- VWorld는 해외 IP를 차단해 이 서버(us-east-1)에서는 호출할 수 없다. 배경지도와 주소 검색은 사용자 브라우저가 직접 호출하고(JSONP), 배경지도를 못 받으면 OSM으로 자동 전환한다.
- 주소는 DuckDNS 도메인 `stargaze-ktw0313.duckdns.org`(`.env`의 `DUCKDNS_*`)이며 부팅 때마다 현재 IP로 갱신된다. 정식 인증서는 `deploy/le-cert.sh`(Let's Encrypt, DNS-01)로 발급하고 systemd 타이머 `acme-renew.timer`가 매일 점검해 자동 갱신한다.
- 공인 IP가 바뀌어도(인스턴스 중지→시작) 부팅 시 `stargaze-ip-sync` 서비스(`deploy/ip-sync.sh`)가 DuckDNS를 새 IP로 갱신하므로 주소·인증서·VWorld 등록은 그대로 쓴다. (정식 인증서가 없을 때만 자체 서명 인증서를 새 IP로 재발급)
- 천문연 출몰시각(`getLCRiseSetInfo`)·월령, 기상청 단기예보, VWorld 배경지도(`midnight`)·주소 검색은 실제 키로 동작 확인됨 (2026-12-12). 외부 API가 실패하면 자체 계산·OSM 배경으로 대체된다.
