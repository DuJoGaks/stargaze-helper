import { useCallback, useEffect, useState } from 'react';
import { Route, Routes, useMatch, useNavigate } from 'react-router-dom';
import type { Map as LeafletMap } from 'leaflet';
import { MapView } from './components/MapView';
import { Legend } from './components/Legend';
import { CellSheet } from './components/CellSheet';
import { TimelineChart } from './components/TimelineChart';
import { ReportList } from './components/ReportList';
import { ReportMarkers } from './components/ReportMarkers';
import { AdminPage } from './components/AdminPage';
import { Toast } from './components/Toast';
import { TopBar } from './components/TopBar';
import { SearchDialog } from './components/SearchDialog';
import { RecommendSheet } from './components/RecommendSheet';
import { OriginMarker, RecPins } from './components/Pins';
import { api, ApiError, qs, type AppConfig, type CellSummary, type RecResponse } from './lib/api';
import { kstDay } from './lib/format';

interface Origin { lat: number; lon: number; label: string }

export default function App() {
  const isAdmin = useMatch('/admin');
  return isAdmin ? <AdminPage /> : <MapApp />;
}

function MapApp() {
  const navigate = useNavigate();
  const cellMatch = useMatch('/cell/:id');
  const routeCellId = cellMatch ? Number(cellMatch.params.id) : null;

  const [config, setConfig] = useState<AppConfig | null>(null);
  const [showOverlay, setShowOverlay] = useState(true);
  const [opacity, setOpacity] = useState(0.6);
  const [selected, setSelected] = useState<CellSummary | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [map, setMap] = useState<LeafletMap | null>(null);
  const [date, setDate] = useState(kstDay(0));
  const [radius, setRadius] = useState(30);
  const [origin, setOrigin] = useState<Origin | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [rec, setRec] = useState<RecResponse | null>(null);
  const [recLoading, setRecLoading] = useState(false);
  const [recError, setRecError] = useState<string | null>(null);
  const [recOpen, setRecOpen] = useState(true);
  const [redMode, setRedMode] = useState(() => localStorage.getItem('redMode') === '1');

  useEffect(() => { localStorage.setItem('redMode', redMode ? '1' : '0'); }, [redMode]);
  useEffect(() => { api<AppConfig>('/config').then(setConfig).catch(() => setToast('설정을 불러오지 못했습니다')); }, []);

  const locate = useCallback(() => {
    if (!('geolocation' in navigator) || !window.isSecureContext) { setSearchOpen(true); return; }
    navigator.geolocation.getCurrentPosition(
      (p) => setOrigin({ lat: p.coords.latitude, lon: p.coords.longitude, label: '현재 위치' }),
      () => { setToast('위치 권한이 없어 출발지를 직접 정해 주세요'); setSearchOpen(true); },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 300000 },
    );
  }, []);
  useEffect(() => { locate(); }, [locate]);

  // 추천 조회
  useEffect(() => {
    if (!origin) return;
    let cancelled = false;
    setRecLoading(true); setRecError(null);
    api<RecResponse>(`/recommendations?${qs({ lat: origin.lat.toFixed(5), lon: origin.lon.toFixed(5), radius, date })}`)
      .then((r) => { if (!cancelled) setRec(r); })
      .catch((e) => { if (!cancelled) { setRec(null); setRecError(e instanceof ApiError ? e.message : '추천 실패'); } })
      .finally(() => { if (!cancelled) setRecLoading(false); });
    return () => { cancelled = true; };
  }, [origin, radius, date]);

  // 추천 결과가 오면 출발지와 핀이 모두 보이게
  useEffect(() => {
    if (!map || !origin || !rec || routeCellId !== null) return;
    const pts: [number, number][] = [[origin.lat, origin.lon], ...rec.items.map((i) => [i.lat, i.lon] as [number, number])];
    const desktop = window.innerWidth >= 900; // 데스크톱은 왼쪽 목록, 모바일은 아래 시트가 지도를 가린다
    map.fitBounds(pts, desktop
      ? { paddingTopLeft: [460, 130], paddingBottomRight: [200, 40], maxZoom: 11 }
      : { paddingTopLeft: [30, 130], paddingBottomRight: [30, 280], maxZoom: 11 });
  }, [map, rec]); // eslint-disable-line react-hooks/exhaustive-deps

  // URL(/cell/:id)과 선택 셀 동기화
  useEffect(() => {
    if (routeCellId === null) { setSelected(null); return; }
    if (selected?.cellId === routeCellId) return;
    api<CellSummary>(`/cells/${routeCellId}`).then(setSelected)
      .catch(() => { setToast('셀을 찾을 수 없습니다'); navigate('/'); });
  }, [routeCellId]); // eslint-disable-line react-hooks/exhaustive-deps

  // 선택 셀로 지도 이동 (주소로 바로 들어온 경우 포함)
  useEffect(() => {
    if (map && selected) map.setView([selected.lat, selected.lon], Math.max(map.getZoom(), 10));
  }, [map, selected?.cellId]); // eslint-disable-line react-hooks/exhaustive-deps

  const onMapClick = useCallback(async (lat: number, lon: number) => {
    try {
      const cell = await api<CellSummary>(`/cells/at?${qs({ lat, lon })}`);
      setSelected(cell);
      navigate(`/cell/${cell.cellId}`);
    } catch (e) {
      setToast(e instanceof ApiError && e.code === 'OUT_OF_COVERAGE' ? '서비스 범위(남한 육지) 밖입니다' : '셀 조회 실패');
    }
  }, [navigate]);

  const selectCell = useCallback((id: number) => navigate(`/cell/${id}`), [navigate]);

  return (
    <div className="app">
      <MapView config={config} overlayOpacity={opacity} showOverlay={showOverlay} selected={selected}
        onMapClick={onMapClick} onReady={setMap}>
        {origin && <OriginMarker lat={origin.lat} lon={origin.lon} />}
        <ReportMarkers onSelect={selectCell} refreshKey={selected?.cellId ?? 0} />
        {rec && <RecPins items={rec.items} selectedId={selected?.cellId ?? null} onSelect={selectCell} />}
      </MapView>
      <TopBar date={date} radius={radius} onDate={setDate} onRadius={setRadius}
        onSearch={() => setSearchOpen(true)} onLocate={locate} originLabel={origin?.label ?? '출발지 선택'}
        redMode={redMode} onRedMode={() => setRedMode((v) => !v)} />
      <Legend show={showOverlay} opacity={opacity} onToggle={() => setShowOverlay((v) => !v)} onOpacity={setOpacity}
        synthetic={config?.lightTiles?.product === 'SYNTHETIC'} />
      <Routes>
        <Route path="/cell/:id" element={selected ? <CellSheet cell={selected} date={date} onClose={() => navigate('/')}>
          <TimelineChart cellId={selected.cellId} date={date} />
          <ReportList cell={selected} onToast={setToast} />
        </CellSheet> : null} />
        <Route path="*" element={
          <RecommendSheet data={rec} loading={recLoading} error={recError} expanded={recOpen} onToggle={() => setRecOpen((v) => !v)}
            onSelect={selectCell} onWiden={() => setRadius(50)} onNextDay={() => setDate(kstDay(date === kstDay(0) ? 1 : 2))} />
        } />
      </Routes>
      {searchOpen && (
        <SearchDialog vworldKey={config?.vworldKey ?? null} onClose={() => setSearchOpen(false)}
          onPick={(p) => { setOrigin(p); setSearchOpen(false); }}
          onUseMapCenter={() => {
            const c = map?.getCenter();
            if (c) setOrigin({ lat: c.lat, lon: c.lng, label: '지도 중심' });
            setSearchOpen(false);
          }} />
      )}
      <Toast message={toast} onDone={() => setToast(null)} />
      {redMode && <div className="red-filter" aria-hidden />}
    </div>
  );
}
