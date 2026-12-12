# 별빛 지도 — 광해 회피 천체관측 스팟 추천 웹 플랫폼 기획서

> 웹 서비스 기획 · 3-Tier 웹 아키텍처 (React on S3+CloudFront / Node.js on EC2 / RDS MySQL)
> 범위: 기능 명세 · 데이터 파이프라인 · UX · 아키텍처 (비즈니스 모델 제외)
> 서비스: https://stargaze-ktw0313.duckdns.org:8000 (MVP) · 소스: https://github.com/DuJoGaks/stargaze-helper

---

## 1. 개요

### 1.1 문제 정의
천체관측·은하수 촬영을 하려면 빛공해가 적은 장소, 맑은 하늘, 달이 없는 시간대라는 세 조건이 동시에 맞아야 한다. 현재 관측자는 다음과 같이 따로 흩어진 정보를 직접 조합한다.

- 광해 지도 사이트(해외 서비스, 한국 지명·도로 정보 부족)
- 기상청 예보 (지역 단위, 관측 관점의 해석 없음)
- 월령·월출몰 표
- 블로그·카페의 "가 봤더니 가로등이 생겼다" 식 후기

결국 후보지를 골라도 실제로 가 봐야(발품) 알 수 있고, 헛걸음이 잦다.

**왜 한국에서 특히 필요한가**
- 2016년 세계 인공 밤하늘 밝기 지도 연구(Falchi 외, *Science Advances*)는 G20 국가 중 **국토 면적 대비 빛공해가 가장 심한 나라로 이탈리아와 한국**을 꼽았다. 한국에서는 "어두운 곳"이 좁고 흩어져 있어 찾는 비용이 크다.
- 국내 빛공해 민원은 2019년 6,605건에서 2022년 7,574건으로 3년 만에 약 14.7% 늘었다 (세계일보, 2024-03-21).
- 시민 관측 연구(2011~2022)에 따르면 밤하늘은 **매년 평균 9.6%씩 밝아졌고**, 가로등의 LED 전환이 주된 요인으로 지목된다 (경향신문, 2025-01-20). 한 번 찾은 관측지도 몇 년 안에 나빠질 수 있다는 뜻이다.

### 1.2 기존 서비스 분석
관측자가 주로 쓰는 서비스를 "광해 지도 / 관측 날씨 / 통합 지수" 세 갈래로 나눠 조사했다 (2026-12 기준).

| 서비스 | 제공 기능 | 데이터 출처 | 한국 사용자에게 부족한 점 |
|---|---|---|---|
| **Light Pollution Map** (lightpollutionmap.info) | VIIRS 연간 합성·World Atlas 2015 광해 지도, SQM·Bortle 환산, 위성 구름 영상, 달 위젯, "가장 가까운 어두운 곳 찾기" | NASA Black Marble 2.0(VNP46A4/VJ146A4), 크라우드 SQM 측정값 | 영어 전용. 구름은 **실시간 위성 영상일 뿐 예보가 아니다**. 어두운 곳 찾기는 "실험적" 기능이고 휴대폰에서는 쓸 수 없으며, 날씨·달을 반영하지 않는다. 운영자 스스로 하늘 밝기 모델이 "모든 곳에서 100% 정확하지 않다", 청백색(LED) 빛을 과소평가한다고 밝힌다 |
| **Clear Outside** (clearoutside.com) | 시간별 구름(저·중·고층) 7일 예보, Good/OK/Bad 신호등, 지점별 Bortle·SQM 추정, 박명·달 시각 | 민간 Meteosource Weather API (모델·해상도 미공개). 광해 추정 방법도 미공개 | 영어 전용. 기상청 예보를 쓰지 않는다. 사용자가 **이미 정한 한 지점**의 날씨만 보여 주고, "어디로 갈지"는 추천하지 않는다. 앱 리뷰에는 위치 검색 오류, 기본 위치가 개발사 소재지(영국 데번)로 잡히는 문제가 보고된다 |
| **Astrospheric** | 천문 전용 구름·투명도·시상 예보 | 캐나다 RDPS 모델(+GFS) | **미국·캐나다 전용**. RDPS 모델 범위 밖이라 한국에서는 쓸 수 없다고 개발사가 명시한다 |
| **Windy** | 다중 모델(ECMWF·GFS 등) 구름 지도, 고도별 구름(메테오그램) | 해외 전 지구 모델 | 범용 기상 도구라 광해·달을 반영한 관측 판단은 사용자가 직접 해야 한다. 국내 사용자들은 "구름 %만 보지 말고 고도별로 봐야 한다", "당일 기상청 위성 영상을 보고 장소를 정한다"며 여러 도구를 함께 쓴다 (디시인사이드, SLR클럽) |
| **별바라기** (iOS, 국내 개인 개발) | 한국어 별 관측 지수(0~100%), 3일 전망, 월출몰·달 위상·운량·미세먼지, 위젯 | 앱 페이지에 출처 미표기 | 국내 서비스지만 **사용자가 고른 지점의 지수만** 보여 준다. 광해 지도와 장소 추천, 현장 제보가 없다. 지수가 19~05시 **평균**이라 짧게 맑아지는 시간을 놓친다. iOS 전용 |
| 기상청 날씨누리 / 천문연 천문우주정보 | 공식 동네예보(5km), 월령·출몰·박명 | 기상청·천문연 원천 자료 | 정확한 국내 원천 자료지만 **천체관측 관점의 해석(지수)과 광해 정보가 없다**. 사용자가 사이트를 오가며 직접 조합해야 한다 |

**실사용 후기에서 드러난 문제**
- *"예보상 구름이 없다고 해서 갔지만 산간엔 제법 구름이 많아 쉽지 않았다"* (정선, 사진 동호인 앱 게시글): 넓은 격자의 해외 전 지구 모델로는 산간 국지 구름을 잡기 어렵다.
- *"일반 날씨는 맑게 나와도 높은 곳에 구름이 있어 실제로는 망하는 경우가 있다"* (디시인사이드 디지털사진 갤러리): 범용 앱의 구름 수치를 관측 판단으로 바꾸려면 전문 지식이 필요하다.
- *"출발 당일 낮에 기상청 기상위성 영상을 보고 어디 갈지 정한다"* (SLR클럽): 숙련자도 해외 앱과 기상청 자료를 손으로 대조한다.
- Light Pollution Map 계열 앱 리뷰에는 "데이터가 오래됐다", "Bortle 등급이 실제와 다르다"는 지적이 반복된다 (앱 리뷰 집계 사이트 기준, 일화성 자료).

### 1.3 기존 서비스의 공백과 우리 서비스의 차별점
| 공백 | 근거 | 우리 서비스의 대응 |
|---|---|---|
| ① **장소 추천이 없다** | 모든 서비스가 "사용자가 고른 지점"의 날씨·광해만 보여 준다. 유일한 탐색 기능(LPM 어두운 곳 찾기)도 실험적이며 날씨·달을 무시한다 | 반경 N km 안 1km 격자 전체를 광해·날씨·달로 함께 평가해 **Top 5 스팟과 최적 시간대**를 추천 (F3) |
| ② **광해 지도와 관측 날씨가 분리돼 있다** | LPM은 날씨 예보가 없고, Clear Outside·Windy·별바라기는 광해 지도가 없다 | 광해 등급 + 기상청 예보 + 달을 하나의 **통합 관측 지수**로 합침 (F2) |
| ③ **국내 공식 예보를 쓰지 않는다** | Clear Outside는 민간 해외 API, Astrospheric은 북미 전용, Windy는 전 지구 모델 | **기상청 단기예보**(5km 격자, 1시간 간격)와 **천문연** 월령·출몰·박명을 원천 자료로 사용 (5.1절) |
| ④ **한국어·국내 지명 미지원** | LPM·Clear Outside 모두 영어 전용 | 한국어 UI, 셀마다 "시군구 읍면동" 이름, 카카오맵·네이버지도 길찾기 연결 (F1, F3) |
| ⑤ **위성 광해 자료의 한계** | VIIRS는 LED(청백색) 빛을 과소평가하고 연 1회 갱신된다. 밤하늘은 매년 약 9.6%씩 밝아지는 추세 | 위성이 못 잡는 신규 조명·출입 통제를 **최근 방문자 현장 제보**로 보완 (F5). 또 셀 하나의 휘도가 아니라 주변 50km의 스카이글로우를 합산해 등급을 매김 (5.2절) |
| ⑥ **밤 평균 점수의 함정** | 별바라기는 19~05시 평균으로 지수를 계산한다 | 천문박명 구간의 **시간별 점수**와 최고 시각을 제시하고, 1시간 단위 타임라인으로 근거를 보여 줌 (F2, F4) |

