import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import {
  type NavigationAppProvider,
  normalizeNavigationAppProvider,
} from '@/core/navigation/externalNavigation';

export type VibrationIntensity = 'subtle' | 'normal' | 'strong';
export type OfferSoundTone =
  | 'transfer_black'
  | 'transfer_black_male'
  | 'chill';
export type PeerAlertRadiusKm = 3 | 5 | 10;
export type MapVisualType = 'standard' | 'satellite' | 'hybrid';

const VALID_MAP_VISUAL_TYPES = new Set<MapVisualType>([
  'standard',
  'satellite',
  'hybrid',
]);

export function normalizeMapVisualType(value: unknown): MapVisualType {
  if (typeof value === 'string' && VALID_MAP_VISUAL_TYPES.has(value as MapVisualType)) {
    return value as MapVisualType;
  }
  return 'standard';
}

const LEGACY_TONE_MAP: Record<string, OfferSoundTone> = {
  ringtone: 'transfer_black',
  default: 'transfer_black',
  chime: 'transfer_black',
  alarm: 'transfer_black',
  executive_sonar: 'transfer_black',
  black_pulse: 'transfer_black',
  gold_chord: 'transfer_black',
  turbo_dispatch: 'transfer_black',
  transfer_voice: 'transfer_black',
};

const VALID_OFFER_TONES = new Set<OfferSoundTone>([
  'transfer_black',
  'transfer_black_male',
  'chill',
]);

export function normalizeOfferSoundTone(value: unknown): OfferSoundTone {
  if (typeof value === 'string') {
    if (VALID_OFFER_TONES.has(value as OfferSoundTone)) {
      return value as OfferSoundTone;
    }
    if (value in LEGACY_TONE_MAP) {
      return LEGACY_TONE_MAP[value];
    }
  }
  return 'transfer_black';
}

export interface DriverSettingsValues {
  // Alertas de ofertas de viaje
  offerSoundEnabled: boolean;
  offerSoundTone: OfferSoundTone;
  offerVibrationEnabled: boolean;
  offerVibrationIntensity: VibrationIntensity;
  offerOverlayEnabled: boolean;

  // Navegación y conducción
  navigationApp: NavigationAppProvider;
  autoLaunchExternalNavigation: boolean;
  mapVisualType: MapVisualType;
  mapTrafficEnabled: boolean;
  showRedZonesLayer: boolean;
  navigationVoiceEnabled: boolean;
  navigationBluetoothAudio: boolean;
  floatingBubbleEnabled: boolean;
  hapticFeedbackEnabled: boolean;

  // Seguridad y respaldo entre conductores
  peerSafetyAlertsEnabled: boolean;
  peerSafetyRadiusKm: PeerAlertRadiusKm;
}

export interface DriverSettingsState extends DriverSettingsValues {
  setSetting: <K extends keyof DriverSettingsValues>(
    key: K,
    value: DriverSettingsValues[K]
  ) => void;
  resetToDefaults: () => void;
}

export const DEFAULT_DRIVER_SETTINGS: DriverSettingsValues = {
  offerSoundEnabled: true,
  offerSoundTone: 'transfer_black',
  offerVibrationEnabled: true,
  offerVibrationIntensity: 'normal',
  offerOverlayEnabled: true,

  navigationApp: 'in_app',
  autoLaunchExternalNavigation: false,
  mapVisualType: 'standard',
  mapTrafficEnabled: false,
  showRedZonesLayer: true,
  navigationVoiceEnabled: true,
  navigationBluetoothAudio: true,
  floatingBubbleEnabled: true,
  hapticFeedbackEnabled: true,

  peerSafetyAlertsEnabled: true,
  peerSafetyRadiusKm: 5,
};

export const useDriverSettingsStore = create<DriverSettingsState>()(
  persist(
    (set) => ({
      ...DEFAULT_DRIVER_SETTINGS,

      setSetting: (key, value) =>
        set((state) => ({
          ...state,
          [key]: value,
        })),

      resetToDefaults: () => set({ ...DEFAULT_DRIVER_SETTINGS }),
    }),
    {
      name: '@transferblack/driver-settings',
      storage: createJSONStorage(() => AsyncStorage),
      merge: (persistedState, currentState) => {
        const persisted = (persistedState ?? {}) as Partial<DriverSettingsValues>;
        return {
          ...currentState,
          ...persisted,
          offerSoundTone: normalizeOfferSoundTone(persisted.offerSoundTone),
          navigationApp: normalizeNavigationAppProvider(persisted.navigationApp),
          mapVisualType: normalizeMapVisualType(persisted.mapVisualType),
        };
      },
    }
  )
);
