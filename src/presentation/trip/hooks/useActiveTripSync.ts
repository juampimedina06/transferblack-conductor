import { useEffect, useCallback } from 'react';
import { getActiveTrip, getTripById } from '../../../core/trip/actions/trip.actions';
import { useDriverTripStore } from '../store/useDriverTripStore';

/**
 * Consulta `GET /driver/me/active-trip` para reconciliar el estado del viaje activo
 * con el backend. Rehidrata el viaje completo si existe, o elimina viajes fantasmas locales
 * si en el backend ya concluyó o no existe.
 */
export const syncActiveTripState = async (): Promise<void> => {
  try {
    const activeSummary = await getActiveTrip();
    const currentActive = useDriverTripStore.getState().activeTrip;

    if (activeSummary) {
      if (!currentActive || currentActive.id !== activeSummary.id || currentActive.status !== activeSummary.status) {
        const freshTrip = await getTripById(activeSummary.id);
        if (freshTrip.status === 'cancelled') {
          useDriverTripStore.getState().setActiveTrip(null);
        } else {
          const resolvedPreferences =
            Array.isArray(freshTrip.preferences) && freshTrip.preferences.length > 0
              ? freshTrip.preferences
              : currentActive?.id === activeSummary.id
                ? (currentActive.passenger?.preferences ?? currentActive.preferences ?? [])
                : [];

          const resolvedAvatarUrl =
            freshTrip.passenger?.avatarUrl ??
            freshTrip.passenger?.avatar_url ??
            activeSummary.passenger?.avatarUrl ??
            activeSummary.passenger?.avatar_url ??
            (currentActive?.id === activeSummary.id
              ? (currentActive.passenger?.avatarUrl ?? currentActive.passenger?.avatar_url ?? null)
              : null);

          const sameTripCurrent = currentActive?.id === activeSummary.id ? currentActive : null;

          useDriverTripStore.getState().setActiveTrip({
            ...freshTrip,
            preferences: resolvedPreferences,
            routeGeometry:
              activeSummary.routeGeometry ??
              freshTrip.routeGeometry ??
              sameTripCurrent?.routeGeometry,
            serviceType:
              activeSummary.serviceType ??
              freshTrip.serviceType ??
              sameTripCurrent?.serviceType ??
              null,
            estimatedDistanceMeters:
              activeSummary.estimatedDistanceMeters ??
              freshTrip.estimatedDistanceMeters ??
              sameTripCurrent?.estimatedDistanceMeters ??
              null,
            navigationWaypoints:
              activeSummary.navigationWaypoints?.length
                ? activeSummary.navigationWaypoints
                : freshTrip.navigationWaypoints?.length
                  ? freshTrip.navigationWaypoints
                  : (sameTripCurrent?.navigationWaypoints ?? []),
            ...(freshTrip.passenger
              ? {
                  passenger: {
                    ...freshTrip.passenger,
                    avatarUrl: resolvedAvatarUrl,
                    preferences:
                      Array.isArray(freshTrip.passenger.preferences) &&
                      freshTrip.passenger.preferences.length > 0
                        ? freshTrip.passenger.preferences
                        : resolvedPreferences,
                  },
                }
              : {}),
            stops: activeSummary.stops?.length
              ? activeSummary.stops
              : freshTrip.stops ?? [],
          });
        }
      }
    } else {
      // Backend indica sin viaje activo: si localmente había uno en curso, se limpia
      if (currentActive && currentActive.status !== 'completed' && currentActive.status !== 'cancelled') {
        useDriverTripStore.getState().setActiveTrip(null);
      }
    }
  } catch (error: any) {
    if (
      error?.status === 404 ||
      error?.status === 403 ||
      error?.response?.status === 404 ||
      error?.response?.status === 403
    ) {
      useDriverTripStore.getState().setActiveTrip(null);
    }
  }
};

export const useActiveTripSync = () => {
  const sync = useCallback(() => {
    syncActiveTripState();
  }, []);

  useEffect(() => {
    syncActiveTripState();
  }, []);

  return { syncActiveTrip: sync };
};
