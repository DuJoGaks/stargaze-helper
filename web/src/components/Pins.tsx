import { divIcon } from 'leaflet';
import { CircleMarker, Marker } from 'react-leaflet';
import type { RecItem } from '../lib/api';

const rankIcon = (n: number, active: boolean) =>
  divIcon({ className: '', html: `<div class="pin ${active ? 'active' : ''}">${n}</div>`, iconSize: [28, 28], iconAnchor: [14, 14] });

export function RecPins({ items, selectedId, onSelect }: { items: RecItem[]; selectedId: number | null; onSelect: (id: number) => void }) {
  return (
    <>
      {items.map((it, i) => (
        <Marker key={it.cellId} position={[it.lat, it.lon]} icon={rankIcon(i + 1, it.cellId === selectedId)}
          eventHandlers={{ click: () => onSelect(it.cellId) }} keyboard title={it.name} />
      ))}
    </>
  );
}

export function OriginMarker({ lat, lon }: { lat: number; lon: number }) {
  return <CircleMarker center={[lat, lon]} radius={7} pathOptions={{ color: '#fff', weight: 2, fillColor: '#3fa9ff', fillOpacity: 1 }} />;
}
