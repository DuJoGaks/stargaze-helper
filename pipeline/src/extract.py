"""1단계: VNP46A4 HDF5 타일에서 휘도·육지 마스크를 읽어 1km EPSG:5179 격자로 리샘플.

입력: data/raw/blackmarble/VNP46A4.A{year}001.h30v05.*.h5, ...h31v05...
출력: data/work/radiance_1km.npy (nW·cm⁻²·sr⁻¹, 해상 광원은 0), data/work/meta.json
"""
from __future__ import annotations

import json
import re
import sys
from pathlib import Path

import h5py
import numpy as np
from rasterio.transform import from_origin
from rasterio.warp import Resampling, reproject

from common import GRID_CRS, RAW, WORK, grid_shape, grid_transform

TILE_PX = 2400  # 10° / 15″
RES_DEG = 10 / TILE_PX
LAYER = "AllAngle_Composite_Snow_Free"
# MODIS 계열 Land_Water_Mask 코드 중 바다로 볼 값 (0 얕은 바다, 6 대륙붕 바다, 7 깊은 바다)
SEA_CODES = (0, 6, 7)


def find_dataset(f: h5py.File, name: str) -> h5py.Dataset | None:
    found: list[h5py.Dataset] = []

    def visit(path: str, obj) -> None:
        if isinstance(obj, h5py.Dataset) and path.split("/")[-1] == name:
            found.append(obj)

    f.visititems(visit)
    return found[0] if found else None


def read_scaled(ds: h5py.Dataset) -> np.ndarray:
    raw = ds[()]
    attrs = {k: (v[0] if hasattr(v, "__len__") and not isinstance(v, (str, bytes)) else v) for k, v in ds.attrs.items()}
    arr = raw.astype("float64")
    fill = attrs.get("_FillValue")
    if fill is not None:
        arr[raw == fill] = np.nan
    scale = float(attrs.get("scale_factor", 1.0))
    offset = float(attrs.get("add_offset", attrs.get("offset", 0.0)))
    return arr * scale + offset


def tile_hv(path: Path) -> tuple[int, int]:
    m = re.search(r"\.h(\d{2})v(\d{2})\.", path.name)
    if not m:
        raise ValueError(f"타일 번호를 파일명에서 찾을 수 없음: {path.name}")
    return int(m.group(1)), int(m.group(2))


def main() -> None:
    files = sorted((RAW / "blackmarble").glob("VNP46A4*.h5")) + sorted((RAW / "blackmarble").glob("VJ146A4*.h5"))
    if not files:
        sys.exit("data/raw/blackmarble/ 에 VNP46A4 h5 파일이 없습니다")
    hs = sorted({tile_hv(p)[0] for p in files})
    vs = sorted({tile_hv(p)[1] for p in files})
    lon0, lat0 = hs[0] * 10 - 180, 90 - vs[0] * 10
    W, H = len(hs) * TILE_PX, len(vs) * TILE_PX
    rad = np.full((H, W), np.nan)
    land = np.ones((H, W), dtype=bool)
    year = None
    for p in files:
        h, v = tile_hv(p)
        r0, c0 = (v - vs[0]) * TILE_PX, (h - hs[0]) * TILE_PX
        with h5py.File(p, "r") as f:
            ds = find_dataset(f, LAYER)
            if ds is None:
                sys.exit(f"{p.name}에 {LAYER} 레이어가 없습니다")
            arr = read_scaled(ds)
            dtype = ds.dtype
            q = find_dataset(f, LAYER + "_Quality")
            if q is not None:
                arr[q[()] == 255] = np.nan  # 채움값
            lw = find_dataset(f, "Land_Water_Mask")
            if lw is not None:
                land[r0:r0 + TILE_PX, c0:c0 + TILE_PX] = ~np.isin(lw[()], SEA_CODES)
            else:
                print(f"경고: {p.name}에 Land_Water_Mask 없음 → 해상 광원 제거 생략")
        rad[r0:r0 + TILE_PX, c0:c0 + TILE_PX] = arr
        m = re.search(r"\.A(\d{4})", p.name)
        year = int(m.group(1)) if m else year
        print(f"읽음: {p.name} dtype={dtype} 범위={np.nanmin(arr):.2f}~{np.nanmax(arr):.2f}")

    rad = np.nan_to_num(rad, nan=0.0)
    rad[~land] = 0.0  # 집어등 등 해상 광원 제외
    src_tf = from_origin(lon0, lat0, RES_DEG, RES_DEG)

    out = np.zeros(grid_shape(), dtype="float64")
    reproject(rad, out, src_transform=src_tf, src_crs="EPSG:4326",
              dst_transform=grid_transform(), dst_crs=GRID_CRS, resampling=Resampling.average)
    np.save(WORK / "radiance_1km.npy", out)
    (WORK / "meta.json").write_text(json.dumps({"product": files[0].name.split(".")[0], "year": year}))
    print(f"1km 휘도 격자 저장: shape={out.shape}, 최대={out.max():.1f}")


if __name__ == "__main__":
    main()
