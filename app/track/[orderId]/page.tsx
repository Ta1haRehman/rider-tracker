'use client';

import { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import { useParams } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { getRoutes, RouteResult } from '@/lib/osrm';

const RiderMap = dynamic(() => import('@/components/RiderMap'), { ssr: false });

interface Order {
  id: string;
  rider_id: string | null;
  pickup_lat: number;
  pickup_lng: number;
  dest_lat: number;
  dest_lng: number;
  status: string;
}

export default function TrackOrderPage() {
  const { orderId } = useParams<{ orderId: string }>();
  const [order, setOrder] = useState<Order | null>(null);
  const [riderPos, setRiderPos] = useState<{ lat: number; lng: number } | null>(null);
  const [mainRoute, setMainRoute] = useState<RouteResult | null>(null);
  const [alternates, setAlternates] = useState<RouteResult[]>([]);

  // Load order + subscribe to status changes
  useEffect(() => {
    supabase.from('orders').select('*').eq('id', orderId).single().then(({ data }) => {
      if (data) setOrder(data);
    });

    const channel = supabase
      .channel(`order-${orderId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'orders', filter: `id=eq.${orderId}` },
        (payload) => setOrder(payload.new as Order)
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [orderId]);

  // Subscribe to rider location once we know which rider
  useEffect(() => {
    if (!order?.rider_id) return;

    supabase
      .from('rider_locations')
      .select('lat, lng')
      .eq('rider_id', order.rider_id)
      .single()
      .then(({ data }) => {
        if (data) setRiderPos({ lat: data.lat, lng: data.lng });
      });

    const channel = supabase
      .channel(`rider-${order.rider_id}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'rider_locations', filter: `rider_id=eq.${order.rider_id}` },
        (payload) => {
          const row = payload.new as { lat: number; lng: number };
          setRiderPos({ lat: row.lat, lng: row.lng });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [order?.rider_id]);

  // Determine target based on status, and refetch route when rider moves
  useEffect(() => {
    if (!order || !riderPos) return;

    const target =
      order.status === 'accepted'
        ? { lat: order.pickup_lat, lng: order.pickup_lng } // heading to pickup
        : { lat: order.dest_lat, lng: order.dest_lng }; // picked_up / delivering -> heading to destination

    if (order.status === 'delivered') return; // no need to keep routing

    getRoutes(riderPos.lat, riderPos.lng, target.lat, target.lng).then(({ main, alternates }) => {
      setMainRoute(main);
      setAlternates(alternates);
    });
  }, [order, riderPos]);

  if (!order) return <div className="p-8">Loading order...</div>;
  if (!riderPos) return <div className="p-8">Waiting for rider to accept and go live...</div>;

  const target =
    order.status === 'accepted'
      ? { lat: order.pickup_lat, lng: order.pickup_lng, label: 'Pickup point' }
      : { lat: order.dest_lat, lng: order.dest_lng, label: 'Destination' };

  const distanceKm = mainRoute ? (mainRoute.distanceMeters / 1000).toFixed(2) : null;
  const etaMin = mainRoute ? Math.round(mainRoute.durationSeconds / 60) : null;

  return (
    <div className="h-screen w-screen relative">
      <RiderMap
        riderLat={riderPos.lat}
        riderLng={riderPos.lng}
        targetLat={target.lat}
        targetLng={target.lng}
        targetLabel={target.label}
        mainRoute={mainRoute?.coords || []}
        alternateRoutes={alternates.map((a) => a.coords)}
      />

      <div className="absolute top-4 left-4 z-[1000] bg-white shadow-lg rounded-lg px-4 py-2">
        <p className="font-bold uppercase text-sm text-red-600">{order.status.replace('_', ' ')}</p>
        {mainRoute && (
          <>
            <p className="font-bold">{distanceKm} km</p>
            <p className="text-sm text-gray-600">ETA: {etaMin} min</p>
          </>
        )}
      </div>
    </div>
  );
}