> 조사 한계: 국내 커뮤니티의 "출입 통제·신규 조명으로 헛걸음했다"는 구체적인 후기는 이번 조사에서 확보하지 못했다. 발표 전에 천문 동호회 카페나 설문으로 보강하면 문제 정의가 더 단단해진다.

### 1.4 서비스 목표
한국 육지 전역을 1km 격자로 나누고, **고정 광해 등급 + 기상청 단기예보 + 달 정보**를 하나의 **통합 관측 지수(0~100)** 로 합쳐 "지금 내 위치에서 N km 안, 오늘 밤 가장 좋은 곳과 시간"을 바로 알려 준다. 최근 방문자의 현장 제보로 위성 데이터가 담지 못하는 변화(출입 통제, 신규 조명)를 보완한다.

### 1.5 범위
| 포함 | 제외 |
|---|---|
| 한국(남한) 육지 1km 격자 | 해외, 해상 |
| 핵심 기능 5종 명세 (F1~F5) | 수익화·마케팅·운영 조직 |
| 데이터 파이프라인·아키텍처·DB·API 설계, 단일 EC2 MVP 구현 (12장) | CloudFront·RDS 기반 운영 배포 |

### 1.6 예상 사용자 규모
국내 천체관측 인구를 직접 집계한 공식 통계는 없어, 확인 가능한 지표로 범위를 추정한다.

| 층 | 근거 | 규모 |
|---|---|---|
| 핵심 관측자 (장비 보유, 원정 관측) | 한국아마추어천문학회 천문지도사 1~3급 약 3,300명(2025.11), 천체사진 동호회 카페 회원 수천 명 | 약 1만 명 |
| 입문·체험층 (별 보러 가는 일반인) | 과천과학관 천체투영관 연 약 15만 명, 대전시민천문대·김해천문대 각 연 10만 명 이상 | 연 수십만 명 |

**MVP 목표**: 핵심 관측자의 10%와 입문층 일부를 더해 **월간 이용자(MAU) 약 3,000명, 맑은 주말 밤 동시 접속 약 100명**으로 가정한다. 이 규모라면 단일 EC2와 기상청 개발계정 일일 한도(10,000회)로 충분하다. 추천 1회에 기상 격자 약 10~20개를 조회하고 1시간 캐시를 쓰기 때문이다.

---

## 2. 사용자 시나리오

**페르소나 A — 은하수 촬영 입문자 (서울 거주, 자차)**
금요일 오후, 앱을 열고 "반경 50km · 오늘 밤"을 선택한다. 추천 Top 5 중 1위인 "경기 가평군 북면 #48213 — 82점, 최적 01:00~03:00"을 눌러 시간대별 그래프를 본다. 23시까지는 구름이 많고 1시 이후 맑아지는 것을 확인한 뒤, 최근 30일 제보에 "출입 통제" 배지가 없는 것을 보고 카카오맵 길찾기로 출발한다.

**페르소나 B — 현장 방문자 (제보자)**
추천받은 장소에 도착했더니 새로 생긴 캠핑장 조명이 밝다. 앱의 셀 상세에서 "신규 조명" 유형으로 제보하고 사진을 첨부한다. GPS가 셀 근처이므로 "현장 인증" 배지가 붙는다.

---

## 3. 기능 명세

### F1. 광해 지도 오버레이
| 항목 | 내용 |
|---|---|
| 설명 | NASA Black Marble 연간 합성 자료로 추정한 하늘 밝기를 5단계 색상 타일로 지도 위에 반투명 오버레이 |
| 데이터 | 사전 생성 XYZ PNG 타일 (`/tiles/lp/{version}/{z}/{x}/{y}.png`, zoom 6~12) |
| 상호작용 | 오버레이 on/off, 투명도 슬라이더(0~100%), 범례(1~5등급) 표시 |
| 지도 탭 | 탭한 지점이 속한 1km 셀을 하이라이트하고 셀 상세 시트를 연다 |
| 비고 | 등급은 서비스 자체 등급이며 Bortle 척도가 아님을 범례에 명시 |

### F2. 통합 관측 지수
| 항목 | 내용 |
|---|---|
| 설명 | 셀 × 시각 단위로 광해·하늘상태·달 영향을 종합한 0~100점 지수 |
| 산출 단위 | 1시간. 관측일 D의 "밤" = D 일몰 ~ D+1 일출, 점수 산출은 **천문박명 구간**(태양 고도 ≤ −18°)만 |
| 셀 대표 점수 | 그 밤 시각별 점수의 **최댓값** + 최적 시간대(최댓값과 같은 점수가 이어지는 구간) |
| 선택 가능 날짜 | 오늘 ~ +2일 (단기예보 범위 내). 예보가 없는 시각은 "예보 없음"으로 표시하고 점수 미산출 |
| 상세 규칙 | 4장 참조 |

### F3. 반경 N km 스팟 추천
| 항목 | 내용 |
|---|---|
| 입력 | 출발 위치(현재 GPS / 주소 검색 / 지도 중심), 반경 N ∈ {10, 20, 30, 50} km, 날짜 |
| 출력 | Top 5 셀 카드: 셀 이름, 거리, 대표 점수, 최적 시간대, 점수 분해(광해/하늘/달), 최근 30일 제보 배지 |
| 알고리즘 | 2단계 (5.4절) — ① 광해 기준 후보 50개 → ② 후보에만 기상 조회 후 지수 계산 |
| 다양성 규칙 | Top 5끼리는 서로 3km 이상 떨어지도록 선택 (인접 셀 중복 추천 방지) |
| 길찾기 | 카드의 "길찾기" → 카카오맵/네이버지도 앱 딥링크 (셀 중심 좌표) |

### F4. 시간대별 관측 타임라인
| 항목 | 내용 |
|---|---|
| 설명 | 선택 셀의 그 날 밤(일몰~일출) 1시간 단위 그래프 |
| 표시 요소 | ① 하늘상태/강수 막대(맑음·구름많음·흐림·강수 색 구분) ② 달 고도 곡선(°, 지평선 0° 기준선) ③ 달 조도(월령) 표기 ④ 시각별 통합 지수 곡선 ⑤ 천문박명 구간 음영 |
| 부가 정보 | 일몰·일출, 천문박명 시작·종료, 월출·월몰 시각, 월령 (천문연 출처 표기) |
| 라이브러리 | Recharts (ComposedChart: Bar + Line + ReferenceArea) |

