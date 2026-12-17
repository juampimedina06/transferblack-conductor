import { Alert, Linking, Platform } from 'react-native';

export type NavigationAppProvider =
  | 'in_app'
  | 'google_maps'
  | 'waze'
  | 'apple_maps';

export interface NavigationCoordinateTarget {
  latitude?: number | null;
  longitude?: number | null;
  address?: string | null;
}

export interface NavigationStopTarget {
  latitude?: number | null;
  longitude?: number | null;
  address?: string | null;
}

export interface ExternalNavigationOptionMeta {
  provider: NavigationAppProvider;
  label: string;
  shortLabel: string;
  description: string;
  probeUrl: string | null;
}

export interface ExternalNavigationUrls {
  primaryUrl: string;
  fallbackUrl: string | null;
}

const VALID_NAVIGATION_PROVIDERS = new Set<NavigationAppProvider>([
  'in_app',
  'google_maps',
  'waze',
  'apple_maps',
]);

export function normalizeNavigationAppProvider(
  value: unknown,
  platformOS: string = Platform.OS
): NavigationAppProvider {
  if (typeof value === 'string' && VALID_NAVIGATION_PROVIDERS.has(value as NavigationAppProvider)) {
    if (value === 'apple_maps' && platformOS !== 'ios') {
      return 'in_app';
    }
    return value as NavigationAppProvider;
  }
  return 'in_app';
}

export function getNavigationAppOptions(
  platformOS: string = Platform.OS
): ExternalNavigationOptionMeta[] {
  const options: ExternalNavigationOptionMeta[] = [
    {
      provider: 'in_app',
      label: 'Transfer Black (Integrado)',
      shortLabel: 'Transfer Black',
      description: 'Mapa y guía giro a giro dentro de la app',
      probeUrl: null,
    },
    {
      provider: 'google_maps',
      label: 'Google Maps',
      shortLabel: 'Google Maps',
      description: 'Abre navegación giro a giro en Google Maps',
      probeUrl: platformOS === 'ios' ? 'comgooglemaps://' : 'google.navigation:q=0,0',
    },
    {
      provider: 'waze',
      label: 'Waze',
      shortLabel: 'Waze',
      description: 'Abre navegación con alertas de tráfico en Waze',
      probeUrl: 'waze://',
    },
  ];

  if (platformOS === 'ios') {
    options.push({
      provider: 'apple_maps',
      label: 'Apple Maps',
      shortLabel: 'Apple Maps',
      description: 'Abre navegación nativa en Mapas de Apple',
      probeUrl: 'maps://',
    });
  }

  return options;
}

export function getNavigationAppLabel(provider: NavigationAppProvider): string {
  switch (provider) {
    case 'google_maps':
      return 'Google Maps';
    case 'waze':
      return 'Waze';
    case 'apple_maps':
      return 'Apple Maps';
    default:
      return 'Transfer Black';
  }
}

function hasValidCoordinates(
  target: NavigationCoordinateTarget | null | undefined
): target is { latitude: number; longitude: number; address?: string | null } {
  return (
    target != null &&
    typeof target.latitude === 'number' &&
    Number.isFinite(target.latitude) &&
    typeof target.longitude === 'number' &&
    Number.isFinite(target.longitude)
  );
}

const GOOGLE_MAPS_MAX_WAYPOINTS = 9;

function buildGoogleMapsWebUrl(
  destination: NavigationCoordinateTarget,
  stops: NavigationStopTarget[] = [],
  options?: {
    navigationWaypoints?: NavigationCoordinateTarget[];
    dirActionNavigate?: boolean;
  }
): string | null {
  const destinationParam = hasValidCoordinates(destination)
    ? `${destination.latitude},${destination.longitude}`
    : destination.address?.trim()
      ? encodeURIComponent(destination.address.trim())
      : null;

  if (!destinationParam) {
    return null;
  }

  const validStopPoints = stops
    .map((stop) => {
      if (hasValidCoordinates(stop)) {
        return `${stop.latitude},${stop.longitude}`;
      }
      if (stop.address?.trim()) {
        return encodeURIComponent(stop.address.trim());
      }
      return null;
    })
    .filter((entry): entry is string => Boolean(entry));

  const validNavWaypoints = (options?.navigationWaypoints ?? [])
    .filter(hasValidCoordinates)
    .map((point) => `${point.latitude},${point.longitude}`);

  const combinedWaypoints = [...validStopPoints, ...validNavWaypoints].slice(
    0,
    GOOGLE_MAPS_MAX_WAYPOINTS
  );

  const waypointsQuery =
    combinedWaypoints.length > 0 ? `&waypoints=${combinedWaypoints.join('|')}` : '';
  const dirActionQuery = options?.dirActionNavigate ? '&dir_action=navigate' : '';

  return `https://www.google.com/maps/dir/?api=1&destination=${destinationParam}${waypointsQuery}&travelmode=driving${dirActionQuery}`;
}

