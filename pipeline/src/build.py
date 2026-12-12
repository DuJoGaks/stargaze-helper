"""2단계: 스카이글로우 합성곱 → 남한 육지 셀 추출 → 5등급 → 셀 메타데이터.

입력: data/work/radiance_1km.npy, data/raw/boundary/*.geojson|*.shp
출력: data/work/cells.npz (셀 표), data/work/grade_1km.npy (타일용 등급 격자), data/work/thresholds.json
"""
from __future__ import annotations

import json
import sys

import geopandas as gpd
import numpy as np
from pyproj import Transformer
from rasterio.features import rasterize
from scipy.signal import fftconvolve

from common import (GRID_CRS, KERNEL_EXPONENT, KERNEL_MIN_DIST_KM, KERNEL_RADIUS_KM, RAW, WORK,
                    cell_id, grid_shape, grid_transform, latlon_to_kma, row_col_to_cell)


def skyglow(radiance: np.ndarray) -> np.ndarray:
    r = KERNEL_RADIUS_KM
    yy, xx = np.mgrid[-r:r + 1, -r:r + 1]
    d = np.hypot(xx, yy).astype("float64")
    d[d == 0] = KERNEL_MIN_DIST_KM
    k = np.where(d <= r, d ** -KERNEL_EXPONENT, 0.0)
    out = fftconvolve(radiance, k, mode="same")
    return np.clip(out, 0, None)  # FFT 수치 오차로 생기는 미세 음수 제거


def load_boundary() -> gpd.GeoDataFrame:
    files = sorted(RAW.glob("boundary/*.geojson")) + sorted(RAW.glob("boundary/*.shp"))
    if not files:
        sys.exit("data/raw/boundary/ 에 행정구역 경계 파일이 없습니다")
    gdf = gpd.read_file(files[-1]).to_crs(GRID_CRS)
    cols = set(gdf.columns)
    if {"sidonm", "sggnm", "adm_nm"} <= cols:
        gdf["sido_n"] = gdf["sidonm"]
        # 시군구명이 "수원시장안구"처럼 붙어 오는 경우가 있어 그대로 사용
        gdf["sgg_n"] = gdf["sggnm"].fillna("")
        gdf["emd_n"] = gdf["adm_nm"].str.split().str[-1]
    else:
        name_col = next(c for c in ("adm_nm", "ADM_NM", "ADM_DR_NM", "EMD_KOR_NM", "name") if c in cols)
        parts = gdf[name_col].str.split()
        gdf["sido_n"] = parts.str[0]
        gdf["sgg_n"] = parts.apply(lambda p: " ".join(p[1:-1]) if len(p) > 2 else "")
        gdf["emd_n"] = parts.str[-1]
    print(f"경계: {files[-1].name}, 행정동 {len(gdf)}개")
    return gdf.reset_index(drop=True)


def main() -> None:
    radiance = np.load(WORK / "radiance_1km.npy")
    sky = skyglow(radiance)

    gdf = load_boundary()
    shape, tf = grid_shape(), grid_transform()
    # 셀 중심이 들어가는 행정동 번호 (0 = 남한 육지 아님)
    region = rasterize(((geom, i + 1) for i, geom in enumerate(gdf.geometry)), out_shape=shape,
                       transform=tf, fill=0, dtype="int32", all_touched=False)
    # 작은 섬 보완: 중심이 안 들어가도 셀에 닿는 행정동이 있으면 포함
    touched = rasterize(((geom, i + 1) for i, geom in enumerate(gdf.geometry)), out_shape=shape,
                        transform=tf, fill=0, dtype="int32", all_touched=True)
    region = np.where(region > 0, region, touched)

    rows, cols = np.nonzero(region)
    vals = sky[rows, cols]
    qs = np.quantile(vals, [0.2, 0.4, 0.6, 0.8])
    grades = 1 + np.searchsorted(qs, vals, side="right")
    grade_grid = np.zeros(shape, dtype="uint8")
    grade_grid[rows, cols] = grades

    xs_km, ys_km = row_col_to_cell(rows, cols)
    to_ll = Transformer.from_crs(GRID_CRS, "EPSG:4326", always_xy=True)
    lon, lat = to_ll.transform((xs_km + 0.5) * 1000, (ys_km + 0.5) * 1000)
    kma = np.array([latlon_to_kma(a, o) for a, o in zip(lat, lon)])
    idx = region[rows, cols] - 1

    np.savez(WORK / "cells.npz",
             id=cell_id(xs_km, ys_km), x_km=xs_km, y_km=ys_km, lat=lat, lon=lon,
             nx=kma[:, 0], ny=kma[:, 1],
             sido=gdf["sido_n"].to_numpy()[idx], sgg=gdf["sgg_n"].to_numpy()[idx], emd=gdf["emd_n"].to_numpy()[idx],
             sky=vals, grade=grades)
    np.save(WORK / "grade_1km.npy", grade_grid)
    (WORK / "thresholds.json").write_text(json.dumps({"quantiles": [0.2, 0.4, 0.6, 0.8], "values": qs.tolist()}))
    print(f"육지 셀 {len(rows)}개, 등급 경계값 {np.round(qs, 3).tolist()}")
    print("등급별 셀 수:", {g: int((grades == g).sum()) for g in range(1, 6)})


if __name__ == "__main__":
    main()
