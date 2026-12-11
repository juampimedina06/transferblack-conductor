import { describe, expect, it } from 'vitest';
import {
  TRIP_PREFERENCE_MAP,
  extractTripPreferences,
  resolveKnownTripPreferences,
} from '../../src/core/trip/utils/tripPreferences';

describe('tripPreferences utils', () => {
  it('maps all 5 backend preference codes with expected Ionicons and labels', () => {
    expect(TRIP_PREFERENCE_MAP.female_driver).toMatchObject({
      icon: 'female',
      label: 'Pidió chofer mujer',
    });
    expect(TRIP_PREFERENCE_MAP.air_conditioning).toMatchObject({
      icon: 'snow',
    });
    expect(TRIP_PREFERENCE_MAP.pet).toMatchObject({
      icon: 'paw',
      label: 'Viaja con mascota',
      emphasis: 'highlight',
    });
    expect(TRIP_PREFERENCE_MAP.chatty).toMatchObject({
      icon: 'chatbubbles',
    });
    expect(TRIP_PREFERENCE_MAP.quiet).toMatchObject({
      icon: 'volume-mute',
    });
  });

  it('ignores unknown codes, deduplicates, and prioritizes pet and female_driver', () => {
    const result = resolveKnownTripPreferences([
      'quiet',
      'unknown_future_code',
      'pet',
      'female_driver',
      'pet',
      null,
      42,
      'air_conditioning',
    ]);

    expect(result.map((item) => item.code)).toEqual([
      'pet',
      'female_driver',
      'quiet',
      'air_conditioning',
    ]);
  });

  it('returns empty array for null, undefined or only unknown codes', () => {
    expect(resolveKnownTripPreferences(null)).toEqual([]);
    expect(resolveKnownTripPreferences(undefined)).toEqual([]);
    expect(resolveKnownTripPreferences(['totally_unknown', ''])).toEqual([]);
  });

  it('extractTripPreferences reads passenger.preferences first and falls back to root trip.preferences', () => {
    expect(
      extractTripPreferences({
        passenger: { rating: 5, category: 'Black', preferences: ['pet', 'quiet'] },
        preferences: ['chatty'],
      })
    ).toEqual(['pet', 'quiet']);

    expect(
      extractTripPreferences({
        passenger: { rating: 5, category: 'Black', preferences: [] },
        preferences: ['female_driver', 'air_conditioning'],
      })
    ).toEqual(['female_driver', 'air_conditioning']);

    expect(extractTripPreferences(null)).toEqual([]);
  });
});
