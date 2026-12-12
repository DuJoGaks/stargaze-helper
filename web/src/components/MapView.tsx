import { useEffect, useRef, useState } from 'react';
import { MapContainer, Polygon, TileLayer, useMap, useMapEvents } from 'react-leaflet';
import type { LatLngExpression, Map as LeafletMap } from 'leaflet';
import type { AppConfig, CellSummary } from '../lib/api';

interface Props {
  config: AppConfig | null;
  overlayOpacity: number;
  showOverlay: boolean;
  selected: CellSummary | null;
  onMapClick: (lat: number, lon: number) => void;
  onReady?: (map: LeafletMap) => void;
  children?: React.ReactNode;
}

const KOREA_CENTER: LatLngExpression = [36.4, 127.8];

function ClickHandler({ onMapClick }: { onMapClick: Props['onMapClick'] }) {
  useMapEvents({ click: (e) => onMapClick(e.latlng.lat, e.latlng.lng) });
  return null;
}

function ReadyHook({ onReady }: { onReady?: Props['onReady'] }) {
  const map = useMap();
  useEffect(() => { onReady?.(map); }, [map, onReady]);
  return null;
}

export function MapView({ config, overlayOpacity, showOverlay, selected, onMapClick, onReady, children }: Props) {
  const [vworldFailed, setVworldFailed] = useState(false);
  const tileErrors = useRef(0);
  const vk = vworldFailed ? null : config?.vworldKey;
  return (
    <MapContainer center={KOREA_CENTER} zoom={7} minZoom={6} maxZoom={14} zoomControl={false}
      maxBounds={[[31.5, 122.5], [40, 133.5]]} className="map">
      {vk ? (
        <TileLayer url={`https://api.vworld.kr/req/wmts/1.0.0/${vk}/midnight/{z}/{y}/{x}.png`}
          attribution='&copy; <a href="https://www.vworld.kr">VWorld</a>' maxZoom={18}
          // VWorld 타일을 못 받으면(해외 접속 차단·키 도메인 불일치 등) OSM 배경으로 전환
          eventHandlers={{ tileerror: () => { if (++tileErrors.current >= 4) setVworldFailed(true); } }} />
      ) : (
        // VWorld 키가 없을 때의 대체 배경지도: OSM 타일을 CSS 필터로 어둡게 표시
        <TileLayer url="https://tile.openstreetmap.org/{z}/{x}/{y}.png" className="osm-dark" maxZoom={18}
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' />
      )}
      {showOverlay && config?.lightTiles && (
        <TileLayer url={config.lightTiles.url} opacity={overlayOpacity} maxNativeZoom={config.lightTiles.maxNativeZoom}
          minNativeZoom={6} attribution="광해: NASA Black Marble (자체 등급)" />
      )}
      {selected && (
        <Polygon positions={selected.polygon} pathOptions={{ color: '#7fd1ff', weight: 2, fillOpacity: 0.15 }} />
      )}
      <ClickHandler onMapClick={onMapClick} />
      <ReadyHook onReady={onReady} />
      {children}
    </MapContainer>
  );
}
