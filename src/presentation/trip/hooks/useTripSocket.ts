import { useEffect } from 'react';
import { AppState, Platform } from 'react-native';
import { router } from 'expo-router';
import Constants, { AppOwnership } from 'expo-constants';
import { socket } from '../../../core/socket/socket';
import { useDriverTripStore } from '../store/useDriverTripStore';
import {
  TripOfferPayload,
  getPaymentMethodInfo,
} from '../../../core/trip/interface/trip.interface';
import { getTripById } from '../../../core/trip/actions/trip.actions';
import { syncActiveTripState } from './useActiveTripSync';
import { offerAlarmService } from '../services/offerAlarmService';
import { showBannerNotification } from '../../notifications/store/useBannerNotificationStore';
import { driverOverlay } from '../../../core/overlay/driverOverlay';
import { TRIP_OFFERS_CHANNEL_ID } from '../../../core/push/services/pushNotificationService';
import { useLocationStore } from '../../maps/store/useLocationStore';
import { useDriverSettingsStore } from '../../settings/store/useDriverSettingsStore';
import { useWalletStore } from '../../wallet/store/useWalletStore';
import type {
  DriverDebtBlockedSocketPayload,
  DriverDebtUnblockedSocketPayload,
} from '../../../core/wallet/interface/wallet.interface';

const isExpoGoOnAndroid =
  Platform.OS === 'android' && Constants.appOwnership === AppOwnership.Expo;

const dismissOfferNotificationSafely = async (offerOrTripId?: string | null) => {
  if (isExpoGoOnAndroid) return;
  try {
    const Notifications = await import('expo-notifications');
    if (offerOrTripId && typeof Notifications.dismissNotificationAsync === 'function') {
      await Notifications.dismissNotificationAsync(`offer_${offerOrTripId}`);
      return;
    }
    await Notifications.dismissAllNotificationsAsync();
  } catch {
    // No-op en Expo Go o entornos sin módulo nativo
  }
};

const showBackgroundOfferNotificationSafely = async (offer: TripOfferPayload): Promise<void> => {
  if (isExpoGoOnAndroid) return;
  try {
    const Notifications = await import('expo-notifications');
    const fare = Number(offer.fare?.totalFare || offer.fare?.netEarnings || 0);
    const origin = offer.pickup?.address || 'Origen indicado en app';
    const destination = offer.dropoff?.address || 'Destino indicado en app';

    const settings = useDriverSettingsStore.getState();
    const offerIdentifier = offer.offerId || offer.tripId;

    await Notifications.scheduleNotificationAsync({
      ...(offerIdentifier ? { identifier: `offer_${offerIdentifier}` } : {}),
      content: {
        title: 'Nueva oferta de viaje disponible',
        body: `${origin} → ${destination}${fare > 0 ? ` ($${fare.toLocaleString('es-AR')})` : ''}`,
        data: {
          type: 'trip_offer',
          offerId: offer.offerId,
          tripId: offer.tripId,
        },
        categoryIdentifier: 'trip-offer',
        sound: settings.offerSoundEnabled,
        priority: Notifications.AndroidNotificationPriority.MAX,
        vibrate: settings.offerVibrationEnabled ? [0, 500, 200, 500] : [],
      },
      trigger: Platform.OS === 'android' ? { channelId: TRIP_OFFERS_CHANNEL_ID } : null,
    });
  } catch {
    // No-op en Expo Go o entornos sin módulo nativo
  }
};

