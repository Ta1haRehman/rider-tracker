'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';

const RIDER_ID = 'rider-001'; // hardcoded for testing

interface Order {
  id: string;
  pickup_lat: number;
  pickup_lng: number;
  dest_lat: number;
  dest_lng: number;
  status: string;
  rider_id: string | null;
}

export default function RiderDashboard() {
  const [pendingOrders, setPendingOrders] = useState<Order[]>([]);
  const [activeOrder, setActiveOrder] = useState<Order | null>(null);
  const [watchId, setWatchId] = useState<number | null>(null);

  // Load pending orders + this rider's active order
  useEffect(() => {
    const load = async () => {
      const { data: pending } = await supabase
        .from('orders')
        .select('*')
        .eq('status', 'pending');
      setPendingOrders(pending || []);

      const { data: active } = await supabase
        .from('orders')
        .select('*')
        .eq('rider_id', RIDER_ID)
        .in('status', ['accepted', 'picked_up', 'delivering'])
        .maybeSingle();
      setActiveOrder(active);
    };

    load();

    const channel = supabase
      .channel('orders-changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, load)
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  // Start sending live location once rider has an active order
  useEffect(() => {
    if (!activeOrder) {
      if (watchId !== null) {
        navigator.geolocation.clearWatch(watchId);
        setWatchId(null);
      }
      return;
    }

    if (watchId !== null) return; // already watching

    const id = navigator.geolocation.watchPosition(
      async (pos) => {
        await supabase.from('rider_locations').upsert(
          {
            rider_id: RIDER_ID,
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'rider_id' }
        );
      },
      (err) => console.error(err),
      { enableHighAccuracy: true, maximumAge: 0, timeout: 5000 }
    );
    setWatchId(id);
  }, [activeOrder, watchId]);

  const acceptOrder = async (orderId: string) => {
    await supabase
      .from('orders')
      .update({ rider_id: RIDER_ID, status: 'accepted' })
      .eq('id', orderId);
  };

  const advanceStatus = async () => {
    if (!activeOrder) return;
    const next: Record<string, string> = {
      accepted: 'picked_up',
      picked_up: 'delivering',
      delivering: 'delivered',
    };
    const nextStatus = next[activeOrder.status];
    if (!nextStatus) return;

    await supabase.from('orders').update({ status: nextStatus }).eq('id', activeOrder.id);

    if (nextStatus === 'delivered') {
      setActiveOrder(null);
    }
  };

  return (
    <div className="p-8 max-w-xl mx-auto">
      <h1 className="text-xl font-bold mb-4">Rider Dashboard ({RIDER_ID})</h1>

      {activeOrder ? (
        <div className="border rounded-lg p-4">
          <p className="font-semibold">Active Order: {activeOrder.id.slice(0, 8)}</p>
          <p className="text-sm text-gray-600">Status: {activeOrder.status}</p>
          <p className="text-sm text-gray-500 mt-2">
            Sending live location while this order is active.
          </p>
          {activeOrder.status !== 'delivered' && (
            <button
              onClick={advanceStatus}
              className="mt-3 px-4 py-2 bg-red-600 text-white rounded"
            >
              {activeOrder.status === 'accepted' && 'Mark Picked Up'}
              {activeOrder.status === 'picked_up' && 'Start Delivering'}
              {activeOrder.status === 'delivering' && 'Mark Delivered'}
            </button>
          )}
        </div>
      ) : (
        <div>
          <p className="mb-2 text-gray-600">No active order. Pick one up:</p>
          {pendingOrders.length === 0 && <p className="text-sm text-gray-400">No pending orders.</p>}
          {pendingOrders.map((order) => (
            <div key={order.id} className="border rounded-lg p-3 mb-2 flex justify-between items-center">
              <span className="text-sm">Order {order.id.slice(0, 8)}</span>
              <button
                onClick={() => acceptOrder(order.id)}
                className="px-3 py-1 bg-black text-white rounded text-sm"
              >
                Accept
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}