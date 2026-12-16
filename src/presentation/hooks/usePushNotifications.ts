import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform, Alert, Linking } from 'react-native';
import Constants, { AppOwnership } from 'expo-constants';
import * as Device from 'expo-device';
import { router, useRootNavigationState } from 'expo-router';
import type * as ExpoNotifications from 'expo-notifications';

import { useQueryClient } from '@tanstack/react-query';
import { registerDevice } from '@/core/device/actions/device.actions';
import { pushDeviceStorage } from '@/infrastructure/storage/pushDeviceStorage';
import { ensureDefaultNotificationChannels } from '@/core/notifications/notification-channel';
import { useAuthStore } from '@/presentation/auth/store/useAuthStore';
import { useActivityFeedStore } from '@/presentation/notifications/store/useActivityFeedStore';
import { useDriverTripStore } from '@/presentation/trip/store/useDriverTripStore';
import { DRIVER_VEHICLES_QUERY_KEY } from '@/presentation/vehicle/hooks/useDriverVehicles';
import { useWalletStore } from '@/presentation/wallet/store/useWalletStore';

// En Expo SDK 53+, Android eliminó el soporte de push remotas en Expo Go.
// Importar estáticamente expo-notifications en Expo Go Android lanza un error irrecuperable.
const isExpoGoOnAndroid =
  Platform.OS === 'android' && Constants.appOwnership === AppOwnership.Expo;

export interface PushNotificationPayload {
  request: {
    identifier: string;
    content: {
      title?: string | null;
      body?: string | null;
      data?: Record<string, unknown>;
    };
  };
}

export interface PushNotificationResponse {
  notification: PushNotificationPayload;
}

export interface UsePushNotificationsOptions {
  enableListeners?: boolean;
}

// Objeto de módulo dinámico tipado de expo-notifications
let Notifications: typeof ExpoNotifications | null = null;

if (!isExpoGoOnAndroid) {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    Notifications = require('expo-notifications');
  } catch (err) {
    console.warn('expo-notifications no disponible en este entorno:', err);
  }
}

export interface SendPushOptions {
  to: string[];
  title: string;
  body: string;
  data?: Record<string, unknown>;
}

export interface UsePushNotificationsResult {
  expoPushToken: string;
  isRegistering: boolean;
  isRegistered: boolean;
  permissionGranted: boolean;
  isExpoGoOnAndroid: boolean;
  notifications: PushNotificationPayload[];
  errorMessage: string | null;
  syncDeviceToken: (forceToken?: string, interactive?: boolean) => Promise<boolean>;
  sendPushNotification: (options: SendPushOptions) => Promise<void>;
}

/**
 * Función auxiliar para enviar push de prueba directamente vía Expo Push Service (como en pushApp)
 */
export async function sendPushNotification(options: SendPushOptions): Promise<void> {
  const { to, title, body, data } = options;

  const message = {
    to,
    sound: 'default',
    title,
    body,
    data,
  };

  await fetch('https://exp.host/--/api/v2/push/send', {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Accept-encoding': 'gzip, deflate',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(message),
  });
}

function allowsNotifications(
  status: { granted?: boolean; ios?: { status?: number } } | null | undefined
): boolean {
  if (!status) return false;
  return Boolean(
    status.granted ||
      status.ios?.status === 2 || // PROVISIONAL
      status.ios?.status === 3 // EPHEMERAL
  );
}

/**
 * Obtiene el token de Expo y lo registra en el backend
 */
