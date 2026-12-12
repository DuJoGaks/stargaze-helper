import type { CellSummary } from '../lib/api';
import { GRADE_COLORS, GRADE_LABELS } from '../lib/grades';

export function CellSheet({ cell, onClose }: { cell: CellSummary; onClose: () => void }) {
  return (
    <section className="sheet panel" aria-label="셀 상세">
      <div className="sheet-head">
        <h2>{cell.name}</h2>
        <button className="icon" onClick={onClose} aria-label="닫기">×</button>
      </div>
      <p>
        <span className="swatch" style={{ background: GRADE_COLORS[cell.lightGrade] }} />
        광해 {cell.lightGrade}등급 · {GRADE_LABELS[cell.lightGrade]}
      </p>
    </section>
  );
}
