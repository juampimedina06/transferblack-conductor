import Constants, { AppOwnership } from 'expo-constants';
import * as Haptics from 'expo-haptics';
import { useEffect, useState } from 'react';
import { Alert, AppState, Platform, Text, TouchableOpacity, View } from 'react-native';
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { getActiveDriverVehicleId } from '../../../core/driver/actions/driverStatus.actions';
import { formatDrivingDuration } from '../../../core/driver/interface/drivingTime.interface';
import { isComplianceBlockingOnline } from '../../../core/driver/utils/documentCompliance.utils';
import { isDriverDebtBlocked } from '../../../core/wallet/utils/wallet.utils';
import { driverOverlay } from '../../../core/overlay/driverOverlay';
import { acceptTripOffer, driverArriving } from '../../../core/trip/actions/trip.actions';
import { Trip } from '../../../core/trip/interface/trip.interface';
import { useAuthStore } from '../../auth/store/useAuthStore';
import { useDriverStatusStore } from '../../driver/store/useDriverStatusStore';
import { useDrivingTimeStore } from '../../driver/store/useDrivingTimeStore';
import { useLegalStore } from '../../legal/store/useLegalStore';
import { useLocationStore } from '../../maps/store/useLocationStore';
import { useDriverSettingsStore } from '../../settings/store/useDriverSettingsStore';
import { offerAlarmService } from '../../trip/services/offerAlarmService';
import { useDriverTripStore } from '../../trip/store/useDriverTripStore';
import { useWalletStore } from '../../wallet/store/useWalletStore';
import { DocumentExpirationBlockModal } from '../compliance/DocumentExpirationBlockModal';
import { TermsAcceptanceModal } from '../legal/TermsAcceptanceModal';
import { TripOfferCard } from '../trip/TripOfferCard';
import { MineralSurface } from '../ui/MineralSurface';
import { VisualGradient } from '../ui/VisualGradient';

const isExpoGoOnAndroid =
  Platform.OS === 'android' && Constants.appOwnership === AppOwnership.Expo;

const dismissOfferNotificationsSafely = async (): Promise<void> => {
  if (isExpoGoOnAndroid) return;
  try {
    const Notifications = await import('expo-notifications');
    await Notifications.dismissAllNotificationsAsync();
  } catch {
    // No-op en Expo Go o entornos sin módulo nativo
  }
};

interface ConnectionBottomSheetProps {
  isAvailable: boolean;
  onToggleAvailability: (val: boolean) => void;
  onHeightChange?: (height: number) => void;
}

