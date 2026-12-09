import { Alert, NativeModules, Platform } from 'react-native';
import type { TripOfferPayload } from '../trip/interface/trip.interface';

export interface DriverOverlayPayload {
  offerId: string;
  tripId: string;
  price: number;
  fare: number;
  origin: string;
  destination: string;
  ttlSeconds: number;
}

export type FloatingBubbleStatus = 'online' | 'trip';
export type OfferSoundTone =
  | 'transfer_black'
  | 'transfer_black_male'
  | 'chill';

interface DriverOverlayNativeModule {
  canDrawOverlays?: () => Promise<boolean>;
  requestOverlayPermission?: () => Promise<boolean>;
  isIgnoringBatteryOptimizations?: () => Promise<boolean>;
  requestIgnoreBatteryOptimizations?: () => Promise<boolean>;
  showOfferOverlay?: (payload: DriverOverlayPayload) => Promise<boolean>;
  hideOfferOverlay?: () => Promise<boolean>;
  showFloatingBubble?: (status: FloatingBubbleStatus) => Promise<boolean>;
  hideFloatingBubble?: () => Promise<boolean>;
  playOfferSound?: (tone: OfferSoundTone, loop: boolean) => Promise<boolean>;
  stopOfferSound?: () => Promise<boolean>;
}

const DEFAULT_OVERLAY_TTL_SECONDS = 20;
const OVERLAY_DEDUPE_WINDOW_MS = 2000;
let hasPromptedOverlayPermissionThisSession = false;
let hasPromptedBatteryExemptionThisSession = false;
let lastShownOfferKey: string | null = null;
let lastShownOfferAt = 0;

function getNativeDriverOverlay(): DriverOverlayNativeModule | null {
  if (Platform.OS !== 'android') {
    return null;
  }

  const nativeModulesRecord = NativeModules as Record<string, unknown> | undefined;
  const candidate = nativeModulesRecord?.DriverOverlay;
  if (!candidate || typeof candidate !== 'object') {
    return null;
  }

  return candidate as DriverOverlayNativeModule;
}

/**
 * Reinicia el estado interno de aviso por sesión (solo para pruebas unitarias).
 */
export function resetOverlayPromptStateForTests(): void {
  hasPromptedOverlayPermissionThisSession = false;
  hasPromptedBatteryExemptionThisSession = false;
  lastShownOfferKey = null;
  lastShownOfferAt = 0;
}

export async function isIgnoringBatteryOptimizations(): Promise<boolean> {
  const nativeModule = getNativeDriverOverlay();
  if (!nativeModule || typeof nativeModule.isIgnoringBatteryOptimizations !== 'function') {
    return true;
  }

  try {
    return Boolean(await nativeModule.isIgnoringBatteryOptimizations());
  } catch {
    return false;
  }
}

export async function requestIgnoreBatteryOptimizations(): Promise<boolean> {
  const nativeModule = getNativeDriverOverlay();
  if (!nativeModule || typeof nativeModule.requestIgnoreBatteryOptimizations !== 'function') {
    return false;
  }

  try {
    return Boolean(await nativeModule.requestIgnoreBatteryOptimizations());
  } catch {
    return false;
  }
}

/**
 * Evita que Android Doze Mode cierre la app o congele el socket tras varias horas en línea.
 */
export async function ensureBatteryOptimizationExemptionWithPrompt(): Promise<boolean> {
  if (Platform.OS !== 'android') {
    return true;
  }

  const alreadyExempt = await isIgnoringBatteryOptimizations();
  if (alreadyExempt) {
    return true;
  }

  if (hasPromptedBatteryExemptionThisSession) {
    return false;
  }

  hasPromptedBatteryExemptionThisSession = true;

  return new Promise<boolean>((resolve) => {
    let isSettled = false;
    const settle = (value: boolean) => {
      if (!isSettled) {
        isSettled = true;
        resolve(value);
      }
    };

    Alert.alert(
      'Mantener conexión activa sin cortes',
      'Para evitar que Android cierre la app o desconecte los viajes después de varias horas en línea, permití el uso de batería sin restricciones para TransferBlack Conductor.',
      [
        {
          text: 'Ahora no',
          style: 'cancel',
          onPress: () => settle(false),
        },
        {
          text: 'Permitir',
          onPress: () => {
            void requestIgnoreBatteryOptimizations()
              .then(settle)
              .catch(() => settle(false));
          },
        },
      ],
      {
        cancelable: true,
        onDismiss: () => settle(false),
      }
    );
  });
}