### F5. 현장 광해 변곡점 제보
| 항목 | 내용 |
|---|---|
| 작성 | 익명 닉네임 + 글 비밀번호(수정/삭제용) + 유형 + 본문(≤1,000자) + 사진 1장(선택) |
| 유형 | `CLOSED` 출입 통제 · `NEW_LIGHT` 신규 조명 · `ACCESS` 접근·주차 문제 · `GOOD` 양호(관측 좋았음) |
| 현장 인증 | 작성 시 브라우저 GPS가 셀 중심에서 1.5km 이내면 "현장 인증" 배지 (선택 사항, 원 좌표는 저장하지 않고 거리만 저장) |
| 사진 | S3 presigned URL로 임시 경로에 업로드 → 서버가 EXIF 제거·리사이즈 후 공개 경로로 이동 |
| 신선도 | 최근 30일 제보는 지도 셀 마커·추천 카드에 배지(경고/양호)로 강조, 이후에는 상세 목록에만 표시 |
| 점수 영향 | **없음**. 표시 전용 (악의적·오래된 제보로 추천이 왜곡되는 것을 막기 위함) |
| 어뷰징 대응 | IP당 작성 제한(10분에 3건), 신고 3건 이상이면 자동 숨김 → 관리자 검토 후 복구/삭제 |
| 수정/삭제 | 글 비밀번호 확인 (bcrypt) |
| 관리자 | 숨김 제보 목록 조회, 복구/삭제 (관리자 토큰 인증) |

### 비기능 요구사항
| 항목 | 목표 |
|---|---|
| 응답 시간 | 추천 API p95 2초 이하 (캐시 적중 시 300ms 이하) |
| 외부 API 한도 | 기상청 개발계정 일일 한도(본 문서는 10,000회로 가정, 활용신청 화면에서 확정) 안에서 동작, 일일 사용량 계측 |
| 가용성 | 외부 API 장애 시에도 광해 기반 결과는 제공 (10장) |
| 개인정보 | 회원가입 없음, IP는 솔트 해시로만 저장, 사진 EXIF(위치) 제거, 제보자 GPS 원 좌표 미저장 |
| 접근성/환경 | 모바일 우선, 다크 기본 + 레드 모드(암적응 보호) |

---

## 4. 통합 관측 지수 상세

### 4.1 계산식
```
입력: 셀 c, 시각 t (천문박명 구간 내)

게이트:  PTY(t) ≠ 0 (강수 있음)  또는  SKY(t) = 4 (흐림)   →  score = 0

통과 시:
  score = 100 × ( 0.5 × L(c) + 0.3 × S(t) + 0.2 × M(t) )

  L(c)  광해 점수  : 등급 1→1.0, 2→0.75, 3→0.5, 4→0.25, 5→0
  S(t)  하늘 점수  : SKY=1 맑음→1.0, SKY=3 구름많음→0.4
  M(t)  달 점수    : 1 − k × max(0, sin(h))
                     k = 달 조도(밝은 면 비율, 0~1), h = 달 고도
                     달이 지평선 아래면 M = 1.0
```
가중치(0.5/0.3/0.2), 등급 환산표, 하늘 점수표는 서버 설정 파일(`config/score.json`)로 분리해 코드 수정 없이 조정할 수 있게 한다.

### 4.2 설계 근거
- **게이트 + 가중합**: 단순 가중합이면 흐린 날에도 광해가 좋은 곳이 높은 점수를 받는 문제가 생긴다. 흐림·강수는 관측 불가이므로 0점으로 막고, 관측이 가능한 경우에만 품질 차이를 가중합으로 나타낸다.
- **광해 50%**: 날씨와 달은 날마다 바뀌지만 장소 선택에서 사용자가 통제할 수 있는 변수는 광해뿐이므로 가장 크게 둔다.
- **달 = 조도 × sin(고도)**: 보름달이라도 지평선 근처면 영향이 작고, 높이 뜰수록 하늘 전체가 밝아지는 경향을 단순하게 근사한다.
- **기상청 구름 정보의 한계**: 단기예보는 구름량 %가 아닌 하늘상태 코드(1 맑음 / 3 구름많음 / 4 흐림)를 제공하므로 3단계 점수로 환산한다.

### 4.3 계산 예시
| 사례 | 광해 등급 | 하늘 | 강수 | 달 (조도, 고도) | 계산 | 점수 |
|---|---|---|---|---|---|---|
| A | 2 (0.75) | 맑음 (1.0) | 없음 | 0.6, 30° → M=1−0.6×0.5=0.70 | 100×(0.375+0.30+0.14) | **81.5** |
| B | 1 (1.0) | 구름많음 (0.4) | 없음 | 지평선 아래 → M=1.0 | 100×(0.50+0.12+0.20) | **82.0** |
| C | 4 (0.25) | 맑음 (1.0) | 없음 | 1.0, 60° → M=1−0.866=0.134 | 100×(0.125+0.30+0.027) | **45.2** |
| D | 1 (1.0) | 흐림 | 없음 | — | 게이트 | **0** |
| E | 1 (1.0) | 맑음 | 비 | — | 게이트 | **0** |

---

## 5. 데이터 파이프라인

### 5.1 외부 데이터 소스
| 데이터 | 출처 | 형식/해상도 | 갱신 | 수집 방식 |
|---|---|---|---|---|
| 야간 위성 휘도 | NASA Black Marble **VNP46A4** (연간 합성), LAADS DAAC | HDF5, 15″(약 500m), 타일 h30v05·h31v05 | 연 1회 | 오프라인 전처리 (Python) |
| 단기예보 | 기상청 단기예보 조회서비스(`VilageFcstInfoService_2.0`)의 단기예보조회 `getVilageFcst` (공공데이터포털) | JSON/XML, 5km×5km 격자(nx, ny, Lambert 정각원추도법), 1시간 간격, 글피(D+3)까지 | 1일 8회 (02·05·08·11·14·17·20·23시 발표, 발표 +10분 이후 제공) | 온디맨드 + 캐시 + 워밍 |
| 월령 | 한국천문연구원 월령 정보 (`LunPhInfoService`) — 양력 연·월·(일) 입력, `lunAge` 응답 | XML, 일 단위, 위치 무관 | 1일 1회 | 배치 |
| 출몰시각·박명 | 한국천문연구원 출몰시각 정보 (`RiseSetInfoService`) — **위치별(위경도) 조회** 기능으로 일출·일몰, 월출·남중·월몰, 시민·항해·천문박명(`astm`/`aste`) 응답 | XML, 일 단위 | 셀 상세 조회 시 | 온디맨드 + 캐시 |
| 시각별 달 고도·조도, 추천용 박명 | 서버 계산 (`astronomy-engine` npm) — 천문연 API는 시각별 고도를 주지 않음 | 임의 시각·좌표 | 요청 시 | 실시간 계산 |
| 행정구역 경계 | 통계청 SGIS / 국토지리정보원 읍면동 경계 SHP | 폴리곤 | 연 1회 | 오프라인 전처리 |
| 배경지도·지오코딩 | 국토교통부 VWorld (WMTS, 지오코더 API) | EPSG:3857 타일 | — | 프론트 직접 / 지오코딩은 백엔드 프록시 |

### 5.2 오프라인 광해 전처리 (연 1회, 개발자 로컬 Python)
```mermaid
flowchart LR
  A[VNP46A4 HDF5<br/>h30v05, h31v05] --> B[휘도 레이어 추출<br/>Snow-Free 합성]
  B --> C[모자이크 + EPSG:5179<br/>1km 평균 리샘플]
  C --> D[해상 픽셀 광원 제외<br/>집어등 노이즈 제거]
  D --> E[거리 감쇠 커널 합성<br/>반경 50km, w = d^-2.5]
  E --> F[추정 하늘 밝기<br/>sky_brightness]
  F --> G[육지 마스크 +<br/>분위수 5등급]
  G --> H1[cells.csv<br/>등급·중심좌표·nx/ny·행정명]
  G --> H2[컬러 래스터 → EPSG:3857<br/>gdal2tiles z6~12]
  H1 -->|LOAD DATA| DB[(RDS MySQL)]
  H2 -->|aws s3 sync| S3[(S3 /tiles/lp/v2025)]
```

