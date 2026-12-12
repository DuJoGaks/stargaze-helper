import { useCallback, useEffect, useState } from 'react';
import { divIcon } from 'leaflet';
import { Marker, useMap, useMapEvents } from 'react-leaflet';
import { api, type BadgeCell } from '../lib/api';

const MIN_ZOOM = 9;

function iconFor(b: BadgeCell) {
  const c = b.counts;
  const symbol = c.CLOSED ? '⛔' : c.NEW_LIGHT ? '💡' : c.ACCESS ? '🚧' : '✅';
  return divIcon({ className: '', html: `<div class="report-pin">${symbol}</div>`, iconSize: [22, 22], iconAnchor: [11, 22] });
}

/** 지도에 보이는 영역의 최근 30일 제보 배지 (줌 9 이상) */
export function ReportMarkers({ onSelect, refreshKey }: { onSelect: (id: number) => void; refreshKey: number }) {
  const map = useMap();
  const [items, setItems] = useState<BadgeCell[]>([]);
  const load = useCallback(() => {
    if (map.getZoom() < MIN_ZOOM) { setItems([]); return; }
    const b = map.getBounds();
    api<{ items: BadgeCell[] }>(`/report-badges?bbox=${[b.getSouth(), b.getWest(), b.getNorth(), b.getEast()].map((v) => v.toFixed(4)).join(',')}`)
      .then((r) => setItems(r.items)).catch(() => {});
  }, [map]);
  useMapEvents({ moveend: load });
  useEffect(() => { load(); }, [load, refreshKey]);
  return (
    <>
      {items.map((b) => (
        <Marker key={b.cellId} position={[b.lat, b.lon]} icon={iconFor(b)} eventHandlers={{ click: () => onSelect(b.cellId) }}
          title={`최근 제보: 통제 ${b.counts.CLOSED} · 조명 ${b.counts.NEW_LIGHT} · 접근 ${b.counts.ACCESS} · 양호 ${b.counts.GOOD}`} />
      ))}
    </>
  );
}
