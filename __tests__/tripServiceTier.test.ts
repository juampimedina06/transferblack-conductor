import { describe, expect, it, vi } from 'vitest';

vi.mock('react-native', () => ({
  Alert: { alert: vi.fn() },
  Linking: { openURL: vi.fn(), canOpenURL: vi.fn() },
  Platform: { OS: 'android' },
}));

import { buildExternalNavigationUrls } from '../src/core/navigation/externalNavigation';
import {
  formatEstimatedDistanceMeters,
  resolveTripServiceTier,
} from '../src/core/trip/utils/tripServiceTier';

describe('tripServiceTier & external GPS waypoints', () => {
  it('resolves Estándar / Essential with shortest route badge and waypoints enabled', () => {
    const resolved = resolveTripServiceTier({
      serviceType: { code: 'essential', name: 'Essential' },
      estimatedDistanceMeters: 5230,
      navigationWaypoints: [
        { latitude: -31.41, longitude: -64.18 },
        { latitude: -31.42, longitude: -64.19 },
      ],
    });

    expect(resolved).toEqual({
      isStandardShortest: true,
      badgeLabel: 'Esencial · ruta más corta',
      shortLabel: 'Esencial',
      distanceLabel: '5,2 km',
      shouldUseNavigationWaypoints: true,
    });
  });

  it('resolves Prioridad as Transfer flash without navigation waypoints', () => {
    const resolved = resolveTripServiceTier({
      serviceType: { code: 'prioridad', name: 'Prioridad' },
      estimatedDistanceMeters: 6480,
      navigationWaypoints: [],
    });

    expect(resolved).toEqual({
      isStandardShortest: false,
      badgeLabel: 'Transfer flash',
      shortLabel: 'Transfer flash',
      distanceLabel: '6,5 km',
      shouldUseNavigationWaypoints: false,
    });
  });

  it('formats sub-kilometer distances in meters and returns null for invalid values', () => {
    expect(formatEstimatedDistanceMeters(850)).toBe('850 m');
    expect(formatEstimatedDistanceMeters(0)).toBeNull();
    expect(formatEstimatedDistanceMeters(null)).toBeNull();
  });

  it('builds Google Maps Universal Link with waypoints and dir_action=navigate for Standard', () => {
    const urls = buildExternalNavigationUrls({
      provider: 'google_maps',
      destination: { latitude: -31.43, longitude: -64.2 },
      navigationWaypoints: [
        { latitude: -31.41, longitude: -64.18 },
        { latitude: -31.42, longitude: -64.19 },
      ],
      platformOS: 'android',
    });

    expect(urls?.primaryUrl).toBe(
      'https://www.google.com/maps/dir/?api=1&destination=-31.43,-64.2&waypoints=-31.41,-64.18|-31.42,-64.19&travelmode=driving&dir_action=navigate'
    );
  });

  it('preserves existing Google Maps behavior for Priority (no navigationWaypoints)', () => {
    const androidUrls = buildExternalNavigationUrls({
      provider: 'google_maps',
      destination: { latitude: -31.43, longitude: -64.2 },
      navigationWaypoints: [],
      platformOS: 'android',
    });
    const iosUrls = buildExternalNavigationUrls({
      provider: 'google_maps',
      destination: { latitude: -31.43, longitude: -64.2 },
      navigationWaypoints: [],
      platformOS: 'ios',
    });

    expect(androidUrls?.primaryUrl).toBe('google.navigation:q=-31.43,-64.2&mode=d');
    expect(iosUrls?.primaryUrl).toBe(
      'comgooglemaps://?daddr=-31.43,-64.2&directionsmode=driving'
    );
  });
});
