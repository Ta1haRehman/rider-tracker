export interface RouteResult {
  coords: [number, number][]; // [lat, lng] for Leaflet
  distanceMeters: number;
  durationSeconds: number;
}

export async function getRoute(
  startLat: number,
  startLng: number,
  endLat: number,
  endLng: number
): Promise<RouteResult | null> {
  const url = `https://router.project-osrm.org/route/v1/driving/${startLng},${startLat};${endLng},${endLat}?overview=full&geometries=geojson`;

  try {
    const res = await fetch(url);
    const data = await res.json();

    if (data.code !== 'Ok' || !data.routes?.length) return null;

    const route = data.routes[0];
    const coords: [number, number][] = route.geometry.coordinates.map(
      ([lng, lat]: [number, number]) => [lat, lng]
    );

    return {
      coords,
      distanceMeters: route.distance,
      durationSeconds: route.duration,
    };
  } catch (err) {
    console.error('OSRM fetch failed:', err);
    return null;
  }
}
export interface RouteResult {
  coords: [number, number][];
  distanceMeters: number;
  durationSeconds: number;
}

interface RoutesResponse {
  main: RouteResult | null;
  alternates: RouteResult[];
}

export async function getRoutes(
  startLat: number,
  startLng: number,
  endLat: number,
  endLng: number
): Promise<RoutesResponse> {
  const url = `https://router.project-osrm.org/route/v1/driving/${startLng},${startLat};${endLng},${endLat}?overview=full&geometries=geojson&alternatives=true`;

  try {
    const res = await fetch(url);
    const data = await res.json();

    if (data.code !== 'Ok' || !data.routes?.length) {
      return { main: null, alternates: [] };
    }

    const toRouteResult = (route: any): RouteResult => ({
      coords: route.geometry.coordinates.map(
        ([lng, lat]: [number, number]) => [lat, lng]
      ),
      distanceMeters: route.distance,
      durationSeconds: route.duration,
    });

    const [main, ...rest] = data.routes;

    return {
      main: toRouteResult(main),
      alternates: rest.map(toRouteResult),
    };
  } catch (err) {
    console.error('OSRM fetch failed:', err);
    return { main: null, alternates: [] };
  }
}