import { useEffect, useState } from 'react';
import { api, ApiError, qs, type CellDetail, type CellSummary } from '../lib/api';
import { kakaoRoute, scoreClass, SKY_TEXT, windowText } from '../lib/format';
import { GRADE_COLORS, GRADE_LABELS } from '../lib/grades';
import { ReportBadges } from './Badges';

interface Props {
  cell: CellSummary;
  date: string;
  onClose: () => void;
  children?: React.ReactNode; // 타임라인·제보 영역
}

function Bar({ label, value, text }: { label: string; value: number | null | undefined; text: string }) {
  const pct = value === null || value === undefined ? 0 : Math.round(value * 100);
  return (
    <div className="bar-row">
      <span className="bar-label">{label}</span>
      <span className="bar"><span style={{ width: `${pct}%` }} /></span>
      <span className="bar-text small">{text}</span>
    </div>
  );
}

export function CellSheet({ cell, date, onClose, children }: Props) {
  const [d, setD] = useState<CellDetail | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setD(null); setError(null);
    api<CellDetail>(`/cells/${cell.cellId}?${qs({ date })}`).then(setD)
      .catch((e) => setError(e instanceof ApiError ? e.message : '불러오기 실패'));
  }, [cell.cellId, date]);

  const s = d ? (d.weatherUnavailable ? d.clearSkyScore : d.score) : null;
  const b = d?.breakdown;
  return (
    <section className="sheet detail panel" aria-label="셀 상세">
      <div className="sheet-head">
        <h2>{cell.name}</h2>
        <button className="icon" onClick={onClose} aria-label="닫기">×</button>
      </div>
      <div className="row detail-head">
        <span className={`score big ${scoreClass(s)}`}>{d ? (s === null ? '—' : Math.round(s)) : '…'}</span>
        <div className="grow">
          <div>최적 시간 <strong>{d ? windowText(d.bestWindow) : '…'}</strong></div>
          <div className="muted small">
            <span className="swatch" style={{ background: GRADE_COLORS[cell.lightGrade] }} />
            광해 {cell.lightGrade}등급 · {GRADE_LABELS[cell.lightGrade]}
          </div>
        </div>
        <a className="btn" href={kakaoRoute(cell.name, cell.lat, cell.lon)} target="_blank" rel="noreferrer">길찾기</a>
      </div>
      {error && <p className="warn small">{error}</p>}
      {d?.weatherUnavailable && <p className="banner warn">예보 없음 — 맑은 하늘을 가정한 점수입니다</p>}
      {d?.weatherStale && <p className="banner warn">예보 갱신 지연 (이전 발표본 기준)</p>}
      {b && (
        <div className="bars">
          <Bar label="광해" value={b.light ?? null} text={`${b.lightGrade}등급`} />
          <Bar label="하늘" value={b.sky ?? null} text={b.skyCode ? SKY_TEXT[b.skyCode] ?? '-' : '예보 없음'} />
          <Bar label="달" value={b.moon ?? null} text={b.moon === undefined ? '-' : b.moon >= 0.99 ? '지평선 아래' : `영향 ${Math.round((1 - b.moon) * 100)}%`} />
        </div>
      )}
      <ReportBadges counts={d?.recentReports} />
      {children}
    </section>
  );
}
