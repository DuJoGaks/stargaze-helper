import { useState } from 'react';
import { api, ApiError, type CellSummary, type ReportType } from '../lib/api';
import { REPORT_META } from './Badges';

interface Props { cell: CellSummary; onDone: (msg: string) => void; onClose: () => void }

export function ReportForm({ cell, onDone, onClose }: Props) {
  const [type, setType] = useState<ReportType>('GOOD');
  const [body, setBody] = useState('');
  const [nickname, setNickname] = useState(() => localStorage.getItem('nickname') ?? '');
  const [password, setPassword] = useState('');
  const [photo, setPhoto] = useState<File | null>(null);
  const [useGps, setUseGps] = useState(window.isSecureContext && 'geolocation' in navigator);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const position = () => new Promise<GeolocationPosition | null>((resolve) => {
    if (!useGps) return resolve(null);
    navigator.geolocation.getCurrentPosition(resolve, () => resolve(null), { enableHighAccuracy: true, timeout: 8000 });
  });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setError(null);
    try {
      const fd = new FormData();
      fd.set('cellId', String(cell.cellId)); fd.set('type', type); fd.set('body', body);
      fd.set('nickname', nickname); fd.set('password', password);
      const pos = await position();
      if (pos) { fd.set('lat', String(pos.coords.latitude)); fd.set('lon', String(pos.coords.longitude)); }
      if (photo) fd.set('photo', photo);
      const r = await api<{ id: number; onsiteVerified: boolean }>('/reports', { method: 'POST', body: fd });
      localStorage.setItem('nickname', nickname);
      onDone(r.onsiteVerified ? '제보가 등록되었습니다 (현장 인증)' : '제보가 등록되었습니다');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : '등록 실패');
    } finally { setBusy(false); }
  };

  return (
    <div className="modal-back" onClick={onClose}>
      <form className="modal panel" role="dialog" aria-label="현장 제보" onClick={(e) => e.stopPropagation()} onSubmit={submit}>
        <div className="sheet-head"><h2>현장 제보</h2><button type="button" className="icon" onClick={onClose} aria-label="닫기">×</button></div>
        <p className="muted small">{cell.name}</p>
        <div className="type-grid" role="radiogroup" aria-label="제보 유형">
          {(Object.keys(REPORT_META) as ReportType[]).map((k) => (
            <button type="button" key={k} role="radio" aria-checked={type === k} className={`chip ${type === k ? 'on' : ''}`} onClick={() => setType(k)}>
              {REPORT_META[k].icon} {REPORT_META[k].label}
            </button>
          ))}
        </div>
        <label className="field">내용
          <textarea rows={4} maxLength={1000} required minLength={5} value={body} onChange={(e) => setBody(e.target.value)}
            placeholder="예: 주차장 옆에 새 가로등이 생겨 남쪽 하늘이 밝아졌어요" />
        </label>
        <div className="row">
          <label className="field grow">닉네임<input required maxLength={20} value={nickname} onChange={(e) => setNickname(e.target.value)} /></label>
          <label className="field grow">비밀번호<input required type="password" minLength={4} maxLength={64} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="수정·삭제용" /></label>
        </div>
        <label className="field">사진 (선택, 5MB 이하 · 위치 정보는 자동 삭제)
          <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => setPhoto(e.target.files?.[0] ?? null)} />
        </label>
        <label className="row small">
          <input type="checkbox" checked={useGps} disabled={!window.isSecureContext} onChange={(e) => setUseGps(e.target.checked)} />
          현장 인증 (현재 위치가 이 셀 근처인지 확인, 좌표는 저장하지 않음)
        </label>
        {error && <p className="warn small">{error}</p>}
        <button className="btn wide" disabled={busy}>{busy ? '등록 중…' : '제보 등록'}</button>
      </form>
    </div>
  );
}