| 단계 | 처리 내용 | 도구 |
|---|---|---|
| 1. 추출 | VNP46A4(Collection 2.0)의 `AllAngle_Composite_Snow_Free` 휘도(nW·cm⁻²·sr⁻¹) 레이어 추출, 두 타일 모자이크. 타일은 10°×10°(2400×2400픽셀)이며, 품질 레이어 `AllAngle_Composite_Snow_Free_Quality`로 저품질 픽셀을 제외한다. Collection 1(v001)은 `ushort`·scale 0.1로 저장되고 2.0은 포화 방지를 위해 부동소수점으로 바뀌었으므로, 읽을 때 dtype과 scale_factor 속성을 확인한다 | `h5py`, `rasterio` |
| 2. 격자화 | EPSG:5179(UTM-K)로 재투영, 1km 셀 평균값으로 리샘플 | `rasterio.warp` |
| 3. 광원 정제 | 해상 픽셀은 광원에서 제외 (동해 오징어잡이 집어등이 연간 합성에도 강하게 남아 해안 셀을 과대평가하는 것을 방지) | 해안선 마스크 |
| 4. 스카이글로우 추정 | 셀마다 반경 50km 안의 휘도를 거리^−2.5 가중치로 합산 (Walker 법칙 근사, 자기 셀 거리는 0.5km로 하한). 위성은 그 지점에서 위로 나가는 빛만 재므로, 시골이라도 대도시 방향 하늘이 밝은 현상을 반영하기 위함 | FFT 합성곱 (`scipy.signal.fftconvolve`) |
| 5. 등급화 | 남한 육지 셀만 남기고 `sky_brightness`의 분위수 20/40/60/80%를 경계로 1(가장 어두움)~5등급 부여. 경계값은 데이터셋 버전 테이블에 기록 | `numpy` |
| 6. 셀 메타데이터 | 셀 중심 위경도, 기상청 격자(nx, ny) 변환(LCC 공식), 읍면동 경계 SHP 공간 조인으로 "시도·시군구·읍면동" 이름 부여 | `pyproj`, `geopandas` |
| 7. 산출물 | `cells.csv` → `LOAD DATA LOCAL INFILE`로 적재 / 컬러 타일 → S3 버전 경로에 업로드 (새 연도 데이터는 새 버전 경로, 프론트 설정에서 버전 전환) | `gdal2tiles.py`, AWS CLI |

규모 추정: 남한 육지 1km 셀 약 10만 개, CSV 약 10MB, 타일 z6~12 약 수만 장(수백 MB 이하).

### 5.3 온라인 데이터 흐름

#### (1) 기상 데이터 — 온디맨드 + 발표 주기 캐시
- **캐시 키**: `(nx, ny, base_date, base_time)`. 현재 시각 기준 "최신 제공 가능 발표"(발표 시각 + 10분 경과분)를 계산해 해당 키가 DB에 있으면 재사용하고, 없으면 기상청을 호출해 적재한다.
- **중복 호출 방지**: 같은 키에 대한 동시 요청은 Node 프로세스 내 in-flight Promise 맵으로 하나로 합친다.
- **필요 항목만 저장**: `SKY`, `PTY`, `POP`(참고용) 카테고리만 시각별 행으로 저장한다.
- **워밍 배치**: 각 발표 +15분에 최근 7일간 조회된 상위 300개 격자를 미리 갱신한다.
- **호출 예산 (개발계정 한도를 일 10,000회로 가정)**: 워밍 최대 2,400회(300×8) + 온디맨드 7,600회. `api_quota` 카운터가 9,500회를 넘으면 신규 호출을 멈추고 직전 발표본(stale)으로 응답하며 화면에 "예보 갱신 지연"을 표시한다.
- **정리**: 48시간이 지난 발표본은 일 1회 삭제한다.

#### (2) 달 데이터
- **월령**: 매일 00:10에 천문연 월령 정보 API로 오늘~+3일의 `lunAge`를 받아 `moon_daily`에 저장한다 (월령은 위치와 무관).
- **셀 상세 타임라인**: 셀 상세를 열 때 천문연 출몰시각 정보의 위치별 조회 기능으로 셀 중심 좌표의 일몰·천문박명(`aste`/`astm`)·일출·월출·월몰을 받아 `astro_events`에 `(cell_id, date)` 단위로 캐시하고, 타임라인 헤더와 천문박명 음영 구간에 쓴다 (출처: 한국천문연구원).
- **추천 계산**: 후보 셀 수십 개마다 천문연 API를 부르지 않도록, 추천 시의 천문박명 구간과 모든 시각별 달 고도·조도는 `astronomy-engine`으로 서버에서 계산한다. 셀 1개 × 15시간 계산은 1ms 수준이라 캐시하지 않는다. 서버 계산값과 천문연 값의 차이는 수 분 이내여야 하며, 개발 단계에서 표본 셀로 검증한다.
- **장애 대체**: 천문연 API가 실패하면 월령·출몰·박명 모두 서버 계산값으로 대체하고 출처 표기를 "자체 계산"으로 바꾼다.

### 5.4 추천 알고리즘 (2단계)
```mermaid
sequenceDiagram
  participant U as 사용자(React)
  participant CF as CloudFront
  participant API as Node API (EC2)
  participant DB as RDS MySQL
  participant KMA as 기상청 API

  U->>CF: GET /api/recommendations?lat&lon&radius=50&date
  CF->>API: (/api/* 동작, 캐시 없음)
  API->>API: 위경도 → EPSG:5179 (proj4)
  API->>DB: 1단계: 바운딩박스 + 거리 필터<br/>ORDER BY sky_brightness ASC LIMIT 50
  DB-->>API: 후보 셀 50개 (nx, ny 포함)
  API->>DB: 후보의 (nx,ny) 중복 제거 → 캐시 조회
  alt 캐시 없음
    API->>KMA: getVilageFcst (격자별)
    KMA-->>API: SKY/PTY 시계열
    API->>DB: weather_hourly 적재
  end
  API->>API: 2단계: 셀별 천문박명 구간 계산<br/>시각별 지수 → 최댓값·최적 시간대
  API->>API: 점수 내림차순 + 3km 다양성 규칙 → Top 5
  API->>DB: Top 5 셀의 최근 30일 제보 유형 집계
  API-->>U: Top 5 카드 데이터
```
- **1단계 쿼리**: 셀 테이블의 정수 좌표 `(x_km, y_km)`에 복합 인덱스를 두고 `x_km BETWEEN x0−N AND x0+N AND y_km BETWEEN ...`으로 범위를 좁힌 뒤 유클리드 거리 ≤ N으로 거른다 (평면 좌표계라 구면 거리 계산이 필요 없음). 50km 반경은 최대 약 7,900개 셀이다.
- **기상 호출 수**: 후보 50개 셀이 속한 5km 격자는 중복 제거 후 보통 20~40개이며, 캐시가 적중하면 0회다.
- **반경 상한 50km**: 반경 100km면 기상 격자 후보가 늘어 호출 한도를 위협하고, 2시간 이상 운전 거리는 "근처 스팟"이라는 목적에도 맞지 않는다.
- **알려진 한계**: 광해 상위 50개 밖의 셀은 날씨가 아무리 좋아도 추천되지 않는다. 광해 가중치가 50%이므로 실사용상 손실이 작다고 판단한다.

---

## 6. 시스템 아키텍처