async function registerForPushNotificationsAsync(): Promise<{
  token: string | null;
  permissionGranted: boolean;
  deniedPermanently: boolean;
  isExpoGoWarning: boolean;
}> {
  if (Platform.OS !== 'android' && Platform.OS !== 'ios') {
    return { token: null, permissionGranted: false, deniedPermanently: false, isExpoGoWarning: false };
  }

  if (isExpoGoOnAndroid) {
    console.info(
      'TransferBlack: Push notifications en Android requieren Development Build (removido de Expo Go en SDK 53).'
    );
    return { token: null, permissionGranted: false, deniedPermanently: false, isExpoGoWarning: true };
  }

  if (!Notifications) {
    return { token: null, permissionGranted: false, deniedPermanently: false, isExpoGoWarning: false };
  }

  try {
    if (Platform.OS === 'android') {
      await ensureDefaultNotificationChannels();
    }

    const existingPermissions = await Notifications.getPermissionsAsync();
    let currentPermissions = existingPermissions;

    if (!allowsNotifications(existingPermissions)) {
      // Se solicita permiso time-sensitive en iOS, pero el entitlement no está activo por ahora en Apple Developer; en iPhone opera con notificación estándar.
      const iosPermissions: ExpoNotifications.IosNotificationPermissionsRequest & {
        allowTimeSensitive?: boolean;
      } = {
        allowAlert: true,
        allowBadge: true,
        allowSound: true,
        allowTimeSensitive: true,
      };

      currentPermissions = await Notifications.requestPermissionsAsync({
        ios: iosPermissions,
      });
    }

    const isGranted = allowsNotifications(currentPermissions);

    if (!isGranted) {
      const isDeniedPermanently = !currentPermissions.canAskAgain;
      console.warn('Permisos de notificaciones push no concedidos por el usuario');
      return { token: null, permissionGranted: false, deniedPermanently: isDeniedPermanently, isExpoGoWarning: false };
    }

    const projectId =
      Constants?.expoConfig?.extra?.eas?.projectId ??
      Constants?.easConfig?.projectId ??
      '75830bc4-0596-4e25-ad38-469916a82bef';

    const pushTokenString = (
      await Notifications.getExpoPushTokenAsync(
        projectId ? { projectId } : undefined
      )
    ).data;

    return { token: pushTokenString, permissionGranted: true, deniedPermanently: false, isExpoGoWarning: false };
  } catch (error) {
    console.error('Error al obtener Expo Push Token:', error);
    return { token: null, permissionGranted: false, deniedPermanently: false, isExpoGoWarning: false };
  }
}

