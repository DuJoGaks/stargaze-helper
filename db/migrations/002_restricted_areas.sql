-- 일반인이 출입할 수 없는 지역(민간인 통제구역 등)을 추천에서 제외하기 위한 목록.
-- 행정동 단위로 등록하며, 셀의 restricted 값은 cells 적재 후 apply_restricted 로 갱신한다.
CREATE TABLE restricted_areas (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  sido VARCHAR(30) NOT NULL,
  sigungu VARCHAR(30) NOT NULL,
  emd VARCHAR(30) NOT NULL,
  reason VARCHAR(100) NOT NULL,
  UNIQUE KEY uq_restricted (sido, sigungu, emd)
);

ALTER TABLE cells ADD COLUMN restricted BOOLEAN NOT NULL DEFAULT FALSE;

-- 초기 목록: 행정구역 대부분이 민간인 통제선 북쪽인 지역 (확인 후 보완 필요)
INSERT INTO restricted_areas (sido, sigungu, emd, reason) VALUES
  ('경기도', '파주시', '장단면', '민간인 통제구역'),
  ('경기도', '파주시', '진동면', '민간인 통제구역'),
  ('경기도', '파주시', '군내면', '민간인 통제구역');

UPDATE cells c JOIN restricted_areas r ON c.sido = r.sido AND c.sigungu = r.sigungu AND c.emd = r.emd SET c.restricted = TRUE;