### 6.1 구성도
```mermaid
flowchart TB
  user([사용자 브라우저<br/>모바일 우선])
  subgraph Edge
    CF[CloudFront<br/>단일 도메인 · ACM 인증서]
  end
  subgraph Presentation[Presentation Tier]
    S3[(S3 버킷 · OAC<br/>/ : React 빌드<br/>/tiles/* : 광해 타일<br/>/photos/* : 제보 사진)]
  end
  subgraph VPC
    subgraph Public[퍼블릭 서브넷]
      EC2[EC2<br/>Nginx → Node.js API · PM2<br/>+ 배치 워커 프로세스]
    end
    subgraph Private[프라이빗 서브넷]
      RDS[(RDS MySQL 8)]
    end
  end
  ext1[기상청 단기예보 API]
  ext2[천문연 API]
  ext3[VWorld 지오코더]
  vw[VWorld WMTS 배경지도]

  user --> CF
  user -.배경 타일.-> vw
  CF -- "기본 / tiles / photos" --> S3
  CF -- "/api/*" --> EC2
  EC2 --> RDS
  EC2 --> ext1 & ext2 & ext3
  EC2 -- 사진 이동·presign --> S3
```

### 6.2 CloudFront 동작(Behavior)
| 경로 | 오리진 | 캐시 정책 | 비고 |
|---|---|---|---|
| `/api/*` | EC2 (HTTP 80) | 캐시 안 함, 쿼리스트링·`X-Forwarded-For` 전달 | 같은 도메인이라 CORS 불필요 |
| `/tiles/*` | S3 | 1년 (버전 경로로 무효화 불필요) | |
| `/photos/*` | S3 | 1일 | 공개 경로만 노출, 임시 업로드 경로는 미노출 |
| 기본 `*` | S3 | `index.html` 짧게, 해시 붙은 에셋은 1년 | 403/404 → `/index.html` (SPA 라우팅 `/cell/:id`) |

### 6.3 Tier별 책임
| Tier | 구성 | 책임 |
|---|---|---|
| Presentation | React (Vite) + react-leaflet + Recharts, S3+CloudFront | 지도·오버레이 렌더링, 추천/상세 바텀시트, 타임라인 차트, 제보 폼, 레드 모드 |
| Application | Node.js (Express) on EC2, Nginx 리버스 프록시, PM2 프로세스 2개(`api`, `worker`) | 좌표 변환, 추천·지수 계산, 외부 API 수집·캐시, 제보 CRUD·어뷰징 제어, 사진 후처리(sharp), 지오코딩 프록시 |
| Data | RDS MySQL 8 (프라이빗 서브넷) | 셀·광해 등급, 기상·달 캐시, 제보·신고, API 사용량 |

### 6.4 배치 작업 (worker 프로세스, `node-cron`)
| 작업 | 주기 | 내용 |
|---|---|---|
| `weather-warm` | 매일 02:15, 05:15, … 23:15 | 인기 격자 상위 300개 예보 갱신 |
| `moon-daily` | 매일 00:10 | 천문연 월령 수집 (오늘~+3일) |
| `cleanup` | 매일 04:00 | 48시간 지난 예보 삭제, 7일 지난 임시 사진(`/tmp-uploads`) 삭제 |

### 6.5 보안
- RDS 보안그룹은 EC2 보안그룹에서 오는 3306만 허용하고, 퍼블릭 접근을 끈다.
- EC2 보안그룹 80 포트는 CloudFront 관리형 프리픽스 리스트(`com.amazonaws.global.cloudfront.origin-facing`)에서 오는 요청만 허용하고, 22 포트 대신 SSM Session Manager를 쓴다.
- CloudFront가 붙이는 비밀 커스텀 헤더를 Nginx에서 확인해 직접 접근을 한 번 더 막는다.
- DB 비밀번호·외부 API 키는 SSM Parameter Store(SecureString)에 두고, VWorld 지오코딩 키는 백엔드 프록시로 숨긴다.
- S3는 OAC로만 읽을 수 있게 하고, presigned PUT은 `tmp-uploads/` 접두사·5MB 이하·`image/jpeg|png`만 허용한다.

---

## 7. 데이터 모델

### 7.1 ERD
```mermaid
erDiagram
  light_datasets ||--o{ cells : "등급 산출"
  cells ||--o{ reports : "제보 대상"
  cells ||--o{ astro_events : "출몰·박명 캐시"
  reports ||--o{ report_flags : "신고"
  cells }o--|| weather_fetches : "nx,ny 매핑"
  weather_fetches ||--o{ weather_hourly : "발표별 시계열"

  light_datasets {
    SMALLINT id PK
    VARCHAR product "VNP46A4"
    SMALLINT data_year
    JSON grade_thresholds "분위수 경계"
    VARCHAR tile_path "/tiles/lp/v2025"
    DATETIME processed_at
    BOOLEAN is_active
  }
  cells {
    INT id PK
    SMALLINT x_km "EPSG:5179 km 인덱스"
    SMALLINT y_km
    DECIMAL lat "셀 중심"
    DECIMAL lon
    SMALLINT kma_nx
    SMALLINT kma_ny
    VARCHAR sido
    VARCHAR sigungu
    VARCHAR emd
    FLOAT sky_brightness
    TINYINT lp_grade "1~5"
    SMALLINT dataset_id FK
  }
  weather_fetches {
    SMALLINT nx PK
    SMALLINT ny PK
    DATE base_date PK
    CHAR base_time PK "0200 등"
    DATETIME fetched_at
    DATETIME last_requested_at
    INT request_count "워밍 대상 선정용"
  }
  weather_hourly {
    SMALLINT nx PK
    SMALLINT ny PK
    DATE base_date PK
    CHAR base_time PK
    DATETIME fcst_at PK
    TINYINT sky "1,3,4"
    TINYINT pty "0~4"
    TINYINT pop "%"
  }
  moon_daily {
    DATE date PK
    DECIMAL lun_age "월령"
    VARCHAR source "KASI|COMPUTED"
  }
  astro_events {
    INT cell_id PK
    DATE date PK
    TIME sunset
    TIME aste "천문박명(저녁)"
    TIME astm "천문박명(아침, 다음날)"
    TIME sunrise
    TIME moonrise
    TIME moonset
    VARCHAR source "KASI|COMPUTED"
  }
  reports {
    BIGINT id PK
    INT cell_id FK
    ENUM type "CLOSED,NEW_LIGHT,ACCESS,GOOD"
    VARCHAR body
    VARCHAR nickname
    CHAR password_hash "bcrypt"
    CHAR ip_hash "salted SHA-256"
    INT onsite_distance_m "NULL 허용"
    BOOLEAN onsite_verified
    VARCHAR photo_key
    ENUM status "VISIBLE,HIDDEN,DELETED"
    SMALLINT flag_count
    DATETIME created_at
    DATETIME updated_at
  }
  report_flags {
    BIGINT id PK
    BIGINT report_id FK
    CHAR ip_hash
    VARCHAR reason
    DATETIME created_at
  }
  api_quota {
    DATE date PK
    VARCHAR provider PK "KMA|KASI|VWORLD"
    INT call_count
  }
```

### 7.2 주요 인덱스·제약
| 테이블 | 인덱스 / 제약 | 용도 |
|---|---|---|
| `cells` | `UNIQUE (x_km, y_km)` | 반경 검색 범위 조건, 좌표 → 셀 조회 |
| `cells` | `INDEX (kma_nx, kma_ny)` | 기상 조인 |
| `weather_hourly` | PK `(nx, ny, base_date, base_time, fcst_at)` | 발표본 단위 조회 |
| `reports` | `INDEX (cell_id, status, created_at DESC)` | 셀별 최근 제보, 30일 배지 집계 |
| `reports` | `INDEX (ip_hash, created_at)` | IP당 작성 제한 검사 |
| `report_flags` | `UNIQUE (report_id, ip_hash)` | 같은 IP 중복 신고 방지 |

