import { Platform } from 'react-native';
import Constants, { AppOwnership } from 'expo-constants';
import type * as ExpoNotifications from 'expo-notifications';

export const NOTIFICATION_CHANNELS = {
  default: 'default',
  tripOffers: 'trip-offers',
  safetyAlerts: 'safety-alerts',
  tripUpdates: 'trip-updates',
  chatMessages: 'chat-messages',
  complianceDocs: 'compliance-docs',
  walletPayouts: 'wallet-payouts',
} as const;

export type NotificationChannelId =
  (typeof NOTIFICATION_CHANNELS)[keyof typeof NOTIFICATION_CHANNELS];

const isExpoGoOnAndroid =
  Platform.OS === 'android' &&
  (Constants.executionEnvironment === 'storeClient' ||
    Constants.appOwnership === AppOwnership.Expo);

/**
 * Crea todos los canales semánticos de notificación en Android de forma idempotente al arrancar la app.
 * Garantiza que `trip-offers` y `safety-alerts` se creen desde el primer inicio con `bypassDnd` y `PUBLIC`.
 */
export async function ensureDefaultNotificationChannels(): Promise<void> {
  if (Platform.OS !== 'android' || isExpoGoOnAndroid) return;

  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const Notifications = require('expo-notifications') as typeof ExpoNotifications;

    await Promise.all([
      Notifications.setNotificationChannelAsync(NOTIFICATION_CHANNELS.tripOffers, {
        name: 'Ofertas de viaje',
        description: 'Notificaciones prioritarias para nuevas ofertas de viaje',
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 500, 200, 500],
        lightColor: '#D4AF37',
        lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
        bypassDnd: true,
        enableLights: true,
        enableVibrate: true,
        showBadge: true,
      }),

      Notifications.setNotificationChannelAsync(NOTIFICATION_CHANNELS.safetyAlerts, {
        name: 'Seguridad y alertas',
        description: 'Alertas de apoyo entre conductores y descansos obligatorios',
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 400, 180, 400],
        lightColor: '#FF453A',
        lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
        bypassDnd: true,
        enableLights: true,
        enableVibrate: true,
        showBadge: true,
      }),

      Notifications.setNotificationChannelAsync(NOTIFICATION_CHANNELS.tripUpdates, {
        name: 'Viajes y reservas',
        description: 'Reservas asignadas, recordatorios y cambios de estado del viaje',
        importance: Notifications.AndroidImportance.HIGH,
        vibrationPattern: [0, 220, 140, 220],
        lightColor: '#D4AF37',
        lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
      }),

      Notifications.setNotificationChannelAsync(NOTIFICATION_CHANNELS.chatMessages, {
        name: 'Mensajes de pasajeros',
        description: 'Mensajes del pasajero durante un viaje activo',
        importance: Notifications.AndroidImportance.HIGH,
        vibrationPattern: [0, 180],
        lightColor: '#D4AF37',
      }),

      Notifications.setNotificationChannelAsync(NOTIFICATION_CHANNELS.complianceDocs, {
        name: 'Documentación y cuenta',
        description: 'Avisos de vencimiento de documentos y estado de tu cuenta',
        importance: Notifications.AndroidImportance.DEFAULT,
        lightColor: '#F5B942',
      }),

      Notifications.setNotificationChannelAsync(NOTIFICATION_CHANNELS.walletPayouts, {
        name: 'Pagos y saldo',
        description: 'Acreditaciones de viajes y retiros en tu saldo',
        importance: Notifications.AndroidImportance.DEFAULT,
        lightColor: '#2EE68F',
      }),

      Notifications.setNotificationChannelAsync(NOTIFICATION_CHANNELS.default, {
        name: 'TransferBlack General',
        description: 'Avisos generales de operación',
        importance: Notifications.AndroidImportance.HIGH,
        vibrationPattern: [0, 200],
        lightColor: '#D4AF37',
      }),
    ]);
  } catch (error) {
    console.warn('[NotificationChannel] No se pudieron crear los canales de notificación:', error);
  }
}
