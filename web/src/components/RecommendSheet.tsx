import type { RecResponse } from '../lib/api';
import { kakaoRoute, scoreClass, windowText } from '../lib/format';
import { GRADE_COLORS } from '../lib/grades';
import { ReportBadges } from './Badges';

interface Props {
  data: RecResponse | null;
  loading: boolean;
  error: string | null;
  expanded: boolean;
  onToggle: () => void;
  onSelect: (cellId: number) => void;
  onWiden: () => void;
  onNextDay: () => void;
}

export function RecommendSheet({ data, loading, error, expanded, onToggle, onSelect, onWiden, onNextDay }: Props) {
  return (
    <section className={`sheet rec ${expanded ? 'open' : ''} panel`} aria-label="추천 스팟">
      <button className="grip" onClick={onToggle} aria-label={expanded ? '목록 접기' : '목록 펼치기'}>
        <span />
        <strong>{loading ? '추천 계산 중…' : data ? `추천 Top ${data.items.length} · 반경 ${data.radiusKm}km` : '출발지를 정해 주세요'}</strong>
      </button>
      {error && <p className="warn small">{error}</p>}
      {data?.weatherUnavailable && (
        <p className="banner warn">기상 예보를 불러오지 못해 광해·달만으로 순위를 매겼습니다 (맑은 하늘 가정 점수)</p>
      )}
      {data?.weatherStale && <p className="banner warn">예보 갱신 지연 · {data.weatherBase} 발표 기준</p>}
      {data?.allZero && (
        <div className="banner">
          <p>이 날 밤은 반경 안에서 관측이 어렵습니다 (흐림·강수).</p>
          <div className="row"><button className="btn ghost" onClick={onNextDay}>다른 날 보기</button>
            <button className="btn ghost" onClick={onWiden}>반경 넓히기</button></div>
        </div>
      )}
      {loading && !data && <div className="skeleton-list">{[0, 1, 2].map((i) => <div key={i} className="skeleton" />)}</div>}
      <ol className="cards">
        {data?.items.map((it, i) => {
          const s = data.weatherUnavailable ? it.clearSkyScore : it.score;
          return (
            <li key={it.cellId} className="card" onClick={() => onSelect(it.cellId)}>
              <span className="rank">{i + 1}</span>
              <div className="grow">
                <div className="card-title">{it.name}</div>
                <div className="muted small">
                  <span className="swatch" style={{ background: GRADE_COLORS[it.breakdown.lightGrade] }} />
                  광해 {it.breakdown.lightGrade}등급 · {it.distanceKm}km · 최적 {windowText(it.bestWindow)}
                </div>
                <ReportBadges counts={it.recentReports} />
              </div>
              <div className="card-side">
                <span className={`score ${scoreClass(s)}`}>{s === null ? '—' : Math.round(s)}</span>
                <a className="link small" href={kakaoRoute(it.name, it.lat, it.lon)} target="_blank" rel="noreferrer"
                  onClick={(e) => e.stopPropagation()}>길찾기</a>
              </div>
            </li>
          );
        })}
      </ol>
      {data && data.items.length === 0 && <p className="muted">반경 안에 추천할 셀이 없습니다. 반경을 넓혀 보세요.</p>}
    </section>
  );
}
