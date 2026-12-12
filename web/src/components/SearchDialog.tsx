import { useState } from 'react';
import { ApiError, type GeocodeItem } from '../lib/api';
import { geocode } from '../lib/geocode';

interface Props {
  vworldKey: string | null;
  onPick: (p: { lat: number; lon: number; label: string }) => void;
  onUseMapCenter: () => void;
  onClose: () => void;
}

export function SearchDialog({ vworldKey, onPick, onUseMapCenter, onClose }: Props) {
  const [q, setQ] = useState('');
  const [items, setItems] = useState<GeocodeItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const search = async (e: React.FormEvent) => {
    e.preventDefault();
    if (q.trim().length < 2) return;
    setLoading(true); setError(null);
    try {
      setItems(await geocode(q.trim(), vworldKey));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : '검색 실패');
    } finally { setLoading(false); }
  };

  return (
    <div className="modal-back" onClick={onClose}>
      <div className="modal panel" role="dialog" aria-label="출발지 검색" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-head"><h2>출발지 정하기</h2><button className="icon" onClick={onClose} aria-label="닫기">×</button></div>
        <form onSubmit={search} className="row">
          <input autoFocus className="grow" placeholder="주소·장소 (예: 서울역)" value={q} onChange={(e) => setQ(e.target.value)} />
          <button className="btn" disabled={loading}>{loading ? '검색 중…' : '검색'}</button>
        </form>
        {error && <p className="warn small">{error}</p>}
        <ul className="list">
          {items?.map((it, i) => (
            <li key={i}><button className="list-btn" onClick={() => onPick({ lat: it.lat, lon: it.lon, label: it.label })}>
              <strong>{it.label}</strong><span className="muted small">{it.sub}</span>
            </button></li>
          ))}
          {items && items.length === 0 && <li className="muted small">검색 결과가 없습니다</li>}
        </ul>
        <button className="btn ghost wide" onClick={onUseMapCenter}>지금 보이는 지도 중심을 출발지로</button>
      </div>
    </div>
  );
}
