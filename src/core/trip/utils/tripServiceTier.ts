import type {
  NavigationWaypoint,
  TripServiceTypeInfo,
} from '../interface/trip.interface';

export interface ResolvedTripServiceTier {
  isStandardShortest: boolean;
  badgeLabel: string;
  shortLabel: string;
  distanceLabel: string | null;
  shouldUseNavigationWaypoints: boolean;
}

const SHORTEST_ROUTE_CODES = new Set([
  'estandar',
  'estándar',
  'standard',
  'essential',
  'esencial',
  'shortest',
]);

const PRIORITY_ROUTE_CODES = new Set([
  'prioridad',
  'priority',
  'flash',
  'transfer_flash',
  'transfer-flash',
  'fastest',
]);

export function formatEstimatedDistanceMeters(
  meters: number | null | undefined
): string | null {
  if (typeof meters !== 'number' || !Number.isFinite(meters) || meters <= 0) {
    return null;
  }
  if (meters < 1000) {
    return `${Math.round(meters)} m`;
  }
  const km = meters / 1000;
  return `${km.toFixed(1).replace('.', ',')} km`;
}

export function resolveTripServiceTier(input: {
  serviceType?: TripServiceTypeInfo | null;
  navigationWaypoints?: NavigationWaypoint[] | null;
  estimatedDistanceMeters?: number | null;
}): ResolvedTripServiceTier | null {
  const rawCode = input.serviceType?.code?.trim().toLowerCase() ?? '';
  const rawName = input.serviceType?.name?.trim().toLowerCase() ?? '';
  const hasWaypoints =
    Array.isArray(input.navigationWaypoints) && input.navigationWaypoints.length > 0;

  const isStandardShortest =
    hasWaypoints ||
    SHORTEST_ROUTE_CODES.has(rawCode) ||
    SHORTEST_ROUTE_CODES.has(rawName);

  const isPriority =
    !isStandardShortest &&
    (PRIORITY_ROUTE_CODES.has(rawCode) ||
      PRIORITY_ROUTE_CODES.has(rawName) ||
      Boolean(input.serviceType?.code || input.serviceType?.name));

  if (!isStandardShortest && !isPriority) {
    return null;
  }

  const distanceLabel = formatEstimatedDistanceMeters(input.estimatedDistanceMeters);

  if (isStandardShortest) {
    return {
      isStandardShortest: true,
      badgeLabel: 'Esencial · ruta más corta',
      shortLabel: 'Esencial',
      distanceLabel,
      shouldUseNavigationWaypoints: hasWaypoints,
    };
  }

  return {
    isStandardShortest: false,
    badgeLabel: 'Transfer flash',
    shortLabel: 'Transfer flash',
    distanceLabel,
    shouldUseNavigationWaypoints: false,
  };
}