export const useTripSocket = () => {
  const enqueueOffer = useDriverTripStore((state) => state.enqueueOffer);
  const cancelOffer = useDriverTripStore((state) => state.cancelOffer);
  const activeTrip = useDriverTripStore((state) => state.activeTrip);
  const setActiveTrip = useDriverTripStore((state) => state.setActiveTrip);
  const updateTripStatus = useDriverTripStore((state) => state.updateTripStatus);

  // Escucha de ofertas entrantes (trip:offer) y eventos globales del conductor
  useEffect(() => {
    const handleConnect = () => {
      syncActiveTripState();
    };
    const handleConnectError = (err: any) => {
      console.warn('[Socket] Error de conexión:', err?.message || err);
    };
    const handleNewOffer = (payload: TripOfferPayload) => {
      enqueueOffer(payload);

      // Cuando la app está minimizada pero el socket sigue vivo (foreground service activo),
      // disparamos explícitamente la tarjeta flotante nativa, alarma y notificación de alta prioridad.
      if (AppState.currentState !== 'active') {
        const settings = useDriverSettingsStore.getState();
        void offerAlarmService.start();
        if (settings.offerOverlayEnabled) {
          void driverOverlay.showOfferOverlay(payload);
        }
        void showBackgroundOfferNotificationSafely(payload);
      }
    };

    const handleScheduledReminder = (payload: {
      tripId: string;
      scheduledAt?: string | null;
      pickupAddress?: string | null;
      dropoffAddress?: string | null;
    }) => {
      const timeStr = payload.scheduledAt
        ? new Date(payload.scheduledAt).toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' })
        : '';
      const textMsg = timeStr
        ? `Viaje programado a las ${timeStr}. Conectate 20 min antes para confirmar.`
        : 'Tenés un viaje programado próximo. Conectate para confirmar disponibilidad.';

      showBannerNotification({
        type: 'trip',
        title: 'Recordatorio de reserva',
        message: textMsg,
        actionLabel: 'Ver reservas',
        durationMs: 6500,
        onPress: () => router.push('/(home)/scheduled-trips' as any),
      });
    };

    const handleTripAssigned = async (_payload: { tripId: string; chat?: any }) => {
      await syncActiveTripState();
    };

    const handleOfferCancel = (payload: { offerId?: string; tripId?: string; reason?: string }) => {
      const cancelKey = payload.offerId || payload.tripId;
      if (!cancelKey) return;

      const { currentOffer, isAvailable } = useDriverTripStore.getState();
      const matchesCurrent =
        Boolean(currentOffer) &&
        ((Boolean(payload.offerId) && currentOffer?.offerId === payload.offerId) ||
          (Boolean(payload.tripId) && currentOffer?.tripId === payload.tripId));

      cancelOffer(cancelKey);

      if (!matchesCurrent) {
        return;
      }

      void offerAlarmService.stop();
      void driverOverlay.hideOfferOverlay();
      void dismissOfferNotificationSafely(cancelKey);

      if (AppState.currentState !== 'active') {
        if (isAvailable) {
          void driverOverlay.showFloatingBubble('online');
        }
        return;
      }

      showBannerNotification({
        type: 'info',
        title: 'Oferta ya no disponible',
        message: 'La solicitud expiró o fue aceptada por otro conductor.',
        durationMs: 3000,
      });
    };

    const handleDebtBlocked = (payload: DriverDebtBlockedSocketPayload) => {
      const tripState = useDriverTripStore.getState();
      const isTripLive =
        Boolean(tripState.activeTrip) &&
        tripState.activeTrip?.status !== 'completed' &&
        tripState.activeTrip?.status !== 'cancelled';

      if (!isTripLive) {
        tripState.setIsAvailable(false);
        void offerAlarmService.stop();
        void driverOverlay.hideOfferOverlay();
        void driverOverlay.hideFloatingBubble();
      }

      const walletStore = useWalletStore.getState();
      walletStore.applyDebtBlockedEvent(payload, { openModal: !isTripLive });
      void walletStore.fetchSummary();
    };

    const handleDebtUnblocked = (payload: DriverDebtUnblockedSocketPayload) => {
      const walletStore = useWalletStore.getState();
      walletStore.applyDebtUnblockedEvent(payload);
      void walletStore.fetchSummary();
      void walletStore.fetchTransactions();

      showBannerNotification({
        type: 'payment',
        title: 'Pago acreditado',
        message: 'Tu cuenta ya está habilitada para volver a recibir viajes.',
        durationMs: 5500,
      });
    };

    const handleWalletUpdated = () => {
      const walletStore = useWalletStore.getState();
      void walletStore.fetchSummary();
      void walletStore.fetchTransactions();
    };

    socket.on('connect', handleConnect);
    socket.on('connect_error', handleConnectError);
    socket.on('trip:offer', handleNewOffer);
    socket.on('trip:offer:cancel', handleOfferCancel);
    socket.on('trip:scheduled_reminder', handleScheduledReminder);
    socket.on('trip:assigned', handleTripAssigned);
    socket.on('driver:debt-blocked', handleDebtBlocked);
    socket.on('driver:debt-unblocked', handleDebtUnblocked);
    socket.on('wallet:updated', handleWalletUpdated);

    return () => {
      socket.off('connect', handleConnect);
      socket.off('connect_error', handleConnectError);
      socket.off('trip:offer', handleNewOffer);
      socket.off('trip:offer:cancel', handleOfferCancel);
      socket.off('trip:scheduled_reminder', handleScheduledReminder);
      socket.off('trip:assigned', handleTripAssigned);
      socket.off('driver:debt-blocked', handleDebtBlocked);
      socket.off('driver:debt-unblocked', handleDebtUnblocked);
      socket.off('wallet:updated', handleWalletUpdated);
    };
  }, [enqueueOffer, cancelOffer]);

  // Manejo de la sala del viaje activo (ride:join / trip:status_changed / ride:leave)
  useEffect(() => {
    if (!activeTrip?.id) return;

    const rideId = activeTrip.id;

    const joinRideRoom = () => {
      if (socket.connected) {
        socket.emit('ride:join', { rideId });
      }
    };

    const handleStatusChanged = (payload: {
      status: string;
      tripId?: string;
      rideId?: string;
      chat?: any;
    }) => {
      if (
        (payload.tripId && payload.tripId !== rideId) ||
        (payload.rideId && payload.rideId !== rideId)
      ) {
        return;
      }

      if (payload.status === 'cancelled') {
        const currentTrip = useDriverTripStore.getState().activeTrip;
        const wasInProgress = currentTrip?.status === 'in_progress';
        const paymentInfo = getPaymentMethodInfo(currentTrip?.payment_method);
        const wasCash = paymentInfo.isCash;

        socket.emit('ride:leave', { rideId });
        setActiveTrip(null);
        void useLocationStore.getState().restartWatchLocation();

        if (wasInProgress) {
          void useWalletStore.getState().fetchSummary();
          void useWalletStore.getState().fetchTransactions();

          void (async () => {
            let actualDistanceMeters: number | null = currentTrip?.actual_distance_m ?? null;
            let proportionalFareAmount = 0;
            let driverCompensationAmount = 0;
            let cancelledByRole: 'passenger' | 'driver' | 'admin' | 'system' = 'passenger';

            try {
              const settledTrip = await getTripById(rideId);
              if (settledTrip.actual_distance_m != null) {
                actualDistanceMeters = settledTrip.actual_distance_m;
              }
              const parsedFare = Number(
                settledTrip.final_fare || settledTrip.cancellation_penalty_amount || 0
              );
              if (Number.isFinite(parsedFare) && parsedFare > 0) {
                proportionalFareAmount = parsedFare;
              }
              const parsedEarnings = Number(settledTrip.driver_earnings ?? 0);
              if (Number.isFinite(parsedEarnings) && parsedEarnings > 0) {
                driverCompensationAmount = parsedEarnings;
              }
              if (settledTrip.cancelled_by_role) {
                cancelledByRole = settledTrip.cancelled_by_role;
              }
            } catch {
              // Si falla la consulta, mostramos igualmente el resumen claro al conductor
            }

            useDriverTripStore.getState().setEarlyCancellationSummary({
              tripId: rideId,
              publicCode: currentTrip?.public_code ?? null,
              cancelledByRole,
              isCash: wasCash,
              paymentMethodLabel: paymentInfo.label,
              actualDistanceMeters,
              proportionalFareAmount,
              driverCompensationAmount,
              currency: currentTrip?.currency || 'ARS',
              passengerName: currentTrip?.passenger?.fullName ?? null,
            });
          })();
          return;
        }

        showBannerNotification({
          type: 'warning',
          title: 'Viaje cancelado',
          message: 'El viaje fue cancelado por el pasajero o por el sistema.',
          durationMs: 5200,
        });
      } else if (payload.status === 'completed') {
        socket.emit('ride:leave', { rideId });
        updateTripStatus('completed');
      } else if (payload.status) {
        updateTripStatus(payload.status as any);
      }
    };

    const handleRideJoined = (_payload: { rideId: string }) => {
      // Room join acknowledged by backend
    };

    const handleSocketError = (err: any) => {
      console.warn('[Socket error]:', err);
    };

    // Unirse a la sala si el socket ya está conectado
    joinRideRoom();

    // Si el socket se reconecta, re-unirse a la sala automáticamente
    socket.on('connect', joinRideRoom);
    socket.on('ride:joined', handleRideJoined);
    socket.on('trip:status_changed', handleStatusChanged);
    socket.on('error', handleSocketError);

    return () => {
      socket.off('connect', joinRideRoom);
      socket.off('ride:joined', handleRideJoined);
      socket.off('trip:status_changed', handleStatusChanged);
      socket.off('error', handleSocketError);
      if (socket.connected) {
        socket.emit('ride:leave', { rideId });
      }
    };
  }, [activeTrip?.id, setActiveTrip, updateTripStatus]);
};
