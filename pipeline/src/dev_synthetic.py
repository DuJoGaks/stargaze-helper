"""개발용: Black Marble 대신 쓸 합성 휘도 격자 생성 (실제 데이터가 오면 extract.py로 대체).

행정동 면적이 작을수록(=도심) 밝다고 가정: radiance = 400 / 면적(km²), 최대 300.
결과의 product 이름은 SYNTHETIC 으로 표시된다.
"""
from __future__ import annotations

import json

import numpy as np
from rasterio.features import rasterize

from build import load_boundary
from common import WORK, grid_shape, grid_transform


def main() -> None:
    gdf = load_boundary()
    area_km2 = gdf.geometry.area / 1e6
    val = np.clip(400.0 / area_km2.clip(lower=0.3), 0.05, 300.0)
    rad = rasterize(((g, float(v)) for g, v in zip(gdf.geometry, val)), out_shape=grid_shape(),
                    transform=grid_transform(), fill=0.0, dtype="float64", all_touched=True)
    np.save(WORK / "radiance_1km.npy", rad)
    (WORK / "meta.json").write_text(json.dumps({"product": "SYNTHETIC", "year": 0}))
    print("합성 휘도 격자 저장 (SYNTHETIC)")


if __name__ == "__main__":
    main()
