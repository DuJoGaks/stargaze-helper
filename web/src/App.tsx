import { useCallback, useEffect, useState } from 'react';
import { Route, Routes, useMatch, useNavigate } from 'react-router-dom';
import type { Map as LeafletMap } from 'leaflet';
import { MapView } from './components/MapView';
import { Legend } from './components/Legend';
import { CellSheet } from './components/CellSheet';
import { Toast } from './components/Toast';
import { api, ApiError, type AppConfig, type CellSummary } from './lib/api';

export default function App() {
  const navigate = useNavigate();
  const cellMatch = useMatch('/cell/:id');
  const routeCellId = cellMatch ? Number(cellMatch.params.id) : null;

  const [config, setConfig] = useState<AppConfig | null>(null);
  const [showOverlay, setShowOverlay] = useState(true);
  const [opacity, setOpacity] = useState(0.7);
  const [selected, setSelected] = useState<CellSummary | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [, setMap] = useState<LeafletMap | null>(null);

  useEffect(() => { api<AppConfig>('/config').then(setConfig).catch(() => setToast('설정을 불러오지 못했습니다')); }, []);

  // URL(/cell/:id)과 선택 셀 동기화
  useEffect(() => {
    if (routeCellId === null) { setSelected(null); return; }
    if (selected?.cellId === routeCellId) return;
    api<CellSummary>(`/cells/${routeCellId}`).then(setSelected).catch(() => { setToast('셀을 찾을 수 없습니다'); navigate('/'); });
  }, [routeCellId]); // eslint-disable-line react-hooks/exhaustive-deps

  const onMapClick = useCallback(async (lat: number, lon: number) => {
    try {
      const cell = await api<CellSummary>(`/cells/at?lat=${lat}&lon=${lon}`);
      setSelected(cell);
      navigate(`/cell/${cell.cellId}`);
    } catch (e) {
      setToast(e instanceof ApiError && e.code === 'OUT_OF_COVERAGE' ? '서비스 범위(남한 육지) 밖입니다' : '셀 조회 실패');
    }
  }, [navigate]);

  return (
    <div className="app">
      <MapView config={config} overlayOpacity={opacity} showOverlay={showOverlay} selected={selected}
        onMapClick={onMapClick} onReady={setMap} />
      <header className="topbar panel"><strong>별빛 지도</strong></header>
      <Legend show={showOverlay} opacity={opacity} onToggle={() => setShowOverlay((v) => !v)} onOpacity={setOpacity}
        synthetic={config?.lightTiles?.product === 'SYNTHETIC'} />
      <Routes>
        <Route path="/cell/:id" element={selected ? <CellSheet cell={selected} onClose={() => navigate('/')} /> : null} />
        <Route path="*" element={null} />
      </Routes>
      <Toast message={toast} onDone={() => setToast(null)} />
    </div>
  );
}
