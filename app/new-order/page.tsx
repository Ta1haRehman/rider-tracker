'use client';

import { useState } from 'react';
import dynamic from 'next/dynamic';
import { supabase } from '@/lib/supabase';
import { useRouter } from 'next/navigation';

const LocationPicker = dynamic(() => import('@/components/LocationPicker'), { ssr: false });

interface Point {
  lat: number;
  lng: number;
}

export default function NewOrderPage() {
  const [pickup, setPickup] = useState<Point | null>(null);
  const [destination, setDestination] = useState<Point | null>(null);
  const [step, setStep] = useState<'pickup' | 'destination' | 'done'>('pickup');
  const router = useRouter();

  const handlePick = (point: Point) => {
    if (step === 'pickup') {
      setPickup(point);
      setStep('destination');
    } else if (step === 'destination') {
      setDestination(point);
      setStep('done');
    }
  };

  const handleReset = () => {
    setPickup(null);
    setDestination(null);
    setStep('pickup');
  };

  const handleSubmit = async () => {
    if (!pickup || !destination) return;

    const { data, error } = await supabase
      .from('orders')
      .insert({
        pickup_lat: pickup.lat,
        pickup_lng: pickup.lng,
        dest_lat: destination.lat,
        dest_lng: destination.lng,
        status: 'pending',
      })
      .select()
      .single();

    if (error) {
      alert('Error creating order: ' + error.message);
      return;
    }

    router.push(`/track/${data.id}`);
  };

  return (
    <div className="h-screen w-screen relative">
      <LocationPicker pickup={pickup} destination={destination} onPickSomething={handlePick} />

      <div className="absolute top-4 left-4 z-[1000] bg-white shadow-lg rounded-lg px-4 py-3 w-72">
        <p className="font-bold mb-2">
          {step === 'pickup' && 'Click on map to set PICKUP point'}
          {step === 'destination' && 'Click on map to set DESTINATION point'}
          {step === 'done' && 'Pickup & destination set'}
        </p>

        {pickup && (
          <p className="text-sm text-gray-600">
            Pickup: {pickup.lat.toFixed(4)}, {pickup.lng.toFixed(4)}
          </p>
        )}
        {destination && (
          <p className="text-sm text-gray-600">
            Dest: {destination.lat.toFixed(4)}, {destination.lng.toFixed(4)}
          </p>
        )}

        <div className="flex gap-2 mt-3">
          <button
            onClick={handleReset}
            className="px-3 py-1 bg-gray-200 rounded text-sm"
          >
            Reset
          </button>
          {step === 'done' && (
            <button
              onClick={handleSubmit}
              className="px-3 py-1 bg-red-600 text-white rounded text-sm"
            >
              Create Order
            </button>
          )}
        </div>
      </div>
    </div>
  );
}