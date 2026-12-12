"""3단계: 셀 표를 MySQL에 적재 (UPSERT). 새 광해 데이터셋 행을 만들고 활성화한다."""
from __future__ import annotations

import json
import os
from datetime import datetime

import numpy as np
import pymysql

from common import WORK


def main() -> None:
    c = dict(np.load(WORK / "cells.npz", allow_pickle=True))  # NpzFile은 접근마다 다시 읽으므로 dict로 풀어 둔다
    meta = json.loads((WORK / "meta.json").read_text())
    th = json.loads((WORK / "thresholds.json").read_text())
    year = meta["year"] if meta.get("year") is not None else datetime.now().year - 1
    conn = pymysql.connect(host=os.environ.get("DB_HOST", "127.0.0.1"), port=int(os.environ.get("DB_PORT", 3306)),
                           user=os.environ["DB_USER"], password=os.environ["DB_PASSWORD"],
                           database=os.environ["DB_NAME"], charset="utf8mb4", autocommit=False)
    with conn.cursor() as cur:
        cur.execute("INSERT INTO light_datasets (product, data_year, grade_thresholds, tile_path, processed_at, is_active)"
                    " VALUES (%s,%s,%s,%s,NOW(),FALSE)",
                    (meta["product"], year, json.dumps(th), f"/tiles/lp/v{year}"))
        ds_id = cur.lastrowid
        head = "INSERT INTO cells (id,x_km,y_km,lat,lon,kma_nx,kma_ny,sido,sigungu,emd,sky_brightness,lp_grade,dataset_id) VALUES "
        tail = (" ON DUPLICATE KEY UPDATE"
               " lat=VALUES(lat),lon=VALUES(lon),kma_nx=VALUES(kma_nx),kma_ny=VALUES(kma_ny),sido=VALUES(sido),"
               " sigungu=VALUES(sigungu),emd=VALUES(emd),sky_brightness=VALUES(sky_brightness),"
               " lp_grade=VALUES(lp_grade),dataset_id=VALUES(dataset_id)")
        rows = [(int(c["id"][i]), int(c["x_km"][i]), int(c["y_km"][i]), round(float(c["lat"][i]), 6),
                 round(float(c["lon"][i]), 6), int(c["nx"][i]), int(c["ny"][i]), str(c["sido"][i]),
                 str(c["sgg"][i]) or None, str(c["emd"][i]), float(c["sky"][i]), int(c["grade"][i]), ds_id)
                for i in range(len(c["id"]))]
        tpl = "(" + ",".join(["%s"] * 13) + ")"
        # pymysql executemany는 ON DUPLICATE ... VALUES() 구문을 일괄 처리하지 못하므로 직접 묶는다
        for s in range(0, len(rows), 2000):
            values = ",".join(cur.mogrify(tpl, r) for r in rows[s:s + 2000])
            cur.execute(head + values + tail)
        cur.execute("UPDATE light_datasets SET is_active = (id = %s)", (ds_id,))
        # 출입 제한 지역 표시 갱신 (restricted_areas 목록 기준)
        cur.execute("UPDATE cells SET restricted = FALSE")
        cur.execute("UPDATE cells c JOIN restricted_areas r ON c.sido = r.sido AND c.sigungu = r.sigungu"
                    " AND c.emd = r.emd SET c.restricted = TRUE")
    conn.commit()
    print(f"셀 {len(rows)}개 적재, 데이터셋 id={ds_id} 활성화")


if __name__ == "__main__":
    main()
