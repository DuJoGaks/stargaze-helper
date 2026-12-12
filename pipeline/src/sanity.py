"""검증: 기준 지점의 등급·기상청 격자와 등급 분포를 출력."""
from __future__ import annotations

import numpy as np
from pyproj import Transformer

from common import WORK, cell_id

POINTS = {
    "서울시청": (37.5665, 126.9780),
    "부산시청": (35.1796, 129.0756),
    "영양 반딧불이천문대": (36.6639, 129.1253),
    "인제 기린면": (37.9500, 128.3000),
    "강릉 안반데기": (37.6248, 128.7413),
    "제주 한라산": (33.3617, 126.5292),
}


def main() -> None:
    c = dict(np.load(WORK / "cells.npz", allow_pickle=True))  # NpzFile은 접근마다 다시 읽으므로 dict로 풀어 둔다
    by_id = {int(i): k for k, i in enumerate(c["id"])}
    t = Transformer.from_crs("EPSG:4326", "EPSG:5179", always_xy=True)
    for name, (lat, lon) in POINTS.items():
        x, y = t.transform(lon, lat)
        k = by_id.get(cell_id(int(x // 1000), int(y // 1000)))
        if k is None:
            print(f"{name}: 셀 없음")
            continue
        print(f"{name}: {c['sido'][k]} {c['sgg'][k]} {c['emd'][k]} 등급={c['grade'][k]} "
              f"하늘밝기={c['sky'][k]:.2f} 기상격자=({c['nx'][k]},{c['ny'][k]})")
    print("셀 수:", len(c["id"]))


if __name__ == "__main__":
    main()
