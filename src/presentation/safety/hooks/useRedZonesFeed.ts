import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';
import NetInfo from '@react-native-community/netinfo';
import { useQuery, useQueryClient } from '@tanstack/react-query';

import { getActiveRedZonesFeed } from '@/core/safety/redZones/redZones.actions';
import {
  RED_ZONES_UPDATED_SOCKET_EVENT,
  type ActiveSafetyRedZonesFeed,
} from '@/core/safety/redZones/redZones.interface';
import { socket } from '@/core/socket/socket';
import { useAuthStore } from '@/presentation/auth/store/useAuthStore';

export const RED_ZONES_QUERY_KEY = ['safety', 'red-zones', 'active'] as const;
const STALE_TIME_MS = 5 * 60 * 1000;

const EMPTY_FEED: ActiveSafetyRedZonesFeed = {
  version: '0',
  updatedAt: '',
  officialZones: [],
  communityClusters: [],
};

export interface UseRedZonesFeedResult {
  feed: ActiveSafetyRedZonesFeed;
  isLoading: boolean;
  isError: boolean;
  refetch: () => void;
}

/**
 * Sincroniza Zonas Rojas oficiales y clusters comunitarios con TanStack Query
 * (staleTime 5 min) + refresco al volver a primer plano / reconexión de red +
 * invalidación en tiempo real por Socket.IO (`red_zones:updated`).
 * Ante caída de red o error de API, degrada silenciosamente a un feed vacío sin crashear.
 */
export function useRedZonesFeed(options?: {
  enableRealtimeListeners?: boolean;
}): UseRedZonesFeedResult {
  const enableRealtimeListeners = options?.enableRealtimeListeners ?? true;
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const queryClient = useQueryClient();
  const wasConnectedRef = useRef<boolean | null>(null);

  const query = useQuery<ActiveSafetyRedZonesFeed>({
    queryKey: RED_ZONES_QUERY_KEY,
    queryFn: getActiveRedZonesFeed,
    enabled: isAuthenticated,
    staleTime: STALE_TIME_MS,
    gcTime: 15 * 60 * 1000,
    retry: 1,
    refetchOnReconnect: true,
    refetchOnWindowFocus: false,
  });

  useEffect(() => {
    if (!isAuthenticated || !enableRealtimeListeners) {
      return;
    }

    const handleRedZonesUpdated = () => {
      void queryClient.invalidateQueries({ queryKey: RED_ZONES_QUERY_KEY });
    };

    socket.on(RED_ZONES_UPDATED_SOCKET_EVENT, handleRedZonesUpdated);

    const appStateSub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        void queryClient.invalidateQueries({ queryKey: RED_ZONES_QUERY_KEY });
      }
    });

    const netInfoUnsub = NetInfo.addEventListener((state) => {
      const isNowConnected = Boolean(state.isConnected && state.isInternetReachable !== false);
      if (wasConnectedRef.current === false && isNowConnected) {
        void queryClient.invalidateQueries({ queryKey: RED_ZONES_QUERY_KEY });
      }
      wasConnectedRef.current = isNowConnected;
    });

    return () => {
      socket.off(RED_ZONES_UPDATED_SOCKET_EVENT, handleRedZonesUpdated);
      appStateSub.remove();
      netInfoUnsub();
    };
  }, [enableRealtimeListeners, isAuthenticated, queryClient]);

  return {
    feed: query.data ?? EMPTY_FEED,
    isLoading: query.isLoading,
    isError: query.isError,
    refetch: () => {
      void query.refetch();
    },
  };
}