export function buildExternalNavigationUrls(params: {
  provider: Exclude<NavigationAppProvider, 'in_app'>;
  destination: NavigationCoordinateTarget | null | undefined;
  stops?: NavigationStopTarget[];
  navigationWaypoints?: NavigationCoordinateTarget[];
  platformOS?: string;
}): ExternalNavigationUrls | null {
  const {
    provider,
    destination,
    stops = [],
    navigationWaypoints = [],
    platformOS = Platform.OS,
  } = params;

  if (!destination) {
    return null;
  }

  const hasCoords = hasValidCoordinates(destination);
  const trimmedAddress = destination.address?.trim() || '';

  if (!hasCoords && !trimmedAddress) {
    return null;
  }

  const validNavWaypointsCount = navigationWaypoints.filter(hasValidCoordinates).length;
  const googleWebFallback = buildGoogleMapsWebUrl(destination, stops, {
    navigationWaypoints: validNavWaypointsCount > 0 ? navigationWaypoints : undefined,
    dirActionNavigate: validNavWaypointsCount > 0,
  });

  if (provider === 'waze') {
    const primaryUrl = hasCoords
      ? `waze://?ll=${destination.latitude},${destination.longitude}&navigate=yes`
      : `waze://?q=${encodeURIComponent(trimmedAddress)}&navigate=yes`;

    const wazeWebFallback = hasCoords
      ? `https://waze.com/ul?ll=${destination.latitude},${destination.longitude}&navigate=yes`
      : `https://waze.com/ul?q=${encodeURIComponent(trimmedAddress)}&navigate=yes`;

    return {
      primaryUrl,
      fallbackUrl: wazeWebFallback,
    };
  }

  if (provider === 'apple_maps') {
    const daddr = hasCoords
      ? `${destination.latitude},${destination.longitude}`
      : encodeURIComponent(trimmedAddress);

    return {
      primaryUrl: `maps://?daddr=${daddr}&dirflg=d`,
      fallbackUrl: googleWebFallback,
    };
  }

  // Google Maps
  const validStopsCount = stops.filter(
    (s) => hasValidCoordinates(s) || Boolean(s.address?.trim())
  ).length;

  // En tarifa Estándar (navigationWaypoints) o con paradas intermedias, el Universal Link
  // de Google Maps conserva los puntos de paso y lanza navegación guiada (`dir_action=navigate`).
  if ((validNavWaypointsCount > 0 || validStopsCount > 0) && googleWebFallback) {
    return {
      primaryUrl: googleWebFallback,
      fallbackUrl: null,
    };
  }

  if (platformOS === 'android') {
    const query = hasCoords
      ? `${destination.latitude},${destination.longitude}`
      : encodeURIComponent(trimmedAddress);
    return {
      primaryUrl: `google.navigation:q=${query}&mode=d`,
      fallbackUrl: googleWebFallback,
    };
  }

  if (platformOS === 'ios') {
    const daddr = hasCoords
      ? `${destination.latitude},${destination.longitude}`
      : encodeURIComponent(trimmedAddress);
    return {
      primaryUrl: `comgooglemaps://?daddr=${daddr}&directionsmode=driving`,
      fallbackUrl: googleWebFallback,
    };
  }

  return googleWebFallback
    ? { primaryUrl: googleWebFallback, fallbackUrl: null }
    : null;
}

export async function checkNavigationAppInstalled(
  provider: NavigationAppProvider,
  platformOS: string = Platform.OS
): Promise<boolean> {
  if (provider === 'in_app') {
    return true;
  }
  const meta = getNavigationAppOptions(platformOS).find((o) => o.provider === provider);
  if (!meta?.probeUrl) {
    return false;
  }
  try {
    return await Linking.canOpenURL(meta.probeUrl);
  } catch {
    return false;
  }
}

export async function openExternalNavigation(params: {
  provider: NavigationAppProvider;
  destination: NavigationCoordinateTarget | null | undefined;
  stops?: NavigationStopTarget[];
  navigationWaypoints?: NavigationCoordinateTarget[];
}): Promise<boolean> {
  const effectiveProvider: Exclude<NavigationAppProvider, 'in_app'> =
    params.provider === 'in_app' ? 'google_maps' : params.provider;

  const urls = buildExternalNavigationUrls({
    provider: effectiveProvider,
    destination: params.destination,
    stops: params.stops,
    navigationWaypoints: params.navigationWaypoints,
  });

  if (!urls) {
    return false;
  }

  try {
    await Linking.openURL(urls.primaryUrl);
    return true;
  } catch {
    if (urls.fallbackUrl) {
      try {
        await Linking.openURL(urls.fallbackUrl);
        return true;
      } catch {
        // Fallback también falló
      }
    }

    const appName = getNavigationAppLabel(effectiveProvider);
    Alert.alert(
      `No se pudo abrir ${appName}`,
      `Verificá que ${appName} esté instalada o elegí otra app de navegación en Ajustes.`
    );
    return false;
  }
}

export function promptExternalNavigatorPicker(params: {
  destination: NavigationCoordinateTarget | null | undefined;
  stops?: NavigationStopTarget[];
  navigationWaypoints?: NavigationCoordinateTarget[];
}): void {
  const buttons: {
    text: string;
    style?: 'default' | 'cancel' | 'destructive';
    onPress?: () => void;
  }[] = [
    {
      text: 'Google Maps',
      onPress: () => {
        void openExternalNavigation({
          provider: 'google_maps',
          destination: params.destination,
          stops: params.stops,
          navigationWaypoints: params.navigationWaypoints,
        });
      },
    },
    {
      text: 'Waze',
      onPress: () => {
        void openExternalNavigation({
          provider: 'waze',
          destination: params.destination,
          stops: params.stops,
        });
      },
    },
  ];

  if (Platform.OS === 'ios') {
    buttons.push({
      text: 'Apple Maps',
      onPress: () => {
        void openExternalNavigation({
          provider: 'apple_maps',
          destination: params.destination,
          stops: params.stops,
        });
      },
    });
  }

  buttons.push({ text: 'Cancelar', style: 'cancel' });

  Alert.alert(
    'Abrir navegación externa',
    'Elegí con qué aplicación querés navegar este tramo:',
    buttons
  );
}
