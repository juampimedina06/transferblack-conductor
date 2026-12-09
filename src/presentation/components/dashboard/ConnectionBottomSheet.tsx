import { Ionicons } from '@expo/vector-icons';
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
import { DocumentExpirationBlockModal } from '../compliance/DocumentExpirationBlockModal';
import { TermsAcceptanceModal } from '../legal/TermsAcceptanceModal';
import { TripOfferCard } from '../trip/TripOfferCard';
import { MineralSurface } from '../ui/MineralSurface';
import { VisualGradient } from '../ui/VisualGradient';
import { THEME_COLORS } from '../../../core/constants/theme';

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

  const isComplianceBlocked = isComplianceBlockingOnline(compliance, documents);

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

  const radarWave1Style = useAnimatedStyle(() => ({
    transform: [{ scale: interpolate(pulseAnim.value, [0, 1], [1, 2.2]) }],
    opacity: interpolate(pulseAnim.value, [0, 0.7, 1], [0.8, 0.3, 0]),
  }));

  const radarWave2Style = useAnimatedStyle(() => {
    const val = (pulseAnim.value + 0.5) % 1;
    return {
      transform: [{ scale: interpolate(val, [0, 1], [1, 2.2]) }],
      opacity: interpolate(val, [0, 0.7, 1], [0.8, 0.3, 0]),
    };
  });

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

  // --- MODE 2: SEARCHING / OFFLINE STATUS CARD ---
  return (
    <View
      onLayout={(e) => onHeightChange?.(e.nativeEvent.layout.height)}
      key="connection-bottom-bar"
      className="absolute bottom-0 left-0 right-0 z-50 px-3"
      style={{ paddingBottom: Math.max(insets.bottom, 14) }}
    >
      <MineralSurface tone="sheet" accent="gold" className="w-full rounded-[28px]">
        <View className="w-full px-5 pt-5 pb-4">
          {/* Top Status Row */}
          <View className="flex-row items-center">
            {isAvailable ? (
              <View key="radar-active" className="w-14 h-14 items-center justify-center mr-4 relative">
                <Animated.View
                  style={[
                    radarWave1Style,
                    {
                      position: 'absolute',
                      width: 38,
                      height: 38,
                      borderRadius: 19,
                      backgroundColor: isSuspended
                        ? 'rgba(223, 190, 106, 0.35)'
                        : 'rgba(52, 211, 153, 0.35)',
                    },
                  ]}
                />
                <Animated.View
                  style={[
                    radarWave2Style,
                    {
                      position: 'absolute',
                      width: 38,
                      height: 38,
                      borderRadius: 19,
                      backgroundColor: isSuspended
                        ? 'rgba(223, 190, 106, 0.22)'
                        : 'rgba(52, 211, 153, 0.22)',
                    },
                  ]}
                />
                <View
                  className={`w-12 h-12 rounded-2xl items-center justify-center border ${
                    isSuspended
                      ? 'bg-field border-gold/50'
                      : 'bg-field border-success/50'
                  }`}
                >
                  <Ionicons
                    name="radio"
                    size={20}
                    color={isSuspended ? THEME_COLORS.gold : THEME_COLORS.success}
                  />
                </View>
              </View>
            ) : (
              <View
                key="radar-inactive"
                className="w-14 h-14 rounded-2xl bg-field border border-charcoal items-center justify-center mr-4"
              >
                <Ionicons name="car-outline" size={24} color={THEME_COLORS.gold} />
              </View>
            )}

            <View className="flex-1">
              <Text
                className={`font-montserrat-semibold text-[11px] uppercase tracking-[1.4px] mb-0.5 ${
                  isAvailable
                    ? isSuspended
                      ? 'text-gold'
                      : 'text-success'
                    : 'text-gold'
                }`}
              >
                {isAvailable
                  ? isSuspended
                    ? 'DESPACHO EN PAUSA'
                    : 'RADAR EJECUTIVO ACTIVO'
                  : 'CENTRAL TRANSFERBLACK'}
              </Text>
              <Text className="text-platinum font-display text-[22px] leading-tight">
                {isAvailable ? (isSuspended ? 'En línea (Pausado)' : 'En línea') : 'Desconectado'}
              </Text>
              <Text className="text-ash font-montserrat text-[13px] mt-0.5" numberOfLines={1}>
                {isAvailable
                  ? isSuspended
                    ? 'Despacho pausado por cancelaciones.'
                    : 'Prioridad activa para solicitudes VIP.'
                  : 'Conectate para recibir viajes exclusivos.'}
              </Text>
            </View>
          </View>

          {/* Primary Pill Action Button */}
          <TouchableOpacity
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityLabel={isAvailable ? 'Desconectarse del servicio' : 'Conectarse para recibir viajes'}
            hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
            onPress={() => {
              void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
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
            className={`mt-5 h-14 w-full rounded-full flex-row items-center justify-center relative overflow-hidden ${
              isAvailable
                ? 'bg-danger/15 border border-danger/45'
                : isRestLocked
                  ? 'bg-gold/15 border border-gold/45'
                  : 'bg-gold'
            }`}
          >
            {!isAvailable && !isRestLocked && <VisualGradient tone="electrum" />}
            <Ionicons
              name={isRestLocked && !isAvailable ? 'moon-outline' : 'power'}
              size={19}
              color={
                isAvailable
                  ? THEME_COLORS.danger
                  : isRestLocked
                    ? THEME_COLORS.gold
                    : THEME_COLORS.obsidian
              }
              style={{ marginRight: 8 }}
            />
            <Text
              className={`font-montserrat-bold text-base ${
                isAvailable
                  ? 'text-danger'
                  : isRestLocked
                    ? 'text-gold'
                    : 'text-obsidian'
              }`}
            >
              {isAvailable ? 'Desconectar' : isRestLocked ? 'Descanso obligatorio' : 'Conectar'}
            </Text>
          </TouchableOpacity>

          {/* Indicador minimalista de jornada de conducción (Ordenanza N° 13.549: 12h máx / 6h descanso) */}
          {drivingTime && (
            <View className="mt-4">
              <View className="flex-row items-center justify-between">
                <Text
                  className={`font-montserrat text-xs ${
                    isRestLocked || isDrivingLowRemaining ? 'text-gold' : 'text-ash'
                  }`}
                  style={{ fontVariant: ['tabular-nums'] }}
                >
                  {isRestLocked
                    ? `Descanso obligatorio · hasta las ${restUntilFormatted}`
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