/**
 * Verifica si la aplicación tiene permiso para mostrar ventanas flotantes sobre otras apps en Android.
 */
export async function canDrawOverlays(): Promise<boolean> {
  const nativeModule = getNativeDriverOverlay();
  if (!nativeModule || typeof nativeModule.canDrawOverlays !== 'function') {
    return false;
  }

  try {
    return Boolean(await nativeModule.canDrawOverlays());
  } catch {
    return false;
  }
}

/**
 * Abre la pantalla de ajustes de Android para habilitar "Mostrar sobre otras apps".
 */
export async function requestOverlayPermission(): Promise<boolean> {
  const nativeModule = getNativeDriverOverlay();
  if (!nativeModule || typeof nativeModule.requestOverlayPermission !== 'function') {
    return false;
  }

  try {
    return Boolean(await nativeModule.requestOverlayPermission());
  } catch {
    return false;
  }
}

/**
 * Si falta permiso de ventana flotante en Android, muestra un aviso explicativo una vez por sesión
 * antes de derivar al usuario a la configuración del sistema.
 */
export async function ensureOverlayPermissionWithPrompt(): Promise<boolean> {
  if (Platform.OS !== 'android') {
    return false;
  }

  const allowed = await canDrawOverlays();
  if (allowed) {
    return true;
  }

  if (hasPromptedOverlayPermissionThisSession) {
    return false;
  }

  hasPromptedOverlayPermissionThisSession = true;

  return new Promise<boolean>((resolve) => {
    let isSettled = false;
    const settle = (value: boolean) => {
      if (!isSettled) {
        isSettled = true;
        resolve(value);
      }
    };

    Alert.alert(
      'Mostrar ofertas sobre otras apps',
      'Para ver una burbuja flotante cuando entra un viaje mientras usás Waze o WhatsApp (estilo DiDi), habilitá el permiso "Mostrar sobre otras apps".',
      [
        {
          text: 'Ahora no',
          style: 'cancel',
          onPress: () => settle(false),
        },
        {
          text: 'Configurar',
          onPress: () => {
            void requestOverlayPermission()
              .then(settle)
              .catch(() => settle(false));
          },
        },
      ],
      {
        cancelable: true,
        onDismiss: () => settle(false),
      }
    );
  });
}

/**
 * Muestra la burbuja flotante nativa con los datos de la oferta entrante en Android.
 */