export function usePushNotifications(
  options: UsePushNotificationsOptions = {}
): UsePushNotificationsResult {
  const { enableListeners = true } = options;
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const queryClient = useQueryClient();
  const [expoPushToken, setExpoPushToken] = useState<string>('');
  const [isRegistering, setIsRegistering] = useState<boolean>(false);
  const [isRegistered, setIsRegistered] = useState<boolean>(false);
  const [permissionGranted, setPermissionGranted] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [notifications, setNotifications] = useState<PushNotificationPayload[]>([]);
  const pendingRouteRef = useRef<string | null>(null);
  const handledResponseIdsRef = useRef<Set<string>>(new Set());

  const rootNavigationState = useRootNavigationState();

  const syncDeviceToken = useCallback(
    async (forceToken?: string, interactive = false): Promise<boolean> => {
      if (Platform.OS !== 'android' && Platform.OS !== 'ios') {
        return false;
      }

      if (!useAuthStore.getState().isAuthenticated) {
        return false;
      }

      setIsRegistering(true);
      setErrorMessage(null);

      try {
        const result = forceToken
          ? { token: forceToken, permissionGranted: true, deniedPermanently: false, isExpoGoWarning: false }
          : await registerForPushNotificationsAsync();

        setPermissionGranted(result.permissionGranted);

        if (result.isExpoGoWarning && interactive) {
          Alert.alert(
            'Aviso de Entorno (Expo Go)',
            'En Android, Expo eliminó las notificaciones push remotas dentro de Expo Go a partir de SDK 53. Para recibir notificaciones en un dispositivo Android real se requiere una Development Build (npx expo run:android).',
            [{ text: 'Entendido' }]
          );
        }

        if (!result.token) {
          if (interactive && result.deniedPermanently) {
            Alert.alert(
              'Permisos de Notificaciones',
              'Las notificaciones están desactivadas para TransferBlack Conductor. Para enterarte a tiempo de nuevas ofertas de viajes y mensajes de pasajeros, habilitá los permisos desde los ajustes de tu dispositivo.',
              [
                { text: 'Cancelar', style: 'cancel' },
                { text: 'Abrir Ajustes', onPress: () => Linking.openSettings() },
              ]
            );
          }
          setIsRegistering(false);
          return false;
        }

        const token = result.token;
        setExpoPushToken(token);

        // Si ya registramos este mismo token previamente, no reenviamos al backend
        const lastSaved = await pushDeviceStorage.getLastToken();
        if (lastSaved === token) {
          setIsRegistered(true);
          setIsRegistering(false);
          return true;
        }

        const platform = Platform.OS === 'ios' ? 'ios' : 'android';
        const provider =
          token.startsWith('ExponentPushToken') || token.startsWith('ExpoPushToken')
            ? 'expo'
            : 'fcm';

        const deviceId = Device.modelName || Device.deviceName || undefined;

        // Registrar en backend: POST /api/v1/devices
        const response = await registerDevice({
          push_token: token,
          platform,
          provider,
          device_id: deviceId,
        });

        await pushDeviceStorage.saveToken(token, response.id);
        setIsRegistered(true);
        setIsRegistering(false);
        return true;
      } catch (err: unknown) {
        const message =
          err instanceof Error
            ? err.message
            : 'No se pudo registrar el dispositivo para notificaciones push.';
        setErrorMessage(message);
        setIsRegistering(false);
        return false;
      }
    },
    []
  );

  // Registro inicial cuando el usuario está autenticado
  useEffect(() => {
    if (!isAuthenticated) {
      return;
    }
    let isCancelled = false;
    registerForPushNotificationsAsync().then((result) => {
      if (!isCancelled && result.token) {
        void syncDeviceToken(result.token);
      }
    });
    return () => {
      isCancelled = true;
    };
  }, [isAuthenticated, syncDeviceToken]);

  // Manejador centralizado para navegación al interactuar con la notificación
  const handleNotificationNavigation = useCallback(
    (response: unknown) => {
      const res = response as PushNotificationResponse | undefined;
      const identifier = res?.notification?.request?.identifier;
      if (identifier) {
        if (handledResponseIdsRef.current.has(identifier)) {
          return;
        }
        handledResponseIdsRef.current.add(identifier);
      }

      const data = res?.notification?.request?.content?.data;
      if (!data) return;

      const rawType = typeof data.type === 'string' ? data.type : '';
      let targetRoute: string | null = null;
      if (data.chatId || rawType === 'chat' || rawType === 'chat_message') {
        targetRoute = '/(home)/chat';
      } else if (
        data.scheduledTripId ||
        rawType === 'scheduled_trip' ||
        rawType === 'scheduled_trip_reminder'
      ) {
        targetRoute = '/(home)/scheduled-trips';
      } else if (
        rawType === 'payment_credited' ||
        rawType === 'payout_completed' ||
        rawType === 'driver_debt_warning'
      ) {
        void useWalletStore.getState().fetchSummary();
        targetRoute = '/(home)/wallet';
      } else if (rawType === 'driver_debt_blocked') {
        const activeTrip = useDriverTripStore.getState().activeTrip;
        const isTripLive =
          Boolean(activeTrip) &&
          activeTrip?.status !== 'completed' &&
          activeTrip?.status !== 'cancelled';
        const walletStore = useWalletStore.getState();
        walletStore.applyDebtBlockedEvent(
          {
            debtAmount: typeof data.debtAmount === 'string' ? data.debtAmount : undefined,
            debtLimit: typeof data.debtLimit === 'string' ? data.debtLimit : undefined,
          },
          { openModal: !isTripLive }
        );
        void walletStore.fetchSummary();
        targetRoute = '/(home)';
      } else if (rawType === 'driver_debt_unblocked') {
        const walletStore = useWalletStore.getState();
        walletStore.applyDebtUnblockedEvent();
        void walletStore.fetchSummary();
        void walletStore.fetchTransactions();
        targetRoute = '/(home)';
      } else if (
        rawType === 'vehicle_change_approved' ||
        rawType === 'vehicle_change_rejected'
      ) {
        void queryClient.invalidateQueries({ queryKey: ['driver', 'me'] });
        void queryClient.invalidateQueries({ queryKey: DRIVER_VEHICLES_QUERY_KEY });
        targetRoute =
          rawType === 'vehicle_change_rejected'
            ? '/(home)/profile/change-vehicle?mode=retry'
            : '/(home)/profile';
      } else if (
        rawType === 'docs_expiring' ||
        rawType === 'docs_expired' ||
        rawType === 'docs:expiring' ||
        rawType === 'docs:expired' ||
        rawType === 'trip_rated' ||
        rawType === 'driver_approved'
      ) {
        targetRoute = '/(home)/activity';
      } else if (
        data.tripId ||
        rawType === 'trip_offer' ||
        rawType === 'new_offer' ||
        rawType === 'trip:offer' ||
        rawType === 'trip_assigned' ||
        rawType === 'trip_cancelled'
      ) {
        targetRoute = '/(home)';
      }

      if (targetRoute) {
        if (rootNavigationState?.key) {
          router.push(targetRoute as any);
        } else {
          pendingRouteRef.current = targetRoute;
        }
      }
    },
    [queryClient, rootNavigationState?.key]
  );

  // Listeners de notificaciones entrantes e interacción del usuario
  useEffect(() => {
    if (!Notifications || !enableListeners) return;

    const notificationListener = Notifications.addNotificationReceivedListener?.((notification: unknown) => {
      const payload = notification as PushNotificationPayload;
      setNotifications((prev) => [...prev, payload]);

      const rawData = payload?.request?.content?.data as Record<string, unknown> | undefined;
      const rawType = typeof rawData?.type === 'string' ? rawData.type : '';
      if (
        rawType === 'vehicle_change_approved' ||
        rawType === 'vehicle_change_rejected'
      ) {
        void queryClient.invalidateQueries({ queryKey: ['driver', 'me'] });
        void queryClient.invalidateQueries({ queryKey: DRIVER_VEHICLES_QUERY_KEY });
      }
      if (rawType === 'driver_debt_blocked') {
        const tripState = useDriverTripStore.getState();
        const isTripLive =
          Boolean(tripState.activeTrip) &&
          tripState.activeTrip?.status !== 'completed' &&
          tripState.activeTrip?.status !== 'cancelled';
        if (!isTripLive) {
          tripState.setIsAvailable(false);
        }
        const walletStore = useWalletStore.getState();
        walletStore.applyDebtBlockedEvent(
          {
            debtAmount: typeof rawData?.debtAmount === 'string' ? rawData.debtAmount : undefined,
            debtLimit: typeof rawData?.debtLimit === 'string' ? rawData.debtLimit : undefined,
          },
          { openModal: !isTripLive }
        );
        void walletStore.fetchSummary();
      } else if (rawType === 'driver_debt_unblocked') {
        const walletStore = useWalletStore.getState();
        walletStore.applyDebtUnblockedEvent();
        void walletStore.fetchSummary();
        void walletStore.fetchTransactions();
      } else if (rawType === 'driver_debt_warning') {
        void useWalletStore.getState().fetchSummary();
      }
      if (
        rawType &&
        rawType !== 'trip:offer' &&
        rawType !== 'trip:offer:cancel' &&
        rawType !== 'NEW_TRIP_OFFER' &&
        rawType !== 'TRIP_OFFER_CANCELLED'
      ) {
        void useActivityFeedStore.getState().syncFromBackend();
      }
    }) as { remove?: () => void } | undefined;

    const responseListener =
      Notifications.addNotificationResponseReceivedListener?.(handleNotificationNavigation) as
        | { remove?: () => void }
        | undefined;

    // Si la app fue lanzada desde una notificación en frío
    const lastResponsePromise = Notifications.getLastNotificationResponseAsync?.() as
      | Promise<unknown>
      | undefined;

    lastResponsePromise?.then((response: unknown) => {
      if (response) {
        handleNotificationNavigation(response);
      }
    });

    return () => {
      notificationListener?.remove?.();
      responseListener?.remove?.();
    };
  }, [enableListeners, handleNotificationNavigation, queryClient]);

  // Ejecuta la redirección si había una ruta pendiente una vez montado el navegador
  useEffect(() => {
    if (rootNavigationState?.key && pendingRouteRef.current) {
      const target = pendingRouteRef.current;
      pendingRouteRef.current = null;
      router.push(target as any);
    }
  }, [rootNavigationState?.key]);

  return {
    expoPushToken,
    isRegistering,
    isRegistered,
    permissionGranted,
    isExpoGoOnAndroid,
    notifications,
    errorMessage,
    syncDeviceToken,
    sendPushNotification,
  };
}