---

## 8. REST API 명세

공통: 기본 경로 `/api`, JSON, 시각은 KST ISO-8601, 오류 형식 `{ "error": { "code": "...", "message": "..." } }`.

### 8.1 조회
| 메서드 | 경로 | 파라미터 | 응답 요약 |
|---|---|---|---|
| GET | `/recommendations` | `lat, lon, radius(10/20/30/50), date(YYYY-MM-DD)` | Top 5 셀: `cellId, name, distanceKm, score, bestWindow{from,to}, breakdown{light,sky,moon}, recentReports{CLOSED,NEW_LIGHT,ACCESS,GOOD}`, `weatherStale` |
| GET | `/cells/at` | `lat, lon` | 해당 좌표의 셀 요약 (육지 밖이면 404) |
| GET | `/cells/:id` | `date` | 셀 정보 + 그 밤의 대표 점수·최적 시간대 |
| GET | `/cells/:id/timeline` | `date` | `sun{sunset,astroDusk,astroDawn,sunrise}`, `moon{lunAge,moonrise,moonset,source}`, `hours[{at, sky, pty, moonAlt, moonIllum, isAstroNight, score}]` |
| GET | `/cells/:id/reports` | `page, size` | 제보 목록 (VISIBLE만) |
| GET | `/report-badges` | `bbox(minLat,minLon,maxLat,maxLon)` | 화면 영역 안에서 최근 30일 제보가 있는 셀 목록과 유형 (지도 마커용) |
| GET | `/geocode` | `q` | VWorld 지오코딩 프록시 결과 (주소 → 좌표) |

응답 예시 — `GET /api/recommendations?lat=37.57&lon=126.98&radius=50&date=2026-12-12`
```json
{
  "date": "2026-12-12",
  "origin": { "lat": 37.57, "lon": 126.98 },
  "weatherStale": false,
  "items": [
    {
      "cellId": 48213,
      "name": "경기 가평군 북면 #48213",
      "lat": 37.912, "lon": 127.541,
      "distanceKm": 47.3,
      "score": 82.0,
      "bestWindow": { "from": "2026-12-13T01:00+09:00", "to": "2026-12-13T03:00+09:00" },
      "breakdown": { "lightGrade": 1, "light": 1.0, "sky": 0.4, "moon": 1.0 },
      "recentReports": { "CLOSED": 0, "NEW_LIGHT": 0, "ACCESS": 1, "GOOD": 2 }
    }
  ]
}
```

### 8.2 제보
| 메서드 | 경로 | 요청 본문 | 비고 |
|---|---|---|---|
| POST | `/uploads/presign` | `{ contentType, size }` | `{ url, key }` (tmp-uploads/, 5분 유효) |
| POST | `/reports` | `{ cellId, type, body, nickname, password, photoKey?, position?{lat,lon,accuracy} }` | IP 작성 제한 검사 → 거리 계산 후 `onsite_verified` 설정(좌표는 버림) → 사진이 있으면 EXIF 제거·리사이즈 후 `photos/`로 이동 |
| PATCH | `/reports/:id` | `{ password, type?, body? }` | 비밀번호 불일치 403 |
| DELETE | `/reports/:id` | `{ password }` | 소프트 삭제 (`DELETED`) |
| POST | `/reports/:id/flags` | `{ reason }` | IP당 1회, `flag_count ≥ 3`이면 `HIDDEN` |

### 8.3 관리자 (헤더 `Authorization: Bearer <ADMIN_TOKEN>`)
| 메서드 | 경로 | 내용 |
|---|---|---|
| GET | `/admin/reports?status=HIDDEN` | 숨김 제보 목록 |
| PATCH | `/admin/reports/:id` | `{ status: "VISIBLE" \| "DELETED" }` 복구/삭제 |

### 8.4 오류 코드
| 코드 | HTTP | 상황 |
|---|---|---|
| `OUT_OF_COVERAGE` | 404 | 좌표가 남한 육지 셀 밖 |
| `DATE_OUT_OF_RANGE` | 400 | 오늘~+2일 밖 |
| `RATE_LIMITED` | 429 | IP 작성 제한 초과 |
| `WRONG_PASSWORD` | 403 | 제보 비밀번호 불일치 |
| `UPSTREAM_UNAVAILABLE` | 200 + `weatherStale:true` | 기상청 장애·한도 초과 (오류 대신 이전 발표본으로 응답) |

---

## 9. UX 설계

### 9.1 정보 구조
```
/ (지도 홈)
├─ 상단 바: 날짜 칩(오늘/내일/모레) · 반경 칩(10/20/30/50km) · 검색 · 레드 모드 토글
├─ 지도: VWorld midnight 배경 + 광해 오버레이 + 제보 배지 마커 + 추천 셀 핀(1~5)
├─ 하단 시트 (접힘/반펼침/펼침)
│   └─ 추천 Top 5 카드 목록
└─ /cell/:id (셀 상세 시트, 지도 위에 겹침, 공유 가능한 URL)
    ├─ 헤더: 셀 이름 · 대표 점수 · 최적 시간대 · 길찾기 버튼
    ├─ 점수 분해 바 (광해/하늘/달)
    ├─ 타임라인 차트
    ├─ 제보 목록 (최근 30일 강조) + "제보하기" 버튼
    └─ 제보 작성 폼 (모달)
```

### 9.2 화면 와이어프레임 (텍스트)
```
┌─────────────────────────────┐   ┌─────────────────────────────┐
│ [오늘▾] [50km▾]   🔍   ☾/🔴 │   │ ← 경기 가평군 북면 #48213    │
│                             │   │   82점 · 최적 01–03시  [길찾기]│
│     (광해 오버레이 지도)     │   │ 광해 ████████████ 1등급      │
│        ①      ②             │   │ 하늘 ████░░░░░░ 구름많음     │
│   ◎내 위치    ③  ④  ⑤       │   │ 달   ██████████ 지평선 아래  │
│         ⚠(제보 배지)        │   │ ┌─ 타임라인 ─────────────┐ │
├─────────── ═══ ─────────────┤   │ │▒▒▒▒██████████▒▒▒ 천문박명│ │
│ 오늘 밤 추천 · 반경 50km     │   │ │ ☁☁☁ ☀ ☀ ☀ ☀ ☁  하늘    │ │
│ ① 가평 북면 82점 47km 01–03시│   │ │ ─╲___         달 고도   │ │
│ ② 포천 이동면 78점 44km ...  │   │ │ 18 20 22 00 02 04 06     │ │
│ ③ ...                       │   │ └─────────────────────────┘ │
└─────────────────────────────┘   │ 제보 (최근 30일 2건) [제보하기]│
                                  │ ✅ 양호 · 별지기 · 현장인증 3일전│
                                  └─────────────────────────────┘
```

### 9.3 주요 흐름과 상태 처리
| 상황 | 처리 |
|---|---|
| 첫 진입 | 위치 권한을 요청하고, 허용되면 현재 위치·반경 30km·오늘로 자동 추천 |
| 위치 권한 거부 | "출발지 검색" 입력창을 열고 VWorld 지오코딩으로 좌표를 얻는다. 검색 없이 닫으면 지도 중심 좌표 사용 |
| 반경 내 추천이 모두 0점 | "오늘 밤은 반경 내 관측이 어렵습니다" 안내 + 날짜 변경 또는 반경 확대 버튼 + 광해 등급 기준 목록(날씨 무관) 제공 |
| 기상 데이터 지연(stale) | 카드 상단에 "예보 갱신 지연 · HH:mm 발표 기준" 배너 |
| 해상/해외 탭 | "서비스 범위(남한 육지) 밖입니다" 토스트 |
| 예보 범위 밖 시각 | 타임라인에서 회색 처리 + "예보 없음" |
| 로딩 | 카드 스켈레톤, 지도는 오버레이 타일부터 즉시 표시 |

