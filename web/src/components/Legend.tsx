import { useState } from 'react';
import { GRADE_COLORS, GRADE_LABELS } from '../lib/grades';

interface Props {
  show: boolean;
  opacity: number;
  onToggle: () => void;
  onOpacity: (v: number) => void;
  synthetic: boolean;
}

export function Legend({ show, opacity, onToggle, onOpacity, synthetic }: Props) {
  const [open, setOpen] = useState(() => window.innerWidth >= 900);
  return (
    <div className="legend panel">
      <div className="row">
        <label className="row grow">
          <input type="checkbox" checked={show} onChange={onToggle} /> 광해 지도
        </label>
        <button className="icon small-icon" onClick={() => setOpen((v) => !v)} aria-label={open ? '범례 접기' : '범례 펼치기'}>{open ? '▴' : '▾'}</button>
      </div>
      {show && open && (
        <>
          <input aria-label="광해 지도 투명도" type="range" min={0} max={1} step={0.05} value={opacity}
            onChange={(e) => onOpacity(Number(e.target.value))} />
          <ul>
            {[1, 2, 3, 4, 5].map((g) => (
              <li key={g}><span className="swatch" style={{ background: GRADE_COLORS[g] }} />{g}등급 {GRADE_LABELS[g]}</li>
            ))}
          </ul>
          <p className="muted small">자체 5단계 등급 (Bortle 아님)</p>
          {synthetic && <p className="warn small">개발용 합성 데이터</p>}
        </>
      )}
    </div>
  );
}
