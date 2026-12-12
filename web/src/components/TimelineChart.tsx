import { useEffect, useState } from 'react';
import { Bar, Cell, ComposedChart, Line, ReferenceArea, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { api, ApiError, qs, type Timeline, type TimelineHour } from '../lib/api';
import { hm, SKY_TEXT } from '../lib/format';

const PTY_TEXT: Record<number, string> = { 1: '비', 2: '비/눈', 3: '눈', 4: '소나기' };

function weatherText(h: TimelineHour): string {
  if (h.sky === null) return '예보 없음';
  if (h.pty) return PTY_TEXT[h.pty] ?? '강수';
  return SKY_TEXT[h.sky] ?? '-';
}

function weatherColor(h: TimelineHour): string {
  if (h.sky === null) return '#3a4258';
  if (h.pty) return '#5b7cfa';
  return h.sky === 1 ? '#6be3a4' : h.sky === 3 ? '#ffb454' : '#8b93a8';
}

export function TimelineChart({ cellId, date }: { cellId: number; date: string }) {
  const [t, setT] = useState<Timeline | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setT(null); setError(null);
    api<Timeline>(`/cells/${cellId}/timeline?${qs({ date })}`).then(setT)
      .catch((e) => setError(e instanceof ApiError ? e.message : '타임라인을 불러오지 못했습니다'));
  }, [cellId, date]);

  if (error) return <p className="warn small">{error}</p>;
  if (!t) return <div className="skeleton" style={{ height: 220 }} />;

  const data = t.hours.map((h) => ({ ...h, label: hm(h.at).slice(0, 2), weatherBar: 8, moonAltShown: h.moonAlt }));
  const night = data.filter((d) => d.isAstroNight);
  const src = (s: string) => (s === 'KASI' ? '한국천문연구원' : '자체 계산');

  return (
    <div className="timeline">
      <h3 className="section-title">시간대별 관측 타임라인</h3>
      <dl className="facts small">
        <div><dt>일몰</dt><dd>{t.sun.sunset ? hm(t.sun.sunset) : '-'}</dd></div>
        <div><dt>천문박명 끝</dt><dd>{t.sun.astroDusk ? hm(t.sun.astroDusk) : '-'}</dd></div>
        <div><dt>천문박명 시작</dt><dd>{t.sun.astroDawn ? hm(t.sun.astroDawn) : '-'}</dd></div>
        <div><dt>일출</dt><dd>{t.sun.sunrise ? hm(t.sun.sunrise) : '-'}</dd></div>
        <div><dt>월출</dt><dd>{t.moon.moonrise ? hm(t.moon.moonrise) : '밤 중 없음'}</dd></div>
        <div><dt>월몰</dt><dd>{t.moon.moonset ? hm(t.moon.moonset) : '밤 중 없음'}</dd></div>
        <div><dt>월령</dt><dd>{t.moon.lunAge.toFixed(1)}일</dd></div>
      </dl>
      <div style={{ width: '100%', height: 220 }}>
        <ResponsiveContainer>
          <ComposedChart data={data} margin={{ top: 8, right: 4, bottom: 0, left: -18 }}>
            <XAxis dataKey="label" tick={{ fill: '#8b93a8', fontSize: 11 }} interval={0} />
            <YAxis yAxisId="score" domain={[0, 100]} tick={{ fill: '#8b93a8', fontSize: 11 }} />
            <YAxis yAxisId="alt" orientation="right" domain={[-30, 90]} hide />
            {night.length > 0 && (
              <ReferenceArea yAxisId="score" x1={night[0].label} x2={night[night.length - 1].label} fill="#7fd1ff" fillOpacity={0.07} />
            )}
            <ReferenceLine yAxisId="alt" y={0} stroke="#555e78" strokeDasharray="3 3" />
            <Bar yAxisId="score" dataKey="weatherBar" barSize={14} isAnimationActive={false}>
              {data.map((d) => <Cell key={d.at} fill={weatherColor(d)} />)}
            </Bar>
            <Line yAxisId="alt" dataKey="moonAltShown" stroke="#e6e9f2" strokeDasharray="4 3" dot={false} isAnimationActive={false} name="달 고도" />
            <Line yAxisId="score" dataKey="score" stroke="#7fd1ff" strokeWidth={2.5} dot={{ r: 2 }} connectNulls={false} isAnimationActive={false} name="관측 지수" />
            <Tooltip contentStyle={{ background: '#101524', border: '1px solid #26304a' }} labelFormatter={(l) => `${l}시`}
              formatter={(v, name) => (name === 'weatherBar' ? [null, null] : [v as number, name as string])} />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
      <div className="legend-row small muted">
        <span><i style={{ background: '#6be3a4' }} />맑음</span><span><i style={{ background: '#ffb454' }} />구름많음</span>
        <span><i style={{ background: '#8b93a8' }} />흐림</span><span><i style={{ background: '#5b7cfa' }} />강수</span>
        <span><i className="line solid" />관측 지수</span><span><i className="line dash" />달 고도(점선 0°=지평선)</span>
        <span><i style={{ background: '#7fd1ff33' }} />천문박명 구간</span>
      </div>
      <p className="muted small">
        출몰·박명: {src(t.sun.source)} · 월령: {src(t.moon.lunAgeSource)} · 달 고도: 자체 계산 ·
        {t.weather ? ` 기상청 단기예보 ${t.weather.base} 발표${t.weather.stale ? ' (갱신 지연)' : ''} · 5km 격자` : ' 기상 예보 없음'}
      </p>
      <details className="small">
        <summary>시간별 값 표로 보기</summary>
        <table className="tbl">
          <thead><tr><th>시각</th><th>하늘</th><th>강수확률</th><th>달 고도</th><th>지수</th></tr></thead>
          <tbody>
            {t.hours.map((h) => (
              <tr key={h.at} className={h.isAstroNight ? '' : 'muted'}>
                <td>{hm(h.at)}</td><td>{weatherText(h)}</td><td>{h.pop ?? '-'}{h.pop !== null ? '%' : ''}</td>
                <td>{h.moonAlt.toFixed(0)}°</td><td>{h.score ?? '-'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}