### 9.4 야간 현장 사용성
- 기본 다크 테마, 배경지도는 VWorld `midnight` 레이어.
- **레드 모드**: 화면 전체에 적색 필터(CSS `filter` + 적색 팔레트 변수)를 적용하고 밝기를 낮춰 암적응을 보호한다. 설정은 `localStorage`에 저장한다.
- 큰 터치 영역(최소 44px), 장갑 착용을 고려한 칩 위주 입력, 텍스트 입력은 제보 작성 시에만.

### 9.5 접근성
- 광해 5등급 색상은 색각 이상을 고려한 순차 팔레트(밝기 차 위주)를 쓰고, 범례에 숫자 등급을 함께 표기한다.
- 점수는 색상 외에 숫자로 항상 표시하고, 차트에는 시각별 값 표(스크린리더용)를 함께 제공한다.

---

## 10. 예외 처리와 한계

| 구분 | 내용 | 대응 |
|---|---|---|
| 위성 자료 한계 | 연간 합성이라 최근 신규 조명은 다음 해에 반영되고, 휘도는 하늘 밝기를 직접 잰 값이 아님 | 자체 등급임을 명시, 현장 제보로 보완 |
| 예보 해상도 | 기상청 5km 격자라 1km 셀 5×5개가 같은 하늘 예보를 공유 | 타임라인에 "5km 격자 예보" 표기 |
| 구름 정보 | %가 아닌 3단계 코드 | 4.2절 환산 규칙 |
| 외부 API 장애 | 기상청·천문연·VWorld 장애 | 기상: 이전 발표본 사용 / 달: 서버 계산으로 대체 / 지오코딩: 지도 중심으로 대체 |
| 호출 한도 | 기상청 개발계정 일일 한도 (10,000회 가정) | `api_quota` 계측, 9,500회 초과 시 stale 모드 |
| 접근성 미검증 | 셀은 지형·도로·사유지 여부를 모름 | 길찾기는 셀 중심 좌표 기준임을 안내, 제보 유형 `ACCESS`로 보완 |
| 현장 인증 위조 | 브라우저 GPS는 조작 가능 | 배지는 참고 지표일 뿐 점수에 영향 없음 |
| 익명 제보 악용 | 허위·광고성 제보 | IP 작성 제한, 신고 자동 숨김, 관리자 검토 |

---

## 11. 향후 확장 (과제 범위 밖)
- 접근성 점수: 도로망(OSM)까지의 거리, 주차 가능 여부를 반영
- 기상청 위성 구름 실황·초단기예보(6시간)를 넣어 당일 정확도 향상
- 제보 신뢰도 모델: 현장 인증 비율과 신고 이력을 이용한 가중치, 일정 조건에서 점수에 반영
- 관측 목적별 가중치 프리셋 (은하수 촬영 / 행성 관측 — 행성은 광해 가중치를 낮춤)
- Black Marble 월간 자료로 계절 변동 반영

---

## 12. MVP 구현 (2026-12)

기획서의 5개 기능(F1~F5)을 모두 구현해 EC2 한 대에서 운영한다.

- **접속 주소**: https://stargaze-ktw0313.duckdns.org:8000 — DuckDNS 고정 도메인 + Let's Encrypt 정식 인증서. 부팅 시 도메인이 현재 IP로 자동 갱신된다.
- **소스 코드**: https://github.com/DuJoGaks/stargaze-helper — 실행·배포 방법은 저장소 `README.md` 참고. API 키 등 비밀값은 저장소에 포함하지 않는다.

- **데이터**: NASA Black Marble VNP46A4 2025년 연간 합성(h30v05·h31v05)으로 남한 육지 1km 셀 106,727개 산출. 기상청 단기예보·천문연 월령·출몰시각·VWorld 모두 실제 키로 연동.

운영 구성(6장)과 다른 점은 아래와 같다.

