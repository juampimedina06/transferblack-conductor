import {
  DANGER_CATEGORY_META,
  type ActiveSafetyRedZonesFeed,
  type RedZoneLatLngPoint,
  type RedZoneSnapshotItem,
  type TripRedZoneAlertSnapshot,
  type TripRedZoneMatchedZoneItem,
} from './redZones.interface';

const EARTH_RADIUS_METERS = 6_371_000;

export function haversineDistanceMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const radLat1 = toRad(lat1);
  const radLat2 = toRad(lat2);
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const a =
    sinLat * sinLat + Math.cos(radLat1) * Math.cos(radLat2) * sinLng * sinLng;
  return 2 * EARTH_RADIUS_METERS * Math.asin(Math.min(1, Math.sqrt(a)));
}

export function isPointInPolygon(
  point: RedZoneLatLngPoint,
  polygon: readonly RedZoneLatLngPoint[]
): boolean {
  if (polygon.length < 3) return false;

  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const xi = polygon[i].lng;
    const yi = polygon[i].lat;
    const xj = polygon[j].lng;
    const yj = polygon[j].lat;

    const intersects =
      yi > point.lat !== yj > point.lat &&
      point.lng < ((xj - xi) * (point.lat - yi)) / (yj - yi) + xi;

    if (intersects) {
      inside = !inside;
    }
  }
  return inside;
}

export function isPointInOfficialRedZone(
  point: RedZoneLatLngPoint,
  zone: RedZoneSnapshotItem
): boolean {
  if (
    point.lat < zone.bboxMinLat ||
    point.lat > zone.bboxMaxLat ||
    point.lng < zone.bboxMinLng ||
    point.lng > zone.bboxMaxLng
  ) {
    return false;
  }

  if (zone.shapeType === 'circle') {
    if (
      zone.centerLat == null ||
      zone.centerLng == null ||
      zone.radiusMeters == null
    ) {
      return false;
    }
    return (
      haversineDistanceMeters(
        point.lat,
        point.lng,
        zone.centerLat,
        zone.centerLng
      ) <= zone.radiusMeters
    );
  }

  if (zone.shapeType === 'polygon' && zone.polygonCoords) {
    return isPointInPolygon(point, zone.polygonCoords);
  }

  return false;
}

/**
 * Evalúa origen y destino contra el feed local de Zonas Rojas y clusters comunitarios,
 * combinando con el snapshot `redZoneAlert` que envía el backend (si existe) para no
 * perder alertas comunitarias ni metadatos de severidad/recargo.
 */
export function resolveTripRedZoneAlert(params: {
  backendAlert?: TripRedZoneAlertSnapshot | null;
  origin?: { latitude?: number | null; longitude?: number | null } | null;
  destination?: { latitude?: number | null; longitude?: number | null } | null;
  feed?: ActiveSafetyRedZonesFeed | null;
}): TripRedZoneAlertSnapshot | null {
  const { backendAlert, origin, destination, feed } = params;

  const matchedMap = new Map<string, TripRedZoneMatchedZoneItem>();

  if (backendAlert?.matchedZones?.length) {
    for (const item of backendAlert.matchedZones) {
      matchedMap.set(item.id, {
        ...item,
        matches: [...item.matches],
      });
    }
  }

  const originPt: RedZoneLatLngPoint | null =
    origin?.latitude != null && origin?.longitude != null
      ? { lat: origin.latitude, lng: origin.longitude }
      : null;

  const destPt: RedZoneLatLngPoint | null =
    destination?.latitude != null && destination?.longitude != null
      ? { lat: destination.latitude, lng: destination.longitude }
      : null;

  if (feed && (originPt || destPt)) {
    for (const zone of feed.officialZones) {
      if (!zone.isActive) continue;
      const inOrigin = originPt ? isPointInOfficialRedZone(originPt, zone) : false;
      const inDest = destPt ? isPointInOfficialRedZone(destPt, zone) : false;
      if (!inOrigin && !inDest) continue;

      const existing = matchedMap.get(zone.id);
      if (existing) {
        if (inOrigin && !existing.matches.includes('origin')) {
          existing.matches.push('origin');
        }
        if (inDest && !existing.matches.includes('destination')) {
          existing.matches.push('destination');
        }
      } else {
        const matches: ('origin' | 'destination')[] = [];
        if (inOrigin) matches.push('origin');
        if (inDest) matches.push('destination');
        matchedMap.set(zone.id, {
          id: zone.id,
          name: zone.name,
          severity: zone.severity,
          policy: zone.policy,
          source: zone.source,
          matches,
        });
      }
    }

    for (const cluster of feed.communityClusters) {
      const inOrigin = originPt
        ? haversineDistanceMeters(
            originPt.lat,
            originPt.lng,
            cluster.centerLat,
            cluster.centerLng
          ) <= cluster.radiusMeters
        : false;
      const inDest = destPt
        ? haversineDistanceMeters(
            destPt.lat,
            destPt.lng,
            cluster.centerLat,
            cluster.centerLng
          ) <= cluster.radiusMeters
        : false;

      if (!inOrigin && !inDest) continue;

      const matches: ('origin' | 'destination')[] = [];
      if (inOrigin) matches.push('origin');
      if (inDest) matches.push('destination');

      const clusterKey = `community:${cluster.clusterId}`;
      matchedMap.set(clusterKey, {
        id: clusterKey,
        name: DANGER_CATEGORY_META[cluster.dominantCategory].shortLabel,
        severity: cluster.dominantCategory === 'robbery_assault' ? 'high_risk' : 'warning',
        policy: 'warn_only',
        source: 'community_cluster',
        matches,
        reportCount: cluster.reportCount,
      });
    }
  }

  const matchedZones = Array.from(matchedMap.values());
  const originInRedZone =
    Boolean(backendAlert?.originInRedZone) ||
    matchedZones.some((z) => z.matches.includes('origin'));
  const destinationInRedZone =
    Boolean(backendAlert?.destinationInRedZone) ||
    matchedZones.some((z) => z.matches.includes('destination'));

  if (!originInRedZone && !destinationInRedZone && matchedZones.length === 0) {
    return null;
  }

  return {
    originInRedZone,
    destinationInRedZone,
    matchedZones,
    requiresConfirmation: Boolean(backendAlert?.requiresConfirmation),
    dispatchBlocked: Boolean(backendAlert?.dispatchBlocked),
    blockReason: backendAlert?.blockReason,
    surchargeAmount: backendAlert?.surchargeAmount,
    surchargeType: backendAlert?.surchargeType,
    surchargeValue: backendAlert?.surchargeValue,
  };
}
