'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';

export default function RiderPage() {
  const [status, setStatus] = useState('Idle');
  const riderId = 'rider-001';

  useEffect(() => {
    if (!navigator.geolocation) {
      setStatus('Geolocation is not supported by your browser');
      return;
    }

    const watchId = navigator.geolocation.watchPosition(
      async (pos) => {
        const { latitude, longitude } = pos.coords;
        setStatus(`Sending: ${latitude.toFixed(5)}, ${longitude.toFixed(5)}`);

        await supabase.from('rider_locations').upsert(
          {
            rider_id: riderId,
            lat: latitude,
            lng: longitude,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'rider_id' }
        );
      },
      (err) => setStatus(`Error: ${err.message}`),
      { enableHighAccuracy: true, maximumAge: 0, timeout: 5000 }
    );

    return () => navigator.geolocation.clearWatch(watchId);
  }, []);

  const sendManualUpdate = async () => {
    const baseLat = 33.6844;
    const baseLng = 73.0479;
    const randomLat = baseLat + (Math.random() - 0.5) * 0.01;
    const randomLng = baseLng + (Math.random() - 0.5) * 0.01;

    setStatus(`Simulated: ${randomLat.toFixed(5)}, ${randomLng.toFixed(5)}`);

    await supabase.from('rider_locations').upsert(
      {
        rider_id: riderId,
        lat: randomLat,
        lng: randomLng,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'rider_id' }
    );
  };

  return (
    <div className="p-8 max-w-md space-y-4">
      <h1 className="text-xl font-bold">Rider Broadcaster</h1>
      <p className="p-3 bg-gray-100 rounded border text-sm font-mono">{status}</p>
      <button
        onClick={sendManualUpdate}
        className="w-full py-2 px-4 bg-blue-600 text-white font-medium rounded hover:bg-blue-700 transition"
      >
        Simulate Jump Move
      </button>
    </div>
  );
}