export const ConnectionBottomSheet = ({ isAvailable, onToggleAvailability, onHeightChange }: ConnectionBottomSheetProps) => {
  const insets = useSafeAreaInsets();
  const user = useAuthStore((state) => state.user);
  const currentOffer = useDriverTripStore((state) => state.currentOffer);
  const offerQueue = useDriverTripStore((state) => state.offerQueue);
  const clearOffer = useDriverTripStore((state) => state.clearOffer);
  const clearAllOffers = useDriverTripStore((state) => state.clearAllOffers);
  const setActiveTrip = useDriverTripStore((state) => state.setActiveTrip);
  const lastKnownLocation = useLocationStore((state) => state.lastKnownLocation);
  const dispatchSuspendedUntil = useDriverStatusStore((state) => state.dispatchSuspendedUntil);
  const compliance = useDriverStatusStore((state) => state.compliance);
  const documents = useDriverStatusStore((state) => state.documents);
  const drivingTime = useDrivingTimeStore((state) => state.status);
  const hasAcceptedCurrentTerms = useLegalStore((state) => state.hasAcceptedCurrentTerms);
  const walletSummary = useWalletStore((state) => state.summary);
  const openDebtBlockModal = useWalletStore((state) => state.openDebtBlockModal);

  const isComplianceBlocked = isComplianceBlockingOnline(compliance, documents);
  const isDebtBlocked = isDriverDebtBlocked(walletSummary);

  const [isDocBlockModalVisible, setIsDocBlockModalVisible] = useState(false);
  const [isTermsModalVisible, setIsTermsModalVisible] = useState(false);
  const [isSuspended, setIsSuspended] = useState(false);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    if (!drivingTime?.isLockedForRest || !drivingTime.restUntil) {
      return;
    }
    const interval = setInterval(() => {
      setNowMs(Date.now());
    }, 30_000);
    return () => clearInterval(interval);
  }, [drivingTime?.isLockedForRest, drivingTime?.restUntil]);

  const restUntilMs = drivingTime?.restUntil ? new Date(drivingTime.restUntil).getTime() : 0;
  const restRemainingSeconds =
    drivingTime?.isLockedForRest && restUntilMs > nowMs
      ? Math.max(0, Math.floor((restUntilMs - nowMs) / 1000))
      : 0;
  const isRestLocked = Boolean(drivingTime?.isLockedForRest && restRemainingSeconds > 0);
  const restUntilFormatted =
    isRestLocked && drivingTime?.restUntil
      ? new Date(drivingTime.restUntil).toLocaleTimeString('es-AR', {
        hour: '2-digit',
        minute: '2-digit',
      })
      : '';
  const drivingProgressPercent =
    drivingTime && drivingTime.maxSeconds > 0
      ? Math.min(100, Math.round((drivingTime.accumulatedSeconds / drivingTime.maxSeconds) * 100))
      : 0;
  const isDrivingLowRemaining =
    Boolean(drivingTime && !isRestLocked && drivingTime.remainingSeconds <= 7200);

  useEffect(() => {
    if (!dispatchSuspendedUntil) {
      return;
    }

    const checkSuspended = () => {
      setIsSuspended(new Date(dispatchSuspendedUntil).getTime() > Date.now());
    };

    const timer = setTimeout(checkSuspended, 0);
    const interval = setInterval(checkSuspended, 1000);

    return () => {
      clearTimeout(timer);
      clearInterval(interval);
    };
  }, [dispatchSuspendedUntil]);

  const [vehicleId, setVehicleId] = useState<string | null>(null);
  const [isAccepting, setIsAccepting] = useState(false);

  // Fetch active vehicle ID on mount
  useEffect(() => {
    let isMounted = true;

    const fetchVehicle = async () => {
      const vid = await getActiveDriverVehicleId();
      if (isMounted && vid) {
        setVehicleId(vid);
      }
    };

    fetchVehicle();

    return () => {
      isMounted = false;
    };
  }, [user?.id]);

  // Radar Pulse Animation for "Buscando viajes"
  const pulseAnim = useSharedValue(0);
  useEffect(() => {
    if (isAvailable && !currentOffer) {
      pulseAnim.value = withRepeat(
        withTiming(1, { duration: 2000, easing: Easing.out(Easing.ease) }),
        -1,
        false
      );
    } else {
      pulseAnim.value = 0;
    }
  }, [isAvailable, currentOffer, pulseAnim]);

  const liveDotHaloStyle = useAnimatedStyle(() => ({
    transform: [{ scale: interpolate(pulseAnim.value, [0, 1], [1, 2.4]) }],
    opacity: interpolate(pulseAnim.value, [0, 0.7, 1], [0.55, 0.18, 0]),
  }));

  // Manejo de sonido/alerta chill y tarjeta flotante al recibir u ocultar oferta
  useEffect(() => {
    if (currentOffer) {
      void offerAlarmService.start();
      if (AppState.currentState !== 'active') {
        const settings = useDriverSettingsStore.getState();
        if (settings.offerOverlayEnabled) {
          void driverOverlay.showOfferOverlay(currentOffer);
        }
      }
    } else {
      void offerAlarmService.stop();
      void driverOverlay.hideOfferOverlay();
      void dismissOfferNotificationsSafely();
      if (AppState.currentState !== 'active' && isAvailable) {
        const settings = useDriverSettingsStore.getState();
        if (settings.floatingBubbleEnabled) {
          void driverOverlay.showFloatingBubble('online');
        }
      }
    }
    return () => {
      void offerAlarmService.stop();
    };
  }, [currentOffer, isAvailable]);

  // Handle Accept Trip
  const handleAccept = async () => {
    if (!currentOffer) return;
    if (!lastKnownLocation) {
      Alert.alert('Ubicación requerida', 'Esperando coordenadas del GPS...');
      return;
    }

    let activeVehicle = vehicleId;
    if (!activeVehicle) {
      activeVehicle = await getActiveDriverVehicleId();
      if (activeVehicle) {
        setVehicleId(activeVehicle);
      }
    }

    if (!activeVehicle) {
      Alert.alert('Error', 'No se pudo obtener el vehículo activo del conductor.');
      return;
    }

    try {
      setIsAccepting(true);
      await acceptTripOffer(currentOffer.tripId, {
        vehicle_id: activeVehicle,
        latitude: lastKnownLocation.latitude,
        longitude: lastKnownLocation.longitude,
      });

      let arrivingTripData: any = null;
      try {
        const arrivingRes = await driverArriving(currentOffer.tripId, {
          latitude: lastKnownLocation.latitude,
          longitude: lastKnownLocation.longitude,
        });
        arrivingTripData = arrivingRes?.data;
      } catch {
        // Fallback transition if transition request had error
      }

      const activeTrip: Trip = {
        id: currentOffer.tripId,
        public_code: arrivingTripData?.public_code || '',
        status: 'driver_arriving',
        service_type_id: arrivingTripData?.service_type_id || '',
        payment_method: arrivingTripData?.payment_method || currentOffer.fare?.paymentMethod || 'cash',
        driver_id: arrivingTripData?.driver_id || '',
        vehicle_id: activeVehicle,
        estimated_fare: String(arrivingTripData?.estimated_fare || currentOffer.fare?.totalFare || currentOffer.fare?.netEarnings || ''),
        final_fare: arrivingTripData?.final_fare || '',
        driver_earnings: currentOffer.fare?.netEarnings,
        fare_details: currentOffer.fare,
        currency: arrivingTripData?.currency || currentOffer.fare?.currency || 'ARS',
        confirmed_at: arrivingTripData?.confirmed_at || '',
        assigned_at: arrivingTripData?.assigned_at || new Date().toISOString(),
        driver_arrived_at: '',
        started_at: '',
        finished_at: '',
        cancelled_at: '',
        require_pin: arrivingTripData?.require_pin ?? currentOffer.require_pin ?? false,
        boarding_pin: arrivingTripData?.boarding_pin ?? currentOffer.boarding_pin ?? null,
        pickup: currentOffer.pickup,
        dropoff: currentOffer.dropoff,
        stops: currentOffer.stops ?? [],
        routeGeometry: currentOffer.routeGeometry,
        serviceType: currentOffer.serviceType ?? null,
        estimatedDistanceMeters: currentOffer.estimatedDistanceMeters ?? null,
        navigationWaypoints: currentOffer.navigationWaypoints ?? [],
        passenger: currentOffer.passenger,
        third_party: arrivingTripData?.third_party || currentOffer.third_party || undefined,
        chat: arrivingTripData?.chat || {
          coordinator_user_id: '',
          coordinator_name: '',
          coordinator_role: 'passenger',
          passenger_user_id: '',
          is_third_party_trip: Boolean(arrivingTripData?.third_party || currentOffer.third_party),
          third_party: arrivingTripData?.third_party
            ? {
              name: arrivingTripData.third_party.name,
              phone_e164: arrivingTripData.third_party.phone_e164,
            }
            : undefined,
        },
      };

      setActiveTrip(activeTrip);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      void offerAlarmService.stop();
      void driverOverlay.hideOfferOverlay();
      void dismissOfferNotificationsSafely();
      clearAllOffers();
    } catch (error: any) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      Alert.alert('Aviso', error.message);
      void offerAlarmService.stop();
      void driverOverlay.hideOfferOverlay();
      void dismissOfferNotificationsSafely();
      clearOffer();
    } finally {
      setIsAccepting(false);
    }
  };

  const handleReject = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    void offerAlarmService.stop();
    void driverOverlay.hideOfferOverlay();
    void dismissOfferNotificationsSafely();
    clearOffer();
  };

  // --- MODE 1: TRIP OFFER DOCKED LIQUID GLASS PANEL ---
  if (currentOffer) {
    return (
      <TripOfferCard
        offer={currentOffer}
        queueCount={offerQueue.length}
        onAccept={handleAccept}
        onReject={handleReject}
        isAccepting={isAccepting}
        onHeightChange={onHeightChange}
        bottomInset={insets.bottom}
      />
    );
  }

  // --- MODE 2: SEARCHING / OFFLINE STATUS DOCK ---
  return (
    <View
      onLayout={(e) => onHeightChange?.(e.nativeEvent.layout.height)}
      key="connection-bottom-bar"
      className="absolute bottom-0 left-0 right-0 z-50 px-3"
      style={{ paddingBottom: Math.max(insets.bottom, 14) }}
    >
      <MineralSurface
        tone="sheet"
        accent={isAvailable && !isSuspended ? 'gold' : 'rhodium'}
        className="w-full rounded-[28px]"
      >
        <View className="w-full px-5 py-4">
          {/* Compact Single-Row Cockpit Dock */}
          <View className="flex-row items-center justify-between gap-3">
            <View className="flex-1">
              <View className="flex-row items-center">
                <View className="w-4 h-4 items-center justify-center mr-2 relative">
                  {isAvailable && (
                    <Animated.View
                      style={[
                        liveDotHaloStyle,
                        {
                          position: 'absolute',
                          width: 10,
                          height: 10,
                          borderRadius: 5,
                          backgroundColor: isSuspended
                            ? 'rgba(223, 190, 106, 0.55)'
                            : 'rgba(52, 211, 153, 0.55)',
                        },
                      ]}
                    />
                  )}
                  <View
                    className={`w-2.5 h-2.5 rounded-full ${
                      isAvailable
                        ? isSuspended
                          ? 'bg-gold'
                          : 'bg-success'
                        : 'bg-ash-muted'
                    }`}
                  />
                </View>

                <Text
                  className="text-platinum font-display text-[20px] leading-tight"
                  numberOfLines={1}
                >
                  {isAvailable ? (isSuspended ? 'En pausa' : 'En línea') : 'Desconectado'}
                </Text>
              </View>

              <Text
                className="text-ash font-montserrat text-xs mt-1 ml-6"
                numberOfLines={1}
              >
                {isAvailable
                  ? isSuspended
                    ? 'Pausa temporal por cancelaciones'
                    : 'Buscando solicitudes cerca tuyo'
                  : isDebtBlocked
                    ? 'Cuenta pausada por deuda pendiente'
                    : isRestLocked
                      ? 'Descanso obligatorio en curso'
                      : 'Conectate para recibir viajes'}
              </Text>
            </View>

            {/* Tactile Pill CTA */}
            <TouchableOpacity
              activeOpacity={0.85}
              accessibilityRole="button"
              accessibilityLabel={
                isAvailable ? 'Desconectarse del servicio' : 'Conectarse para recibir viajes'
              }
              hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
              onPress={() => {
                void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                if (!isAvailable && isDebtBlocked) {
                  void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
                  openDebtBlockModal();
                  return;
                }
                if (!isAvailable && isRestLocked) {
                  void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
                  Alert.alert(
                    'Descanso obligatorio activo',
                    restUntilFormatted
                      ? `Alcanzaste el límite de 12 h de conducción (Ordenanza N° 13.549). Podrás volver a conectarte a partir de las ${restUntilFormatted} (faltan ${formatDrivingDuration(restRemainingSeconds)}).`
                      : 'Alcanzaste el límite diario de 12 h de conducción. Cumplí el descanso obligatorio de 6 horas para volver a conectarte.'
                  );
                  return;
                }
                if (!isAvailable && isComplianceBlocked) {
                  void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
                  setIsDocBlockModalVisible(true);
                  return;
                }
                if (!isAvailable && !hasAcceptedCurrentTerms()) {
                  void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
                  setIsTermsModalVisible(true);
                  return;
                }
                if (!isAvailable && isSuspended) {
                  Alert.alert(
                    'Despacho Pausado',
                    'Estarás en línea, pero no recibirás ofertas hasta que expire la pausa de 15 minutos.'
                  );
                }
                onToggleAvailability(!isAvailable);
              }}
              className={`h-12 px-6 rounded-full items-center justify-center relative overflow-hidden ${
                isAvailable
                  ? 'bg-field border border-danger/50'
                  : isDebtBlocked
                    ? 'bg-danger-surface border border-danger/50'
                    : isRestLocked
                      ? 'bg-field border border-gold/45'
                      : 'bg-gold'
              }`}
            >
              {!isAvailable && !isRestLocked && !isDebtBlocked && <VisualGradient tone="electrum" />}
              <Text
                className={`font-montserrat-bold text-sm ${
                  isAvailable || isDebtBlocked
                    ? 'text-danger'
                    : isRestLocked
                      ? 'text-gold'
                      : 'text-obsidian'
                }`}
              >
                {isAvailable
                  ? 'Desconectar'
                  : isDebtBlocked
                    ? 'Pausada'
                    : isRestLocked
                      ? 'Descanso'
                      : 'Conectar'}
              </Text>
            </TouchableOpacity>
          </View>

          {/* Indicador minimalista de jornada de conducción (Ordenanza N° 13.549: 12h máx / 6h descanso) */}
          {drivingTime && (
            <View className="mt-3.5 pt-3 border-t border-charcoal/50">
              <View className="flex-row items-center justify-between">
                <Text
                  className={`font-montserrat text-xs ${
                    isRestLocked || isDrivingLowRemaining ? 'text-gold' : 'text-ash'
                  }`}
                  style={{ fontVariant: ['tabular-nums'] }}
                >
                  {isRestLocked
                    ? `Descanso · hasta las ${restUntilFormatted}`
                    : `Jornada ${formatDrivingDuration(drivingTime.accumulatedSeconds)} / ${formatDrivingDuration(drivingTime.maxSeconds)}`}
                </Text>
                <Text
                  className={`font-montserrat-medium text-xs ${
                    isRestLocked || isDrivingLowRemaining ? 'text-gold' : 'text-ash'
                  }`}
                  style={{ fontVariant: ['tabular-nums'] }}
                >
                  {isRestLocked
                    ? `Faltan ${formatDrivingDuration(restRemainingSeconds)}`
                    : `Restan ${formatDrivingDuration(drivingTime.remainingSeconds)}`}
                </Text>
              </View>
              {drivingProgressPercent > 0 && (
                <View className="w-full h-[2px] rounded-full bg-charcoal overflow-hidden mt-2">
                  <View
                    className={`h-full rounded-full ${
                      isRestLocked || isDrivingLowRemaining ? 'bg-danger' : 'bg-gold'
                    }`}
                    style={{ width: `${isRestLocked ? 100 : drivingProgressPercent}%` }}
                  />
                </View>
              )}
            </View>
          )}
        </View>
      </MineralSurface>

      {/* Modal bloqueante por documentación vencida */}
      <DocumentExpirationBlockModal
        visible={isDocBlockModalVisible && isComplianceBlocked}
        onClose={() => setIsDocBlockModalVisible(false)}
      />

      {/* Modal de aceptación obligatoria de Términos y Condiciones */}
      <TermsAcceptanceModal
        visible={isTermsModalVisible}
        onClose={() => setIsTermsModalVisible(false)}
        onAccepted={() => onToggleAvailability(true)}
      />
    </View>
  );
};
