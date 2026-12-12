"""파이프라인 공통 설정과 유틸."""
from __future__ import annotations

import math
import os
from pathlib import Path

from dotenv import load_dotenv

ROOT = Path(__file__).resolve().parents[2]
DATA = ROOT / "data"
RAW = DATA / "raw"
WORK = DATA / "work"
WORK.mkdir(parents=True, exist_ok=True)

load_dotenv(ROOT / ".env")

# 1km 격자: EPSG:5179(UTM-K) 위의 정사각 셀. 셀 (x_km, y_km)은 [x_km*1000, (x_km+1)*1000) 범위.
GRID_CRS = "EPSG:5179"
CELL_M = 1000
# 남한 전체 + 스카이글로우 광원 여유(60km)를 덮는 범위 (km 단위, EPSG:5179)
GRID_X_MIN_KM, GRID_X_MAX_KM = 640, 1480
GRID_Y_MIN_KM, GRID_Y_MAX_KM = 1380, 2140

# 스카이글로우 커널
KERNEL_RADIUS_KM = 50
KERNEL_EXPONENT = 2.5
KERNEL_MIN_DIST_KM = 0.5

STORAGE_DIR = Path(os.environ.get("STORAGE_DIR", "/srv/stargaze"))

# 등급 색 (magma 계열, 1=가장 어두움). RGBA
GRADE_COLORS = {
    1: (27, 16, 68, 170),
    2: (81, 18, 124, 170),
    3: (182, 54, 121, 170),
    4: (251, 136, 97, 175),
    5: (252, 253, 191, 180),
}


def cell_id(x_km: int, y_km: int) -> int:
    return y_km * 10000 + x_km


def grid_shape() -> tuple[int, int]:
    return GRID_Y_MAX_KM - GRID_Y_MIN_KM, GRID_X_MAX_KM - GRID_X_MIN_KM


def grid_transform():
    from rasterio.transform import from_origin

    return from_origin(GRID_X_MIN_KM * CELL_M, GRID_Y_MAX_KM * CELL_M, CELL_M, CELL_M)


def row_col_to_cell(row: int, col: int) -> tuple[int, int]:
    """격자 배열 인덱스 → (x_km, y_km). row 0이 북쪽 끝."""
    return GRID_X_MIN_KM + col, GRID_Y_MAX_KM - 1 - row


def latlon_to_kma(lat: float, lon: float) -> tuple[int, int]:
    """위경도 → 기상청 동네예보 격자 (nx, ny). 기상청 Lambert Conformal Conic 변환 공식."""
    RE, GRID = 6371.00877, 5.0
    SLAT1, SLAT2, OLON, OLAT = 30.0, 60.0, 126.0, 38.0
    XO, YO = 43, 136
    DEGRAD = math.pi / 180.0
    re = RE / GRID
    slat1, slat2 = SLAT1 * DEGRAD, SLAT2 * DEGRAD
    olon, olat = OLON * DEGRAD, OLAT * DEGRAD
    sn = math.tan(math.pi * 0.25 + slat2 * 0.5) / math.tan(math.pi * 0.25 + slat1 * 0.5)
    sn = math.log(math.cos(slat1) / math.cos(slat2)) / math.log(sn)
    sf = math.tan(math.pi * 0.25 + slat1 * 0.5)
    sf = math.pow(sf, sn) * math.cos(slat1) / sn
    ro = math.tan(math.pi * 0.25 + olat * 0.5)
    ro = re * sf / math.pow(ro, sn)
    ra = math.tan(math.pi * 0.25 + lat * DEGRAD * 0.5)
    ra = re * sf / math.pow(ra, sn)
    theta = lon * DEGRAD - olon
    if theta > math.pi:
        theta -= 2.0 * math.pi
    if theta < -math.pi:
        theta += 2.0 * math.pi
    theta *= sn
    nx = math.floor(ra * math.sin(theta) + XO + 0.5)
    ny = math.floor(ro - ra * math.cos(theta) + YO + 0.5)
    return nx, ny