export async function showOfferOverlay(offer: TripOfferPayload): Promise<boolean> {
  const nativeModule = getNativeDriverOverlay();
  if (!nativeModule || typeof nativeModule.showOfferOverlay !== 'function') {
    return false;
  }

  let ttlSeconds = offer.ttlSeconds > 0 ? offer.ttlSeconds : DEFAULT_OVERLAY_TTL_SECONDS;
  if (offer.expiresAt) {
    const expiresMs = new Date(offer.expiresAt).getTime();
    if (!Number.isNaN(expiresMs)) {
      const remainingSeconds = Math.floor((expiresMs - Date.now()) / 1000);
      if (remainingSeconds <= 0) {
        return false;
      }
      ttlSeconds =
        offer.ttlSeconds > 0
          ? Math.min(offer.ttlSeconds, remainingSeconds)
          : remainingSeconds;
    }
  }

  const offerKey = offer.offerId || offer.tripId;
  const nowMs = Date.now();
  if (
    offerKey &&
    lastShownOfferKey === offerKey &&
    nowMs - lastShownOfferAt < OVERLAY_DEDUPE_WINDOW_MS
  ) {
    return true;
  }

  const totalFare = Number(offer.fare?.totalFare || offer.fare?.netEarnings || 0);
  const netEarnings = Number(offer.fare?.netEarnings || totalFare);

  try {
    const shown = Boolean(
      await nativeModule.showOfferOverlay({
        offerId: offer.offerId,
        tripId: offer.tripId,
        price: Number.isFinite(totalFare) ? totalFare : 0,
        fare: Number.isFinite(netEarnings) ? netEarnings : 0,
        origin: offer.pickup?.address || 'Origen indicado en app',
        destination: offer.dropoff?.address || 'Destino indicado en app',
        ttlSeconds,
      })
    );
    if (shown && offerKey) {
      lastShownOfferKey = offerKey;
      lastShownOfferAt = Date.now();
    }
    return shown;
  } catch {
    return false;
  }
}

/**
 * Oculta la burbuja flotante nativa si estuviera visible.
 */
export async function hideOfferOverlay(): Promise<void> {
  lastShownOfferKey = null;
  lastShownOfferAt = 0;

  const nativeModule = getNativeDriverOverlay();
  if (!nativeModule || typeof nativeModule.hideOfferOverlay !== 'function') {
    return;
  }

  try {
    await nativeModule.hideOfferOverlay();
  } catch {
    // Evitar errores no manejados al limpiar el overlay
  }
}

/**
 * Muestra la esfera flotante arrastrable en Android mientras el conductor está en segundo plano.
 */
export async function showFloatingBubble(
  status: FloatingBubbleStatus = 'online'
): Promise<boolean> {
  const nativeModule = getNativeDriverOverlay();
  if (!nativeModule || typeof nativeModule.showFloatingBubble !== 'function') {
    return false;
  }

  try {
    return Boolean(await nativeModule.showFloatingBubble(status));
  } catch {
    return false;
  }
}

/**
 * Oculta la esfera flotante arrastrable si estuviera visible.
 */
export async function hideFloatingBubble(): Promise<void> {
  const nativeModule = getNativeDriverOverlay();
  if (!nativeModule || typeof nativeModule.hideFloatingBubble !== 'function') {
    return;
  }

  try {
    await nativeModule.hideFloatingBubble();
  } catch {
    // Evitar errores no manejados al ocultar la burbuja
  }
}

/**
 * Reproduce un tono nativo de oferta Transfer Black en Android.
 */
export async function playOfferSound(
  tone: OfferSoundTone = 'transfer_black',
  loop = true
): Promise<boolean> {
  const nativeModule = getNativeDriverOverlay();
  if (!nativeModule || typeof nativeModule.playOfferSound !== 'function') {
    return false;
  }

  try {
    return Boolean(await nativeModule.playOfferSound(tone, loop));
  } catch {
    return false;
  }
}

/**
 * Detiene inmediatamente cualquier tono de oferta en reproducción.
 */
export async function stopOfferSound(): Promise<void> {
  const nativeModule = getNativeDriverOverlay();
  if (!nativeModule || typeof nativeModule.stopOfferSound !== 'function') {
    return;
  }

  try {
    await nativeModule.stopOfferSound();
  } catch {
    // Evitar errores no manejados al detener audio
  }
}

export const driverOverlay = {
  canDrawOverlays,
  requestOverlayPermission,
  ensureOverlayPermissionWithPrompt,
  isIgnoringBatteryOptimizations,
  requestIgnoreBatteryOptimizations,
  ensureBatteryOptimizationExemptionWithPrompt,
  showOfferOverlay,
  hideOfferOverlay,
  showFloatingBubble,
  hideFloatingBubble,
  playOfferSound,
  stopOfferSound,
  resetOverlayPromptStateForTests,
};
