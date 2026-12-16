import { describe, expect, it } from 'vitest';
import {
  formatNavigationDistance,
  formatNavigationDuration,
  formatSpeedKmh,
  resolveManeuverVisual,
} from '@/presentation/maps/utils/navigationFormatting';

describe('navigationFormatting', () => {
  it('formats distances in meters and kilometers cleanly', () => {
    expect(formatNavigationDistance(null)).toBe('--');
    expect(formatNavigationDistance(245)).toBe('250 m');
    expect(formatNavigationDistance(1250)).toBe('1,3 km');
    expect(formatNavigationDistance(14800)).toBe('15 km');
  });

  it('formats durations in minutes and hours cleanly', () => {
    expect(formatNavigationDuration(undefined)).toBe('--');
    expect(formatNavigationDuration(25)).toBe('1 min');
    expect(formatNavigationDuration(840)).toBe('14 min');
    expect(formatNavigationDuration(4320)).toBe('1 h 12 min');
    expect(formatNavigationDuration(3600)).toBe('1 h');
  });

  it('converts m/s to km/h and zeroes GPS noise', () => {
    expect(formatSpeedKmh(null)).toBe(0);
    expect(formatSpeedKmh(0.2)).toBe(0);
    expect(formatSpeedKmh(10)).toBe(36);
    expect(formatSpeedKmh(16.67)).toBe(60);
  });

  it('maps Google Navigation Maneuver enum numbers to icons and Spanish labels', () => {
    expect(resolveManeuverVisual(7).label).toBe('Girá a la derecha');
    expect(resolveManeuverVisual(6).label).toBe('Girá a la izquierda');
    expect(resolveManeuverVisual(2).icon).toBe('flag');
    expect(resolveManeuverVisual(49).icon).toBe('sync');
    expect(resolveManeuverVisual(undefined).icon).toBe('navigate');
  });
});
