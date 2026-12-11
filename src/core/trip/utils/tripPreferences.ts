import type { Ionicons } from '@expo/vector-icons';
import type { Trip } from '../interface/trip.interface';

export type KnownTripPreferenceCode =
  | 'female_driver'
  | 'air_conditioning'
  | 'pet'
  | 'chatty'
  | 'quiet';

export interface TripPreferenceDisplay {
  code: KnownTripPreferenceCode;
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  shortLabel: string;
  emphasis: 'highlight' | 'accent' | 'neutral';
}

export const TRIP_PREFERENCE_MAP: Record<KnownTripPreferenceCode, TripPreferenceDisplay> = {
  pet: {
    code: 'pet',
    icon: 'paw',
    label: 'Viaja con mascota',
    shortLabel: 'Mascota',
    emphasis: 'highlight',
  },
  female_driver: {
    code: 'female_driver',
    icon: 'female',
    label: 'Pidió chofer mujer',
    shortLabel: 'Chofer mujer',
    emphasis: 'accent',
  },
  air_conditioning: {
    code: 'air_conditioning',
    icon: 'snow',
    label: 'Aire acondicionado',
    shortLabel: 'Aire',
    emphasis: 'neutral',
  },
  chatty: {
    code: 'chatty',
    icon: 'chatbubbles',
    label: 'Charla',
    shortLabel: 'Charla',
    emphasis: 'neutral',
  },
  quiet: {
    code: 'quiet',
    icon: 'volume-mute',
    label: 'Silencio',
    shortLabel: 'Silencio',
    emphasis: 'neutral',
  },
};

const EMPHASIS_PRIORITY: Record<TripPreferenceDisplay['emphasis'], number> = {
  highlight: 0,
  accent: 1,
  neutral: 2,
};

/**
 * Resolves known passenger trip preference codes into display metadata (Ionicons + Spanish label).
 * Deduplicates entries and silently ignores unknown or malformed codes.
 */
export function resolveKnownTripPreferences(
  codes?: readonly unknown[] | null
): TripPreferenceDisplay[] {
  if (!Array.isArray(codes) || codes.length === 0) {
    return [];
  }

  const seen = new Set<KnownTripPreferenceCode>();
  const resolved: TripPreferenceDisplay[] = [];

  for (const raw of codes) {
    if (typeof raw !== 'string') continue;
    const normalized = raw.trim() as KnownTripPreferenceCode;
    const entry = TRIP_PREFERENCE_MAP[normalized];
    if (!entry || seen.has(entry.code)) continue;
    seen.add(entry.code);
    resolved.push(entry);
  }

  return resolved.sort((a, b) => EMPHASIS_PRIORITY[a.emphasis] - EMPHASIS_PRIORITY[b.emphasis]);
}

/**
 * Extracts raw preference codes from either `trip.passenger.preferences` (offer/accepted flow)
 * or root `trip.preferences` (returned by `GET /rides/:tripId`).
 */
export function extractTripPreferences(
  trip?: Pick<Trip, 'preferences' | 'passenger'> | null
): string[] {
  if (!trip) return [];
  const fromPassenger = trip.passenger?.preferences;
  if (Array.isArray(fromPassenger) && fromPassenger.length > 0) {
    return fromPassenger;
  }
  const fromRoot = trip.preferences;
  if (Array.isArray(fromRoot) && fromRoot.length > 0) {
    return fromRoot;
  }
  return [];
}
