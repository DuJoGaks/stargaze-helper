import { useCallback, useEffect, useState } from 'react';
import { api, ApiError, jsonInit, type CellSummary, type Report } from '../lib/api';
import { REPORT_META } from './Badges';
import { ReportForm } from './ReportForm';

const dateText = (iso: string) => iso.slice(0, 10).replaceAll('-', '.');

export function ReportList({ cell, onToast }: { cell: CellSummary; onToast: (m: string) => void }) {
  const [items, setItems] = useState<Report[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Report | null>(null);

  const load = useCallback(async (p: number) => {
    const r = await api<{ items: Report[]; hasMore: boolean }>(`/cells/${cell.cellId}/reports?page=${p}&size=10`);
    setItems((prev) => (p === 1 ? r.items : [...prev, ...r.items]));
    setHasMore(r.hasMore); setPage(p);
  }, [cell.cellId]);

  useEffect(() => { load(1).catch(() => onToast('제보를 불러오지 못했습니다')); }, [load, onToast]);

  const act = async (fn: () => Promise<unknown>, ok: string) => {
    try { await fn(); onToast(ok); await load(1); } catch (e) { onToast(e instanceof ApiError ? e.message : '실패'); }
  };

  const flag = (r: Report) => {
    if (!confirm('이 제보를 부적절한 글로 신고할까요?')) return;
    act(() => api(`/reports/${r.id}/flags`, jsonInit('POST', {})), '신고했습니다');
  };
  const remove = (r: Report) => {
    const pw = prompt('삭제하려면 글 비밀번호를 입력하세요');
    if (pw) act(() => api(`/reports/${r.id}`, jsonInit('DELETE', { password: pw })), '삭제했습니다');
  };

  const recent = items.filter((r) => r.recent);
  const old = items.filter((r) => !r.recent);

  const card = (r: Report) => (
    <li key={r.id} className={`report ${r.recent ? 'recent' : ''}`}>
      <div className="row">
        <span className={`badge ${REPORT_META[r.type].tone}`}>{REPORT_META[r.type].icon} {REPORT_META[r.type].label}</span>
        {r.onsiteVerified && <span className="badge good" title="작성 위치가 이 셀 근처였습니다">📍 현장 인증</span>}
        <span className="muted small grow" style={{ textAlign: 'right' }}>{r.nickname} · {dateText(r.createdAt)}{r.edited ? ' (수정됨)' : ''}</span>
      </div>
      <p className="report-body">{r.body}</p>
      {r.photoUrl && <a href={r.photoUrl} target="_blank" rel="noreferrer"><img className="report-photo" src={r.photoUrl} alt="제보 사진" loading="lazy" /></a>}
      <div className="row report-actions small">
        <button className="link-btn" onClick={() => setEditing(r)}>수정</button>
        <button className="link-btn" onClick={() => remove(r)}>삭제</button>
        <button className="link-btn" onClick={() => flag(r)}>신고</button>
      </div>
    </li>
  );

  return (
    <div>
      <div className="row">
        <h3 className="section-title grow">현장 제보 <span className="muted small">최근 30일 {recent.length}건</span></h3>
        <button className="btn" onClick={() => setFormOpen(true)}>제보하기</button>
      </div>
      <p className="muted small">제보는 참고용이며 관측 점수에는 반영되지 않습니다.</p>
      {items.length === 0 && <p className="muted small">아직 제보가 없습니다. 다녀오셨다면 첫 제보를 남겨 주세요.</p>}
      <ul className="reports">{recent.map(card)}</ul>
      {old.length > 0 && (
        <details>
          <summary className="small muted">30일 이전 제보 {old.length}건</summary>
          <ul className="reports">{old.map(card)}</ul>
        </details>
      )}
      {hasMore && <button className="btn ghost wide" onClick={() => load(page + 1)}>더 보기</button>}
      {formOpen && <ReportForm cell={cell} onClose={() => setFormOpen(false)} onDone={(m) => { setFormOpen(false); onToast(m); load(1); }} />}
      {editing && <EditDialog report={editing} onClose={() => setEditing(null)}
        onSave={(pw, body) => act(() => api(`/reports/${editing.id}`, jsonInit('PATCH', { password: pw, body })), '수정했습니다').then(() => setEditing(null))} />}
    </div>
  );
}

function EditDialog({ report, onClose, onSave }: { report: Report; onClose: () => void; onSave: (pw: string, body: string) => void }) {
  const [body, setBody] = useState(report.body);
  const [pw, setPw] = useState('');
  return (
    <div className="modal-back" onClick={onClose}>
      <form className="modal panel" onClick={(e) => e.stopPropagation()} onSubmit={(e) => { e.preventDefault(); onSave(pw, body); }}>
        <div className="sheet-head"><h2>제보 수정</h2><button type="button" className="icon" onClick={onClose} aria-label="닫기">×</button></div>
        <label className="field">내용<textarea rows={4} minLength={5} maxLength={1000} value={body} onChange={(e) => setBody(e.target.value)} /></label>
        <label className="field">글 비밀번호<input type="password" required value={pw} onChange={(e) => setPw(e.target.value)} /></label>
        <button className="btn wide">저장</button>
      </form>
    </div>
  );
}
