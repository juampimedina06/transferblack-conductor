import { describe, expect, it, vi } from 'vitest';
import {
  buildExternalNavigationUrls,
  getNavigationAppLabel,
  getNavigationAppOptions,
  normalizeNavigationAppProvider,
} from '@/core/navigation/externalNavigation';

vi.mock('react-native', () => ({
  Alert: { alert: vi.fn() },
  Linking: { canOpenURL: vi.fn(), openURL: vi.fn() },
  Platform: { OS: 'android' },
}));

describe('externalNavigation', () => {
  describe('normalizeNavigationAppProvider', () => {
    it('returns valid provider values unchanged', () => {
      expect(normalizeNavigationAppProvider('in_app', 'android')).toBe('in_app');
      expect(normalizeNavigationAppProvider('google_maps', 'android')).toBe('google_maps');
      expect(normalizeNavigationAppProvider('waze', 'android')).toBe('waze');
      expect(normalizeNavigationAppProvider('apple_maps', 'ios')).toBe('apple_maps');
    });

    it('falls back to in_app for apple_maps on Android or unknown values', () => {
      expect(normalizeNavigationAppProvider('apple_maps', 'android')).toBe('in_app');
      expect(normalizeNavigationAppProvider('unknown_map', 'ios')).toBe('in_app');
      expect(normalizeNavigationAppProvider(null, 'android')).toBe('in_app');
    });
  });

  describe('getNavigationAppOptions', () => {
    it('excludes Apple Maps on Android and includes it on iOS', () => {
      const androidProviders = getNavigationAppOptions('android').map((o) => o.provider);
      expect(androidProviders).toEqual(['in_app', 'google_maps', 'waze']);

      const iosProviders = getNavigationAppOptions('ios').map((o) => o.provider);
      expect(iosProviders).toEqual(['in_app', 'google_maps', 'waze', 'apple_maps']);
    });
  });

  describe('buildExternalNavigationUrls', () => {
    const dest = {
      latitude: -31.4201,
      longitude: -64.1888,
      address: 'Patio Olmos, Córdoba',
    };

    it('builds Android native google.navigation URL with web fallback', () => {
      const result = buildExternalNavigationUrls({
        provider: 'google_maps',
        destination: dest,
        platformOS: 'android',
      });

      expect(result).toEqual({
        primaryUrl: 'google.navigation:q=-31.4201,-64.1888&mode=d',
        fallbackUrl:
          'https://www.google.com/maps/dir/?api=1&destination=-31.4201,-64.1888&travelmode=driving',
      });
    });

    it('builds iOS comgooglemaps URL with web fallback', () => {
      const result = buildExternalNavigationUrls({
        provider: 'google_maps',
        destination: dest,
        platformOS: 'ios',
      });

      expect(result).toEqual({
        primaryUrl: 'comgooglemaps://?daddr=-31.4201,-64.1888&directionsmode=driving',
        fallbackUrl:
          'https://www.google.com/maps/dir/?api=1&destination=-31.4201,-64.1888&travelmode=driving',
      });
    });

    it('preserves intermediate waypoints via Google Maps universal URL', () => {
      const result = buildExternalNavigationUrls({
        provider: 'google_maps',
        destination: dest,
        stops: [{ latitude: -31.41, longitude: -64.19 }],
        platformOS: 'android',
      });

      expect(result).toEqual({
        primaryUrl:
          'https://www.google.com/maps/dir/?api=1&destination=-31.4201,-64.1888&waypoints=-31.41,-64.19&travelmode=driving',
        fallbackUrl: null,
      });
    });

    it('builds Waze deep link and universal web fallback', () => {
      const result = buildExternalNavigationUrls({
        provider: 'waze',
        destination: dest,
        platformOS: 'android',
      });

      expect(result).toEqual({
        primaryUrl: 'waze://?ll=-31.4201,-64.1888&navigate=yes',
        fallbackUrl: 'https://waze.com/ul?ll=-31.4201,-64.1888&navigate=yes',
      });
    });

    it('builds Apple Maps deep link with Google Maps web fallback', () => {
      const result = buildExternalNavigationUrls({
        provider: 'apple_maps',
        destination: dest,
        platformOS: 'ios',
      });

      expect(result).toEqual({
        primaryUrl: 'maps://?daddr=-31.4201,-64.1888&dirflg=d',
        fallbackUrl:
          'https://www.google.com/maps/dir/?api=1&destination=-31.4201,-64.1888&travelmode=driving',
      });
    });

    it('falls back to address encoding when coordinates are missing', () => {
      const result = buildExternalNavigationUrls({
        provider: 'waze',
        destination: { address: 'Av. Colón 500, Córdoba' },
        platformOS: 'android',
      });

      expect(result).toEqual({
        primaryUrl: 'waze://?q=Av.%20Col%C3%B3n%20500%2C%20C%C3%B3rdoba&navigate=yes',
        fallbackUrl:
          'https://waze.com/ul?q=Av.%20Col%C3%B3n%20500%2C%20C%C3%B3rdoba&navigate=yes',
      });
    });

    it('returns null when destination has neither coordinates nor address', () => {
      expect(
        buildExternalNavigationUrls({
          provider: 'google_maps',
          destination: { address: '   ' },
          platformOS: 'android',
        })
      ).toBeNull();
    });
  });

  describe('getNavigationAppLabel', () => {
    it('returns human-readable names for every provider', () => {
      expect(getNavigationAppLabel('in_app')).toBe('Transfer Black');
      expect(getNavigationAppLabel('google_maps')).toBe('Google Maps');
      expect(getNavigationAppLabel('waze')).toBe('Waze');
      expect(getNavigationAppLabel('apple_maps')).toBe('Apple Maps');
    });
  });
});
