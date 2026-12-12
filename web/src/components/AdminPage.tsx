import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, ApiError, jsonInit, type Report } from '../lib/api';
import { REPORT_META } from './Badges';

type Status = 'HIDDEN' | 'VISIBLE' | 'DELETED';

export function AdminPage() {
  const [token, setToken] = useState(() => sessionStorage.getItem('adminToken') ?? '');
  const [input, setInput] = useState('');
  const [status, setStatus] = useState<Status>('HIDDEN');
  const [items, setItems] = useState<Report[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const auth = { Authorization: `Bearer ${token}` };
  const load = useCallback(async () => {
    if (!token) return;
    setError(null);
    try {
      setItems((await api<{ items: Report[] }>(`/admin/reports?status=${status}`, { headers: { Authorization: `Bearer ${token}` } })).items);
    } catch (e) {
      setItems(null);
      setError(e instanceof ApiError ? e.message : '불러오기 실패');
      if (e instanceof ApiError && e.status === 401) { sessionStorage.removeItem('adminToken'); setToken(''); }
    }
  }, [token, status]);
  useEffect(() => { load(); }, [load]);

  const setReportStatus = async (id: number, s: 'VISIBLE' | 'DELETED') => {
    try { await api(`/admin/reports/${id}`, jsonInit('PATCH', { status: s }, auth)); await load(); }
    catch (e) { setError(e instanceof ApiError ? e.message : '실패'); }
  };

  if (!token) {
    return (
      <main className="admin">
        <h1>관리자</h1>
        <form className="row" onSubmit={(e) => { e.preventDefault(); sessionStorage.setItem('adminToken', input); setToken(input); }}>
          <input className="grow" type="password" placeholder="관리자 토큰" value={input} onChange={(e) => setInput(e.target.value)} />
          <button className="btn">확인</button>
        </form>
        {error && <p className="warn">{error}</p>}
        <Link to="/">← 지도로</Link>
      </main>
    );
  }

  return (
    <main className="admin">
      <div className="row"><h1 className="grow">제보 관리</h1><Link to="/">← 지도로</Link></div>
      <div className="row">
        {(['HIDDEN', 'VISIBLE', 'DELETED'] as Status[]).map((s) => (
          <button key={s} className={`chip ${s === status ? 'on' : ''}`} onClick={() => setStatus(s)}>
            {{ HIDDEN: '숨김(신고 누적)', VISIBLE: '공개', DELETED: '삭제' }[s]}
          </button>
        ))}
        <button className="chip ghost" onClick={() => { sessionStorage.removeItem('adminToken'); setToken(''); }}>로그아웃</button>
      </div>
      {error && <p className="warn">{error}</p>}
      {items?.length === 0 && <p className="muted">해당 상태의 제보가 없습니다.</p>}
      <ul className="reports">
        {items?.map((r) => (
          <li key={r.id} className="report">
            <div className="row small">
              <span className={`badge ${REPORT_META[r.type].tone}`}>{REPORT_META[r.type].label}</span>
              <Link to={`/cell/${r.cellId}`}>셀 #{r.cellId}</Link>
              <span className="muted grow">{r.nickname} · {r.createdAt.slice(0, 16).replace('T', ' ')} · 신고 {r.flagCount}</span>
            </div>
            <p className="report-body">{r.body}</p>
            {r.photoUrl && <img className="report-photo" src={r.photoUrl} alt="" />}
            <div className="row report-actions">
              {r.status !== 'VISIBLE' && <button className="btn ghost" onClick={() => setReportStatus(r.id, 'VISIBLE')}>공개로 복구</button>}
              {r.status !== 'DELETED' && <button className="btn danger" onClick={() => setReportStatus(r.id, 'DELETED')}>삭제</button>}
            </div>
          </li>
        ))}
      </ul>
    </main>
  );
}
