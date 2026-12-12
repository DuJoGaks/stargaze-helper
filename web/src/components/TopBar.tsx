import { kstDay } from '../lib/format';

const DAY_LABELS = ['오늘 밤', '내일 밤', '모레 밤'];
const RADII = [10, 20, 30, 50];

interface Props {
  date: string;
  radius: number;
  onDate: (d: string) => void;
  onRadius: (r: number) => void;
  onSearch: () => void;
  onLocate: () => void;
  originLabel: string;
  redMode: boolean;
  onRedMode: () => void;
}

export function TopBar({ date, radius, onDate, onRadius, onSearch, onLocate, originLabel, redMode, onRedMode }: Props) {
  return (
    <header className="topbar panel">
      <div className="row">
        <strong className="brand">별빛 지도</strong>
        <button className="chip ghost" onClick={onLocate} title="현재 위치">◎ 내 위치</button>
        <button className="chip ghost grow" onClick={onSearch} title="출발지 검색">🔍 {originLabel}</button>
        <button className={`chip ghost ${redMode ? 'on' : ''}`} onClick={onRedMode} aria-pressed={redMode} title="레드 모드 (암적응 보호)">● 레드</button>
      </div>
      <div className="row scroll-x">
        {DAY_LABELS.map((label, i) => {
          const d = kstDay(i);
          return <button key={d} className={`chip ${d === date ? 'on' : ''}`} onClick={() => onDate(d)} aria-pressed={d === date}>{label}</button>;
        })}
        <span className="sep" />
        {RADII.map((r) => (
          <button key={r} className={`chip ${r === radius ? 'on' : ''}`} onClick={() => onRadius(r)} aria-pressed={r === radius}>{r}km</button>
        ))}
      </div>
    </header>
  );
}
