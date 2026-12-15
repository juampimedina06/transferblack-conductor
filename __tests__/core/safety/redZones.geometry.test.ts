import { describe, expect, it } from 'vitest';
import {
  haversineDistanceMeters,
  isPointInOfficialRedZone,
  isPointInPolygon,
  resolveTripRedZoneAlert,
} from '@/core/safety/redZones/redZones.geometry';
import type {
  ActiveSafetyRedZonesFeed,
  RedZoneSnapshotItem,
} from '@/core/safety/redZones/redZones.interface';

const SAMPLE_POLYGON_ZONE: RedZoneSnapshotItem = {
  id: 'zone-poly-1',
  name: 'Zona Sur Nocturna',
  description: 'Precaución nocturna',
  shapeType: 'polygon',
  polygonCoords: [
    { lat: -31.43, lng: -64.20 },
    { lat: -31.43, lng: -64.18 },
    { lat: -31.45, lng: -64.18 },
    { lat: -31.45, lng: -64.20 },
  ],
  centerLat: null,
  centerLng: null,
  radiusMeters: null,
  bboxMinLat: -31.45,
  bboxMaxLat: -31.43,
  bboxMinLng: -64.20,
  bboxMaxLng: -64.18,
  severity: 'high_risk',
  policy: 'warn_only',
  surchargeType: null,
  surchargeValue: null,
  isActive: true,
  source: 'admin',
  activeTimeWindow: null,
  expiresAt: null,
};

const SAMPLE_CIRCLE_ZONE: RedZoneSnapshotItem = {
  id: 'zone-circle-1',
  name: 'Cruce Conflictivo',
  description: null,
  shapeType: 'circle',
  polygonCoords: null,
  centerLat: -31.40,
  centerLng: -64.18,
  radiusMeters: 400,
  bboxMinLat: -31.41,
  bboxMaxLat: -31.39,
  bboxMinLng: -64.19,
  bboxMaxLng: -64.17,
  severity: 'warning',
  policy: 'surcharge',
  surchargeType: 'fixed',
  surchargeValue: 1500,
  isActive: true,
  source: 'admin',
  activeTimeWindow: null,
  expiresAt: null,
};

const SAMPLE_FEED: ActiveSafetyRedZonesFeed = {
  version: '1',
  updatedAt: '2026-12-15T00:00:00.000Z',
  officialZones: [SAMPLE_POLYGON_ZONE, SAMPLE_CIRCLE_ZONE],
  communityClusters: [
    {
      clusterId: 'cluster-1',
      centerLat: -31.41,
      centerLng: -64.15,
      radiusMeters: 300,
      dominantCategory: 'robbery_assault',
      reportCount: 3,
      expiresAt: '2026-12-30T00:00:00.000Z',
      lastReportedAt: '2026-12-14T23:00:00.000Z',
      latestComment: 'Intento de robo en semáforo',
    },
  ],
};

describe('redZones.geometry', () => {
  it('computes haversine distance accurately', () => {
    const dist = haversineDistanceMeters(-31.4, -64.18, -31.4, -64.18);
    expect(dist).toBe(0);
    const dist2 = haversineDistanceMeters(-31.4, -64.18, -31.402, -64.18);
    expect(dist2).toBeGreaterThan(200);
    expect(dist2).toBeLessThan(240);
  });

  it('detects point inside and outside polygon', () => {
    expect(
      isPointInPolygon(
        { lat: -31.44, lng: -64.19 },
        SAMPLE_POLYGON_ZONE.polygonCoords!
      )
    ).toBe(true);
    expect(
      isPointInPolygon(
        { lat: -31.41, lng: -64.19 },
        SAMPLE_POLYGON_ZONE.polygonCoords!
      )
    ).toBe(false);
  });

  it('evaluates official polygon and circle zones with bbox guard', () => {
    expect(
      isPointInOfficialRedZone({ lat: -31.44, lng: -64.19 }, SAMPLE_POLYGON_ZONE)
    ).toBe(true);
    expect(
      isPointInOfficialRedZone({ lat: -31.401, lng: -64.18 }, SAMPLE_CIRCLE_ZONE)
    ).toBe(true);
    expect(
      isPointInOfficialRedZone({ lat: -31.42, lng: -64.18 }, SAMPLE_CIRCLE_ZONE)
    ).toBe(false);
  });

  it('detects both official and community cluster matches for trip endpoints', () => {
    const alert = resolveTripRedZoneAlert({
      origin: { latitude: -31.44, longitude: -64.19 },
      destination: { latitude: -31.41, longitude: -64.15 },
      feed: SAMPLE_FEED,
    });

    expect(alert).not.toBeNull();
    expect(alert?.originInRedZone).toBe(true);
    expect(alert?.destinationInRedZone).toBe(true);
    expect(alert?.matchedZones).toHaveLength(2);
    expect(alert?.matchedZones[0]?.name).toBe('Zona Sur Nocturna');
    expect(alert?.matchedZones[1]?.source).toBe('community_cluster');
    expect(alert?.matchedZones[1]?.reportCount).toBe(3);
  });

  it('returns null when neither endpoint matches any active zone', () => {
    const alert = resolveTripRedZoneAlert({
      origin: { latitude: -31.35, longitude: -64.25 },
      destination: { latitude: -31.36, longitude: -64.26 },
      feed: SAMPLE_FEED,
    });
    expect(alert).toBeNull();
  });
});
