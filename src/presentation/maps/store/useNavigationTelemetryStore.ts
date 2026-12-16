import { create } from 'zustand';
import type { TimeAndDistance } from '@googlemaps/react-native-navigation-sdk';

interface NavigationTelemetryState {
  isNavigating: boolean;
  remainingTimeAndDistance: TimeAndDistance | null;
  setNavigationTelemetry: (
    isNavigating: boolean,
    remainingTimeAndDistance: TimeAndDistance | null
  ) => void;
  resetNavigationTelemetry: () => void;
}

export const useNavigationTelemetryStore = create<NavigationTelemetryState>((set) => ({
  isNavigating: false,
  remainingTimeAndDistance: null,
  setNavigationTelemetry: (isNavigating, remainingTimeAndDistance) =>
    set({ isNavigating, remainingTimeAndDistance }),
  resetNavigationTelemetry: () =>
    set({ isNavigating: false, remainingTimeAndDistance: null }),
}));