| 항목 | 기획(6장) | MVP |
|---|---|---|
| 접속 | CloudFront 단일 도메인 | DuckDNS 무료 도메인 `https://stargaze-ktw0313.duckdns.org:8000` → EC2 Nginx (Let's Encrypt 인증서, DNS-01 발급·자동 갱신) |
| 정적 파일 | S3(OAC) | Nginx가 React 빌드·타일·사진을 디스크에서 직접 제공 |
| DB | RDS MySQL 8 | 같은 EC2의 MariaDB 10.5 (계정 권한상 RDS 네트워크 구성 불가 → MariaDB 유지, S3 백업. 스키마는 MySQL 8 호환) |
| 사진 업로드 | S3 presigned URL | Node가 multipart로 받아 sharp로 EXIF 제거 후 디스크 저장 |
| VWorld 호출 | 서버 프록시 (지오코딩) | VWorld가 해외 IP(us-east-1)를 차단 → 배경지도·주소 검색을 **사용자 브라우저가 직접 호출**(JSONP), 실패 시 OSM 배경으로 자동 전환 |
| S3 | 정적 파일·사진 서빙 | 백업 전용 버킷 `gachon-genai-04-stargaze` (타일·사진·DB 덤프, 퍼블릭 차단) |
| 타일 생성 | gdal2tiles | rasterio + mercantile + Pillow 자체 타일러 (z6~11) |
| 기상 격자 수요 기록 | weather_fetches 컬럼 | 별도 `weather_demand` 테이블 |
| 추천 후보 | 반경 내 전체 | **민간인 통제구역 등 `restricted_areas` 등록 행정동 제외** (DMZ 인근이 어두워 상위에 오르는 문제 대응) |

구현 중 추가로 정한 규칙
- 기상 예보를 받지 못하면(키 미설정·장애·한도 초과) 오류 대신 **맑은 하늘 가정 점수**로 순위를 매기고 화면에 표시한다.
- 최적 시간대의 끝은 천문박명 시작 시각을 넘지 않는다.
- 타임라인 헤더의 출몰·박명 시각은 천문연 값(셀 좌표 기준, 당일·익일 2회 조회)을, 점수 계산과 음영 구간은 자체 계산값을 쓴다.
- Nginx는 클라이언트가 보낸 `X-Forwarded-For`를 무시하고 실제 접속 IP만 API에 넘긴다 (IP 작성 제한·신고 중복 방지 우회 차단).
- DB 세션 시간대를 KST(+09:00)로 고정한다.

## 부록 A. 설계 결정 기록

| # | 결정 사항 | 선택 | 대안 / 기각 이유 |
|---|---|---|---|
| 1 | 결과물 범위 | 기획서만 | MVP 구현은 이번 과제에서 제외 |
| 2 | 스팟 단위 | 격자 셀 | 사전 등록 후보지는 커버리지가 좁고 운영자가 데이터를 넣어야 함 |
| 3 | 광해 자료 | VNP46A4 연간 합성, 오프라인 전처리 | 월간 자료는 구름·눈 잡음과 파이프라인 부담이 큼 |
| 4 | 지수 구조 | 게이트 + 가중합 | 단순 가중합은 흐린 날 왜곡, 곱셈형은 조정하기 어려움 |
| 5 | 격자 크기 | 1km 자체 격자 | 5km는 광해 해상도 손실, 500m는 데이터량 과다 |
| 6 | 기상 수집 | 온디맨드 + 발표 주기 캐시 + 워밍 | 전체 선수집은 일 약 3만 회로 개발계정 한도 초과 |
| 7 | 달 데이터 | 천문연(월령, 셀 상세의 위치별 출몰·박명) + 서버 계산(시각별 고도, 추천용 박명) | 천문연은 시각별 고도를 주지 않고, 추천 후보마다 호출하면 비효율 |
| 9 | 좌표계 | EPSG:5179 1km 정사각 | 위경도 격자는 셀 크기 불균일, H3는 MySQL과 맞지 않음 |
| 10 | 추천 | 2단계, 반경 ≤ 50km | 전 셀 지수 계산은 호출 한도 초과 |
| 11 | 제보 반영 | 표시만 | 점수에 반영하면 악용·오래된 정보로 추천이 왜곡됨 |
| 12 | 인증 | 익명 닉네임 | 과제 범위에서 가입 장벽 제거 |
| 13 | 어뷰징 | 글 비밀번호 + IP 제한 + 신고 자동 숨김 | 사전 승인은 신선도 저하 |
| 14 | 현장성 | 위치 인증 배지(선택) + 사진(선택) | GPS 필수는 귀가 후 작성 불가 |
| 15 | 지도 | Leaflet + VWorld | 카카오맵은 자체 타일 좌표계라 XYZ 오버레이가 어려움 |
| 16 | 시간 축 | 천문박명 구간, 최고 시각 점수 | 밤 평균은 짧은 맑은 틈을 놓침 |
| 17 | 광해 등급 | 거리 감쇠 커널(d^−2.5, 50km) + 분위수 5등급 | 셀 휘도만 쓰면 도시 인근 스카이글로우 무시, Bortle 대응은 근거 약함 |
| 18 | 지수 세부값 | 0.5/0.3/0.2, 설정값 분리 | — |
| 19 | AWS 구성 | CloudFront 단일 도메인, 오리진 2개 | 도메인 분리는 ALB 비용·CORS, ASG는 과제 규모 대비 과함 |
| 21 | 화면 | 모바일 우선 지도 원페이지 + 바텀시트 | 현장(야외) 사용이 주 시나리오 |
| 22 | 위치·이름 | 주소 검색 대체, 행정구역 공간 조인으로 셀 이름 | 좌표만 표시하면 사용성 낮음 |
| 23 | 테마 | 다크 기본 + 레드 모드 | 암적응 보호 |
| 24 | 제보 유형 | 4유형 + 30일 강조 | 자유 태그는 집계·배지화 어려움 |

---

## 부록 B. 외부 자료 대조 결과 (2026-12-12 확인)

| 항목 | 기획서 내용 | 대조 결과 | 출처 |
|---|---|---|---|
| 단기예보 엔드포인트 | `VilageFcstInfoService_2.0` 단기예보조회 | 확인 (서비스 경로, 요청 변수 base_date·base_time·nx·ny) | 공공데이터포털 API 상세 |
| 단기예보 범위·간격 | 글피(D+3)까지, 1시간 | 확인 ("예보기간을 글피까지 확장, 3시간→1시간") | 공공데이터포털 API 상세 |
| 격자 | 5km×5km | 확인. nx/ny 범위와 Lambert 투영은 상세 페이지에 없어 활용가이드(첨부 문서)로 확인 필요 | 공공데이터포털 API 상세 |
| SKY / PTY 코드 | SKY 1·3·4, PTY 0~4 | 2차 자료로 확인 (2019-06 이후 '구름조금' 폐지) | 공공데이터포털 파일데이터, 개발 블로그 |
| 발표 시각·제공 시각 | 1일 8회, 발표 +10분 | 2차 자료로 확인, 공식 상세 페이지에는 목록 없음 | 개발 블로그 |
| 개발계정 일일 한도 | 10,000회 | **미확인** (상세 페이지에 기재 없음). 활용신청 후 마이페이지에서 확정할 것 | — |
| 천문연 월령 | `LunPhInfoService`, `lunAge` | 확인 (양력 연·월 필수, 일 선택) | 공공데이터포털 API 상세 |
| 천문연 출몰시각 | 위치별 조회, 박명 포함 | 확인: 위경도 입력 기능 있음, 응답에 월출·월몰·천문박명(`astm`/`aste`) 포함, 시각별 고도는 없음 → 설계 반영 | 공공데이터포털 API 상세 |
| VNP46A4 레이어 | `AllAngle_Composite_Snow_Free` | 확인 (v001 파일 명세). 2.0 버전은 부동소수점 저장으로 변경 | LAADS DAAC 제품·파일 명세 |
| 해상도·타일 | 15″, 10°×10° 타일 | 확인 (2400×2400 픽셀). h30v05·h31v05는 h=(경도+180)/10, v=(90−위도)/10 규칙으로 계산한 값이며, 다운로드 시 확인 | LAADS DAAC |
| 다운로드 인증 | NASA Earthdata 로그인 | 확인 | LAADS DAAC |
| VWorld 야간 배경지도 | `midnight` 레이어 | 확인 (WMTS/TMS에서 midnight 지도 제공). 정확한 레이어 ID는 VWorld WMTS 개발 가이드에서 확인 | 공공데이터포털 VWorld API 소개 |

## 부록 C. 1장 근거 자료
- Falchi et al. (2016), *The new world atlas of artificial night sky brightness*, Science Advances — [GFZ 보도자료](https://www.gfz.de/en/press/news/details/new-atlas-of-light-pollution), [WEF 요약](https://www.weforum.org/stories/nature-and-biodiversity/the-countries-with-the-most-light-pollution/)
- 빛공해 민원 증가 — [세계일보 2024-03-21](https://www.segye.com/newsView/20240321517067)
- 밤하늘 연 9.6% 밝아짐, LED 영향 — [경향신문 2025-01-20](https://www.khan.co.kr/article/202501200600005)
- Light Pollution Map 데이터·한계 — [lightpollutionmap.info 도움말](https://www.lightpollutionmap.info/help.html)
- Clear Outside — [clearoutside.com](https://clearoutside.com), [App Store 리뷰](https://apps.apple.com/us/app/clear-outside/id921555752)
- Astrospheric 지원 범위 — [astrospheric.com](https://www.astrospheric.com/DynamicContent/astrospheric.php)
- 별바라기 — [App Store](https://apps.apple.com/us/app/%EB%B3%84%EB%B0%94%EB%9D%BC%EA%B8%B0-%EB%B3%84-%EA%B4%80%EC%B8%A1-%EC%A7%80%EC%88%98/id6791649030)
- LPM 계열 앱 리뷰 집계 — [justuseapp](https://justuseapp.com/en/app/1200379779/light-pollution-map-dark-sky/reviews), [chrome-stats](https://chrome-stats.com/d/com.pa.lightpollutionmap)
- 국내 사용자 후기 — [디시인사이드 디지털사진 갤러리](https://m.dcinside.com/board/digitalpicture/1514533?recommend=1), [SLR클럽](https://www.slrclub.com/bbs/vx2.php?id=best_article&no=390423), [정선 관측 후기](https://oe-app.com/gathering/feed/46058)
- 천문지도사 현황 — [한국아마추어천문학회](https://www.kaas.or.kr/guider_list)
- 천체투영관 연 15만 명 — [브릿지경제 2025-03-06](https://www.viva100.com/article/20250306501426)
- 대전시민천문대 연 10만 명 이상 — [대한민국 구석구석](https://korean.visitkorea.or.kr/detail/ms_detail.do?cotid=17ea55be-3db6-4f10-bca5-83a4577004c0), 김해천문대 — [김해시보](https://www.gimhae.go.kr/00001.web?amode=view&cno=9975&sno=383)
