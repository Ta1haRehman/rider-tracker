'use client';

import { MapContainer, TileLayer, Marker, Popup, Polyline, useMap } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';
import { useEffect } from 'react';

const riderIcon = new L.Icon({
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
  iconSize: [25, 41],
  iconAnchor: [12, 41],
});

const targetIcon = new L.Icon({
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
  iconSize: [25, 41],
  iconAnchor: [12, 41],
});

interface RiderMapProps {
  riderLat: number;
  riderLng: number;
  targetLat: number;
  targetLng: number;
  targetLabel: string; // "Pickup point" or "Destination", set by track page based on order status
  mainRoute: [number, number][]; // [lat, lng][]
  alternateRoutes: [number, number][][]; // one array of coords per alternate
}

// Helper to auto-fit map bounds to rider + target
function FitBounds({ points }: { points: [number, number][] }) {
  const map = useMap();
  useEffect(() => {
    if (points.length > 0) {
      map.fitBounds(points, { padding: [50, 50] });
    }
  }, [points, map]);
  return null;
}

export default function RiderMap({
  riderLat,
  riderLng,
  targetLat,
  targetLng,
  targetLabel,
  mainRoute,
  alternateRoutes,
}: RiderMapProps) {
  const boundsPoints: [number, number][] = [[riderLat, riderLng], [targetLat, targetLng]];

  return (
    <MapContainer center={[riderLat, riderLng]} zoom={14} style={{ height: '100%', width: '100%' }}>
      <TileLayer
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        attribution='&copy; OpenStreetMap contributors'
      />
      <Marker position={[riderLat, riderLng]} icon={riderIcon}>
        <Popup>Rider</Popup>
      </Marker>
      <Marker position={[targetLat, targetLng]} icon={targetIcon}>
        <Popup>{targetLabel}</Popup>
      </Marker>

      {/* Alternate routes drawn first, underneath the main route */}
      {alternateRoutes.map((coords, i) => (
        <Polyline
          key={`alt-${i}`}
          positions={coords}
          pathOptions={{ color: '#9CA3AF', weight: 4, dashArray: '6 8' }}
        />
      ))}

      {mainRoute.length > 0 && (
        <Polyline positions={mainRoute} pathOptions={{ color: '#E52330', weight: 5 }} />
      )}

      <FitBounds points={boundsPoints} />
    </MapContainer>
  );
}