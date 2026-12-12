"""4단계: 등급 격자를 Web Mercator XYZ PNG 타일(z6~11)로 렌더링."""
from __future__ import annotations

import json

import mercantile
import numpy as np
from PIL import Image
from pyproj import Transformer
from rasterio.transform import from_bounds
from rasterio.warp import Resampling, reproject

from common import GRADE_COLORS, GRID_CRS, STORAGE_DIR, WORK, grid_transform

ZOOMS = range(6, 12)


def main() -> None:
    grade = np.load(WORK / "grade_1km.npy")
    year = json.loads((WORK / "meta.json").read_text()).get("year")
    out_root = STORAGE_DIR / "tiles" / "lp" / f"v{year}"
    lut = np.zeros((256, 4), dtype="uint8")
    for g, rgba in GRADE_COLORS.items():
        lut[g] = rgba

    rows, cols = np.nonzero(grade)
    tf = grid_transform()
    xs = tf.c + (cols + 0.5) * tf.a
    ys = tf.f + (rows + 0.5) * tf.e
    lon, lat = Transformer.from_crs(GRID_CRS, "EPSG:4326", always_xy=True).transform(
        [xs.min(), xs.max()], [ys.min(), ys.max()])
    west, east, south, north = min(lon) - 0.1, max(lon) + 0.1, min(lat) - 0.1, max(lat) + 0.1

    count = 0
    for z in ZOOMS:
        for t in mercantile.tiles(west, south, east, north, z):
            b = mercantile.xy_bounds(t)
            dst = np.zeros((256, 256), dtype="uint8")
            reproject(grade, dst, src_transform=tf, src_crs=GRID_CRS, src_nodata=0,
                      dst_transform=from_bounds(b.left, b.bottom, b.right, b.top, 256, 256),
                      dst_crs="EPSG:3857", dst_nodata=0, resampling=Resampling.nearest)
            if not dst.any():
                continue
            path = out_root / str(z) / str(t.x) / f"{t.y}.png"
            path.parent.mkdir(parents=True, exist_ok=True)
            Image.fromarray(lut[dst], "RGBA").save(path, optimize=True)
            count += 1
        print(f"z{z} 완료 (누적 {count}장)")
    print(f"타일 {count}장 → {out_root}")


if __name__ == "__main__":
    main()
