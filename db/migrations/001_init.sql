-- 별빛 지도 초기 스키마 (MySQL 8 / MariaDB 10.5+ 호환)

CREATE TABLE light_datasets (
  id SMALLINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  product VARCHAR(20) NOT NULL,
  data_year SMALLINT NOT NULL,
  grade_thresholds JSON NOT NULL,
  tile_path VARCHAR(100) NOT NULL,
  processed_at DATETIME NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE cells (
  id INT UNSIGNED PRIMARY KEY,
  x_km SMALLINT NOT NULL,
  y_km SMALLINT NOT NULL,
  lat DECIMAL(9,6) NOT NULL,
  lon DECIMAL(9,6) NOT NULL,
  kma_nx SMALLINT NOT NULL,
  kma_ny SMALLINT NOT NULL,
  sido VARCHAR(30) NULL,
  sigungu VARCHAR(30) NULL,
  emd VARCHAR(30) NULL,
  sky_brightness FLOAT NOT NULL,
  lp_grade TINYINT NOT NULL,
  dataset_id SMALLINT UNSIGNED NOT NULL,
  UNIQUE KEY uq_cells_xy (x_km, y_km),
  KEY ix_cells_kma (kma_nx, kma_ny),
  CONSTRAINT fk_cells_dataset FOREIGN KEY (dataset_id) REFERENCES light_datasets(id)
);

CREATE TABLE weather_fetches (
  nx SMALLINT NOT NULL,
  ny SMALLINT NOT NULL,
  base_date DATE NOT NULL,
  base_time CHAR(4) NOT NULL,
  fetched_at DATETIME NOT NULL,
  PRIMARY KEY (nx, ny, base_date, base_time)
);

CREATE TABLE weather_hourly (
  nx SMALLINT NOT NULL,
  ny SMALLINT NOT NULL,
  base_date DATE NOT NULL,
  base_time CHAR(4) NOT NULL,
  fcst_at DATETIME NOT NULL,
  sky TINYINT NULL,
  pty TINYINT NULL,
  pop TINYINT NULL,
  PRIMARY KEY (nx, ny, base_date, base_time, fcst_at)
);

-- 워밍 대상 선정용: 격자별 최근 조회 통계
CREATE TABLE weather_demand (
  nx SMALLINT NOT NULL,
  ny SMALLINT NOT NULL,
  last_requested_at DATETIME NOT NULL,
  request_count INT UNSIGNED NOT NULL DEFAULT 0,
  PRIMARY KEY (nx, ny)
);

CREATE TABLE moon_daily (
  date DATE PRIMARY KEY,
  lun_age DECIMAL(4,1) NOT NULL,
  source VARCHAR(10) NOT NULL
);

CREATE TABLE astro_events (
  cell_id INT UNSIGNED NOT NULL,
  date DATE NOT NULL,
  sunset VARCHAR(5) NULL,
  aste VARCHAR(5) NULL,
  astm VARCHAR(5) NULL,
  sunrise VARCHAR(5) NULL,
  moonrise VARCHAR(5) NULL,
  moonset VARCHAR(5) NULL,
  source VARCHAR(10) NOT NULL,
  fetched_at DATETIME NOT NULL,
  PRIMARY KEY (cell_id, date)
);

CREATE TABLE reports (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  cell_id INT UNSIGNED NOT NULL,
  type ENUM('CLOSED','NEW_LIGHT','ACCESS','GOOD') NOT NULL,
  body VARCHAR(1000) NOT NULL,
  nickname VARCHAR(20) NOT NULL,
  password_hash CHAR(60) NOT NULL,
  ip_hash CHAR(64) NOT NULL,
  onsite_distance_m INT NULL,
  onsite_verified BOOLEAN NOT NULL DEFAULT FALSE,
  photo_key VARCHAR(100) NULL,
  status ENUM('VISIBLE','HIDDEN','DELETED') NOT NULL DEFAULT 'VISIBLE',
  flag_count SMALLINT NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY ix_reports_cell (cell_id, status, created_at),
  KEY ix_reports_ip (ip_hash, created_at),
  CONSTRAINT fk_reports_cell FOREIGN KEY (cell_id) REFERENCES cells(id)
);

CREATE TABLE report_flags (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  report_id BIGINT UNSIGNED NOT NULL,
  ip_hash CHAR(64) NOT NULL,
  reason VARCHAR(200) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_flag (report_id, ip_hash),
  CONSTRAINT fk_flags_report FOREIGN KEY (report_id) REFERENCES reports(id)
);

CREATE TABLE api_quota (
  date DATE NOT NULL,
  provider VARCHAR(10) NOT NULL,
  call_count INT UNSIGNED NOT NULL DEFAULT 0,
  PRIMARY KEY (date, provider)
);
