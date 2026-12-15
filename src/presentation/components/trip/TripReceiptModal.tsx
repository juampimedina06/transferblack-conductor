import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Pressable,
  Modal,
  ActivityIndicator,
  Alert,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Switch,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import {
  Trip,
  getPassengerAvatarUrl,
  getPaymentMethodInfo,
} from '../../../core/trip/interface/trip.interface';
import { THEME_COLORS } from '../../../core/constants/theme';
import { useDriverTripStore } from '../../trip/store/useDriverTripStore';
import { useWalletStore } from '../../wallet/store/useWalletStore';
import { useSafetyStore } from '../../safety/store/useSafetyStore';
import { useRecentReportableTripsStore } from '../../safety/store/useRecentReportableTripsStore';
import { useActivityFeedStore } from '../../notifications/store/useActivityFeedStore';
import { showBannerNotification } from '../../notifications/store/useBannerNotificationStore';
import { ratePassenger } from '../../../core/trip/actions/trip.actions';
import { ProfileAvatarImage } from '../profile/ProfileAvatarImage';
import { MetallicDivider } from '../ui/MetallicDivider';
import { ReportDangerZoneModal } from '../safety/ReportDangerZoneModal';
import { IncidentReportModal } from './IncidentReportModal';

type SettledTrip = Trip & {
  tolls_amount?: number | string | null;
  commission?: number | string | null;
  platform_fee?: number | string | null;
};

interface PaymentVisualTheme {
  cardBgClass: string;
  cardBorderClass: string;
  pillBgClass: string;
  pillBorderClass: string;
  accentColor: string;
  accentTextClass: string;
  topLabel: string;
  pillLabel: string;
  pillIcon: 'cash-outline' | 'card-outline' | 'wallet-outline' | 'business-outline';
  defaultHelperText: string;
}

const getPaymentVisualTheme = (method?: string | null): PaymentVisualTheme => {
  const m = method?.toLowerCase().trim() || '';

  if (m === 'cash' || m === 'efectivo') {
    return {
      cardBgClass: 'bg-[#0B2A1C]',
      cardBorderClass: 'border-[#185C3A]',
      pillBgClass: 'bg-[#0F3825]',
      pillBorderClass: 'border-[#1F7A4D]',
      accentColor: '#2EE68F',
      accentTextClass: 'text-[#2EE68F]',
      topLabel: 'COBRÁ AL PASAJERO',
      pillLabel: 'EN EFECTIVO',
      pillIcon: 'cash-outline',
      defaultHelperText: 'Cobrá este importe antes de que descienda el pasajero.',
    };
  }

  if (m === 'mercado_pago' || m === 'mercadopago' || m === 'mp') {
    return {
      cardBgClass: 'bg-[#082438]',
      cardBorderClass: 'border-[#0284C7]/60',
      pillBgClass: 'bg-[#0C3450]',
      pillBorderClass: 'border-[#38BDF8]/45',
      accentColor: '#38BDF8',
      accentTextClass: 'text-[#38BDF8]',
      topLabel: 'YA PAGADO · NO COBRAR',
      pillLabel: 'MERCADO PAGO',
      pillIcon: 'card-outline',
      defaultHelperText: 'Pago acreditado por Mercado Pago. No cobres al pasajero.',
    };
  }

  if (m === 'wallet' || m === 'billetera') {
    return {
      cardBgClass: 'bg-[#1B1638]',
      cardBorderClass: 'border-[#6D4AFF]/50',
      pillBgClass: 'bg-[#261E4D]',
      pillBorderClass: 'border-[#A78BFA]/45',
      accentColor: '#A78BFA',
      accentTextClass: 'text-[#A78BFA]',
      topLabel: 'YA PAGADO · NO COBRAR',
      pillLabel: 'BILLETERA APP',
      pillIcon: 'wallet-outline',
      defaultHelperText: 'Pago acreditado desde el saldo de la app. No cobres al pasajero.',
    };
  }

  if (m === 'voucher' || m === 'corporate_voucher' || m === 'corporate' || m === 'corporativo') {
    return {
      cardBgClass: 'bg-[#241C0C]',
      cardBorderClass: 'border-[#7A5E24]',
      pillBgClass: 'bg-[#332710]',
      pillBorderClass: 'border-gold/45',
      accentColor: THEME_COLORS.gold,
      accentTextClass: 'text-gold',
      topLabel: 'CUENTA CORPORATIVA · NO COBRAR',
      pillLabel: m.includes('voucher') ? 'VOUCHER CORPORATIVO' : 'CORPORATIVO',
      pillIcon: 'business-outline',
      defaultHelperText: 'Servicio cubierto por cuenta corporativa. No cobres al pasajero.',
    };
  }

  return {
    cardBgClass: 'bg-[#0B1F3A]',
    cardBorderClass: 'border-[#1D4E89]',
    pillBgClass: 'bg-[#102B4F]',
    pillBorderClass: 'border-[#60A5FA]/45',
    accentColor: '#60A5FA',
    accentTextClass: 'text-[#60A5FA]',
    topLabel: 'YA PAGADO · NO COBRAR',
    pillLabel: 'CON TARJETA',
    pillIcon: 'card-outline',
    defaultHelperText: 'Pago acreditado con tarjeta. No cobres al pasajero.',
  };
};

const toFiniteNumber = (value: unknown): number | null => {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : null;
  }
  if (typeof value === 'string' && value.trim().length > 0) {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
};

interface TripReceiptModalProps {
  trip: Trip;
  visible: boolean;
}

export const TripReceiptModal = ({ trip, visible }: TripReceiptModalProps) => {
  const [rating, setRating] = useState<number>(5);
  const [comment, setComment] = useState<string>('');
  const [blockPassenger, setBlockPassenger] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isIncidentModalVisible, setIsIncidentModalVisible] = useState(false);
  const [isDangerZoneModalVisible, setIsDangerZoneModalVisible] = useState(false);
  const [activeStep, setActiveStep] = useState<'receipt' | 'rating'>('receipt');

  const recordReportableTrip = useRecentReportableTripsStore((s) => s.recordTrip);

  useEffect(() => {
    if (!visible || !trip?.id) return;
    recordReportableTrip({
      id: trip.id,
      publicCode: trip.public_code || trip.id.slice(0, 8),
      pickup:
        trip.pickup?.latitude != null && trip.pickup?.longitude != null
          ? {
              address: trip.pickup.address || 'Origen',
              latitude: trip.pickup.latitude,
              longitude: trip.pickup.longitude,
            }
          : null,
      dropoff:
        trip.dropoff?.latitude != null && trip.dropoff?.longitude != null
          ? {
              address: trip.dropoff.address || 'Destino',
              latitude: trip.dropoff.latitude,
              longitude: trip.dropoff.longitude,
            }
          : null,
      closedAt: trip.finished_at || new Date().toISOString(),
    });
  }, [
    recordReportableTrip,
    trip?.dropoff?.address,
    trip?.dropoff?.latitude,
    trip?.dropoff?.longitude,
    trip?.finished_at,
    trip?.id,
    trip?.pickup?.address,
    trip?.pickup?.latitude,
    trip?.pickup?.longitude,
    trip?.public_code,
    visible,
  ]);

  const rawThirdPartyName =
    trip?.thirdPartyName || trip?.third_party?.name || trip?.chat?.third_party?.name;
  const isThirdParty = Boolean(rawThirdPartyName || trip?.chat?.is_third_party_trip);
  const passengerName =
    isThirdParty && rawThirdPartyName
      ? `${rawThirdPartyName} (Tercero)`
      : trip?.passenger?.fullName || 'Pasajero';

  const passengerFirstName =
    (isThirdParty && rawThirdPartyName
      ? rawThirdPartyName.trim().split(/\s+/)[0]
      : trip?.passenger?.firstName?.trim() ||
        trip?.passenger?.fullName?.trim().split(/\s+/)[0]) || 'tu pasajero';

  // Payment method info & visual theme
  const paymentInfo = getPaymentMethodInfo(trip?.payment_method);
  const isCash = paymentInfo.isCash;
  const paymentTheme = getPaymentVisualTheme(trip?.payment_method);

  // Tolls and extras declared by driver
  const tollsAmount = useDriverTripStore((s) => s.getTripExtrasTotal());
  const tripExtras = useDriverTripStore((s) => s.tripExtras);
  const settledTrip = trip as SettledTrip;

  // Calculate fees safely & transparently (prioritizing authoritative backend settlement values)
  const finalFareNum = toFiniteNumber(trip?.final_fare);
  const estimatedFareNum = toFiniteNumber(trip?.estimated_fare);
  const hasFinalFare = finalFareNum !== null && finalFareNum > 0;
  const rawFare = Math.max(0, hasFinalFare ? finalFareNum : (estimatedFareNum ?? 0));

  const backendTollsNum = toFiniteNumber(settledTrip?.tolls_amount);
  const hasBackendTolls = backendTollsNum !== null;
  const displayTollsAmount = hasBackendTolls ? Math.max(0, backendTollsNum) : tollsAmount;

  // Deuda de cancelación previa que el conductor debe sumar al cobro en efectivo
  const debtChargedAmount = Math.max(0, toFiniteNumber(trip?.debt_charged_amount) ?? 0);

  // Si el backend liquida tolls_amount explícitamente dentro de final_fare, descontarlo para mostrar la tarifa base;
  // si el backend aún no liquida tolls_amount en final_fare, sumar los peajes declarados por el conductor.
  const serviceBaseFare =
    hasFinalFare && hasBackendTolls ? Math.max(0, rawFare - displayTollsAmount) : rawFare;
  const totalServiceWithTolls = serviceBaseFare + displayTollsAmount;
  const totalAmountToCollect = totalServiceWithTolls + (isCash ? debtChargedAmount : 0);

  const backendCommissionNum =
    toFiniteNumber(settledTrip?.commission) ?? toFiniteNumber(settledTrip?.platform_fee);
  const hasBackendEarnings =
    typeof trip?.driver_earnings === 'number' && Number.isFinite(trip.driver_earnings);

  let commission: number;
  let netEarnings: number;

  if (backendCommissionNum !== null) {
    commission = Math.max(0, backendCommissionNum);
    netEarnings = hasBackendEarnings
      ? Math.max(0, trip.driver_earnings as number)
      : Math.max(0, serviceBaseFare - commission) + displayTollsAmount;
  } else if (hasBackendEarnings) {
    const rawBackendNet = Math.max(0, trip.driver_earnings as number);
    netEarnings = hasBackendTolls ? rawBackendNet : rawBackendNet + displayTollsAmount;
    const netWithoutTolls = Math.max(0, netEarnings - displayTollsAmount);
    commission = Math.max(0, serviceBaseFare - netWithoutTolls);
  } else {
    commission = Math.max(0, Math.round(serviceBaseFare * 0.2));
    netEarnings = Math.max(0, serviceBaseFare - commission) + displayTollsAmount;
  }

  const derivedCommissionPct =
    serviceBaseFare > 0 ? Math.round((commission / serviceBaseFare) * 100) : 0;
  const commissionLabel =
    backendCommissionNum !== null || hasBackendEarnings
      ? `Comisión de plataforma (${derivedCommissionPct}%)`
      : 'Comisión de plataforma (20%)';

  const heroHelperText = isCash
    ? displayTollsAmount > 0 && debtChargedAmount > 0
      ? `Incluye $${displayTollsAmount.toLocaleString('es-AR', { minimumFractionDigits: 0 })} en peajes/extras y $${debtChargedAmount.toLocaleString('es-AR', { minimumFractionDigits: 0 })} de un saldo pendiente anterior.`
      : debtChargedAmount > 0
        ? `Incluye $${debtChargedAmount.toLocaleString('es-AR', { minimumFractionDigits: 0 })} de un saldo pendiente anterior.`
        : displayTollsAmount > 0
          ? `Incluye $${displayTollsAmount.toLocaleString('es-AR', { minimumFractionDigits: 0 })} en peajes y extras declarados.`
          : paymentTheme.defaultHelperText
    : paymentTheme.defaultHelperText;

  const finishAndClose = () => {
    if (trip?.id && netEarnings > 0) {
      useActivityFeedStore.getState().pushLocalActivity({
        id: `local-payment-${trip.id}`,
        category: 'payments',
        type: 'payment_credited',
        title: `$${Math.round(netEarnings).toLocaleString('es-AR')}`,
        body: isCash
          ? `Viaje cobrado en efectivo · ${passengerName}`
          : `Ya está en tu saldo · ${passengerName}`,
        metadata: {
          tripId: trip.id,
          amount: Math.round(netEarnings),
          currency: 'ARS',
        },
      });
      if (!isCash) {
        showBannerNotification({
          type: 'payment',
          title: `$${Math.round(netEarnings).toLocaleString('es-AR')}`,
          message: 'acreditados en tu saldo',
          durationMs: 3600,
        });
      }
    }
    useWalletStore.getState().fetchSummary().catch(() => {});
    useDriverTripStore.getState().clearTripExtras();
    useDriverTripStore.getState().setActiveTrip(null);
  };

  const handleContinueToRating = () => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    useWalletStore.getState().fetchSummary().catch(() => {});
    setActiveStep('rating');
  };

  const handleSkipRating = () => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    finishAndClose();
  };

  const handleRatingChange = (newRating: number) => {
    void Haptics.selectionAsync();
    setRating(newRating);
    if (newRating <= 2) {
      setBlockPassenger(true);
    }
  };

  const handleConfirm = async () => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setSubmitError(null);
    if (!trip?.id) {
      finishAndClose();
      return;
    }

    try {
      setIsSubmitting(true);
      await ratePassenger(trip.id, {
        rating,
        ...(comment.trim() ? { comment: comment.trim() } : {}),
        block_matching: blockPassenger,
      });

      const passengerId =
        trip?.chat?.passenger_user_id ||
        (trip as { passenger_id?: string })?.passenger_id ||
        trip?.passenger?.phone ||
        trip?.id;
      if (blockPassenger && passengerId) {
        useSafetyStore.getState().blockPassenger({
          passengerId,
          passengerName,
          blockedAt: new Date().toISOString(),
          reason: comment.trim() || 'Calificación baja y bloqueo solicitado por el conductor',
          tripId: trip.id,
        });
      }

      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      finishAndClose();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error al calificar al pasajero';
      if (
        msg.includes('ya fue calificado') ||
        msg.includes('NO_PASSENGER') ||
        msg.includes('RATING_ALREADY_EXISTS')
      ) {
        finishAndClose();
        return;
      }

      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      setSubmitError(msg);
      Alert.alert(
        'No se pudo enviar la calificación',
        `${msg}. ¿Querés reintentar o volver al inicio?`,
        [
          { text: 'Omitir y continuar', style: 'cancel', onPress: finishAndClose },
          { text: 'Reintentar', onPress: handleConfirm },
        ]
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const passengerInitial = (rawThirdPartyName || trip?.passenger?.fullName || 'P')
    .charAt(0)
    .toUpperCase();

  const routeSummary = [
    passengerName,
    trip?.pickup?.address && trip?.dropoff?.address
      ? `${trip.pickup.address} → ${trip.dropoff.address}`
      : trip?.dropoff?.address || trip?.pickup?.address,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <Modal
      visible={visible}
      animationType="fade"
      transparent={true}
      statusBarTranslucent
      onRequestClose={activeStep === 'rating' ? handleSkipRating : handleContinueToRating}
    >
      {activeStep === 'receipt' ? (
        <SafeAreaView className="flex-1 bg-[#08080A]">
          <ScrollView
            contentContainerStyle={{
              flexGrow: 1,
              paddingHorizontal: 22,
              paddingTop: 20,
              paddingBottom: 20,
            }}
            showsVerticalScrollIndicator={false}
          >
            {/* Header */}
            <View className="items-center mb-6 mt-2">
              <View className="w-14 h-14 rounded-full bg-[#1C1B22] items-center justify-center mb-4">
                <Ionicons name="checkmark" size={24} color={THEME_COLORS.gold} />
              </View>
              <Text className="text-platinum font-display text-[25px] tracking-tight text-center">
                Viaje completado
              </Text>
            </View>

            {/* Tarjeta principal adaptada al color del método de pago */}
            <View
              className={`w-full rounded-[24px] px-6 py-6 mb-7 items-center border ${paymentTheme.cardBgClass} ${paymentTheme.cardBorderClass}`}
            >
              <Text
                className={`font-montserrat-bold text-[11px] uppercase tracking-[1.4px] text-center ${paymentTheme.accentTextClass}`}
              >
                {paymentTheme.topLabel}
              </Text>

              <Text
                className="text-platinum font-display text-[48px] leading-[56px] text-center mt-2 mb-2.5 tracking-tight"
                style={{ fontVariant: ['tabular-nums'] }}
                numberOfLines={1}
                adjustsFontSizeToFit
              >
                ${totalAmountToCollect.toLocaleString('es-AR', { minimumFractionDigits: 0 })}
              </Text>

              <View
                className={`flex-row items-center gap-1.5 px-4 py-1.5 rounded-full border ${paymentTheme.pillBgClass} ${paymentTheme.pillBorderClass}`}
              >
                <Ionicons
                  name={paymentTheme.pillIcon}
                  size={13}
                  color={paymentTheme.accentColor}
                />
                <Text
                  className={`font-montserrat-bold text-[11px] uppercase tracking-[1px] ${paymentTheme.accentTextClass}`}
                >
                  {paymentTheme.pillLabel}
                </Text>
              </View>

              <Text
                className="text-platinum/85 font-montserrat text-[13px] text-center leading-5 mt-4"
                style={{ fontVariant: ['tabular-nums'] }}
              >
                {heroHelperText}
              </Text>
            </View>

            {/* Desglose plano sin cajas anidadas */}
            <View className="w-full">
              <View className="flex-row items-baseline justify-between">
                <Text className="text-platinum font-montserrat-bold text-[15px]">
                  Tu ganancia
                </Text>
                <Text
                  className="text-gold font-display text-[24px] tracking-tight"
                  style={{ fontVariant: ['tabular-nums'] }}
                >
                  ${netEarnings.toLocaleString('es-AR', { minimumFractionDigits: 0 })}
                </Text>
              </View>

              <MetallicDivider tone="gold" className="my-4" />

              <View className="flex-row justify-between items-center py-3.5 border-b border-white/10">
                <Text className="text-ash font-montserrat text-[14px]">Tarifa del servicio</Text>
                <Text
                  className="text-platinum font-montserrat-semibold text-[14px]"
                  style={{ fontVariant: ['tabular-nums'] }}
                >
                  ${serviceBaseFare.toLocaleString('es-AR', { minimumFractionDigits: 0 })}
                </Text>
              </View>

              {displayTollsAmount > 0 && (
                <View className="py-3.5 border-b border-white/10 gap-1.5">
                  <View className="flex-row justify-between items-center">
                    <Text className="text-ash font-montserrat text-[14px]">Peajes y extras</Text>
                    <Text
                      className="text-gold font-montserrat-semibold text-[14px]"
                      style={{ fontVariant: ['tabular-nums'] }}
                    >
                      +${displayTollsAmount.toLocaleString('es-AR', { minimumFractionDigits: 0 })}
                    </Text>
                  </View>
                  {tripExtras.map((item) => (
                    <View key={item.id} className="flex-row justify-between items-center pl-3">
                      <Text className="text-ash/80 font-montserrat text-[12px]">
                        · {item.notes || item.label}
                      </Text>
                      <Text
                        className="text-platinum/80 font-montserrat text-[12px]"
                        style={{ fontVariant: ['tabular-nums'] }}
                      >
                        +${item.amount.toLocaleString('es-AR', { minimumFractionDigits: 0 })}
                      </Text>
                    </View>
                  ))}
                </View>
              )}

              {debtChargedAmount > 0 && (
                <View className="flex-row justify-between items-center py-3.5 border-b border-white/10">
                  <Text className="text-ash font-montserrat text-[14px] flex-1 pr-3">
                    Saldo pendiente anterior
                  </Text>
                  <Text
                    className="text-[#F5B942] font-montserrat-semibold text-[14px]"
                    style={{ fontVariant: ['tabular-nums'] }}
                  >
                    +${debtChargedAmount.toLocaleString('es-AR', { minimumFractionDigits: 0 })}
                  </Text>
                </View>
              )}

              <View className="flex-row justify-between items-center py-3.5">
                <Text className="text-ash font-montserrat text-[14px] flex-1 pr-3">
                  {commissionLabel}
                </Text>
                <Text
                  className="text-[#F06464] font-montserrat-semibold text-[14px]"
                  style={{ fontVariant: ['tabular-nums'] }}
                >
                  -${commission.toLocaleString('es-AR', { minimumFractionDigits: 0 })}
                </Text>
              </View>
            </View>

            {/* Footer metadata + CTA */}
            <View className="w-full mt-auto pt-8">
              {(routeSummary || trip?.public_code) && (
                <View className="mb-5">
                  {routeSummary ? (
                    <Text
                      numberOfLines={2}
                      className="text-ash/90 font-montserrat text-[12px] leading-5"
                    >
                      {routeSummary}
                    </Text>
                  ) : null}
                  {trip?.public_code ? (
                    <Text className="text-ash/70 font-montserrat text-[12px] mt-0.5">
                      #{trip.public_code}
                    </Text>
                  ) : null}
                </View>
              )}

              <TouchableOpacity
                onPress={handleContinueToRating}
                activeOpacity={0.9}
                className="w-full h-14 rounded-full items-center justify-center bg-[#DFBE73]"
                accessibilityRole="button"
                accessibilityLabel="Continuar a calificar al pasajero"
              >
                <Text className="font-montserrat-bold text-[15px] text-[#08080A]">
                  Continuar a calificar
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => {
                  void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  setIsDangerZoneModalVisible(true);
                }}
                activeOpacity={0.8}
                className="w-full h-12 rounded-full items-center justify-center flex-row gap-2 mt-3 bg-danger/10 border border-danger/35"
                accessibilityRole="button"
                accessibilityLabel="Reportar zona peligrosa en este viaje"
              >
                <Ionicons name="warning-outline" size={16} color="#EF4444" />
                <Text className="font-montserrat-semibold text-[13px] text-danger">
                  Reportar zona peligrosa
                </Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        </SafeAreaView>
      ) : (
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          className="flex-1 justify-end bg-black/60"
        >
          {/* Área superior translúcida: permite ver el inicio atrás y omitir con un toque */}
          <Pressable
            onPress={handleSkipRating}
            className="flex-1"
            accessibilityRole="button"
            accessibilityLabel="Omitir calificación y volver al inicio"
          />

          {/* Bottom sheet estilo Uber */}
          <View className="bg-[#16151B] rounded-t-[28px] border-t border-white/10 max-h-[88%]">
            <ScrollView
              bounces={false}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{ paddingHorizontal: 24, paddingTop: 12, paddingBottom: 28 }}
            >
              {/* Drag Handle */}
              <View className="w-10 h-1 rounded-full bg-white/20 self-center mb-5" />

              {/* Avatar + Título */}
              <View className="items-center mb-4">
                <View className="w-16 h-16 rounded-full border-[1.5px] border-[#DFBE73] bg-[#22202A] overflow-hidden items-center justify-center mb-3.5">
                  <ProfileAvatarImage
                    avatarUrl={isThirdParty ? null : getPassengerAvatarUrl(trip?.passenger)}
                    initials={passengerInitial}
                    initialsClassName="text-[#DFBE73] font-display text-xl"
                    fallbackContainerClassName="w-full h-full items-center justify-center bg-[#22202A]"
                  />
                </View>

                <Text className="text-platinum font-display text-[22px] text-center tracking-tight">
                  Calificá a {passengerFirstName}
                </Text>
                <Text className="text-ash font-montserrat text-[13px] text-center mt-1">
                  ¿Cómo fue el viaje?
                </Text>
              </View>

              {/* 5 Estrellas */}
              <View className="flex-row items-center justify-center gap-2 mb-5">
                {[1, 2, 3, 4, 5].map((star) => (
                  <TouchableOpacity
                    key={star}
                    onPress={() => handleRatingChange(star)}
                    className="w-12 h-12 items-center justify-center active:scale-110"
                    accessibilityRole="button"
                    accessibilityLabel={`${star} estrellas`}
                    hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}
                  >
                    <Ionicons
                      name={rating >= star ? 'star' : 'star-outline'}
                      size={34}
                      color={rating >= star ? '#DFBE73' : '#5E5B6B'}
                    />
                  </TouchableOpacity>
                ))}
              </View>

              {/* Comentario opcional */}
              <TextInput
                value={comment}
                onChangeText={setComment}
                placeholder="Dejá un comentario (opcional)"
                placeholderTextColor="#6E6B7B"
                multiline
                maxLength={500}
                className="w-full bg-[#1C1B22] border border-white/10 rounded-2xl px-4 py-3.5 text-platinum font-montserrat text-[14px] min-h-[84px] mb-5"
                textAlignVertical="top"
              />

              {/* Error banner si falló el envío */}
              {submitError && (
                <View className="w-full bg-danger/10 border border-danger/35 rounded-xl px-3.5 py-2.5 mb-4 flex-row items-center">
                  <Ionicons name="alert-circle" size={16} color={THEME_COLORS.danger} />
                  <Text className="text-danger font-montserrat text-xs ml-2 flex-1">
                    {submitError}
                  </Text>
                </View>
              )}

              {/* Toggle No volver a emparejarme (plano, sin tarjeta anidada) */}
              <View className="flex-row items-center justify-between py-1">
                <View className="flex-1 mr-3">
                  <Text className="text-platinum font-montserrat-bold text-[14px]">
                    No volver a emparejarme
                  </Text>
                  <Text className="text-ash font-montserrat text-[12px] mt-0.5">
                    Dejás de recibir ofertas de este pasajero
                  </Text>
                </View>
                <Switch
                  value={blockPassenger}
                  onValueChange={(val) => {
                    void Haptics.selectionAsync();
                    setBlockPassenger(val);
                  }}
                  trackColor={{ false: '#2A2833', true: THEME_COLORS.danger }}
                  thumbColor={THEME_COLORS.platinum}
                />
              </View>

              <View className="h-px bg-white/10 my-4" />

              {/* Reporte de incidente plano */}
              <View className="flex-row items-center justify-between py-1">
                <Text className="text-ash font-montserrat text-[13px] flex-1 pr-3">
                  ¿Hubo agresión, suciedad o daños?
                </Text>
                <TouchableOpacity
                  onPress={() => setIsIncidentModalVisible(true)}
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                  accessibilityRole="button"
                  accessibilityLabel="Reportar incidente o pasajero conflictivo"
                >
                  <Text className="text-[#F06464] font-montserrat-bold text-[13px]">
                    Reportar
                  </Text>
                </TouchableOpacity>
              </View>

              {/* Botón principal Enviar calificación */}
              <TouchableOpacity
                onPress={handleConfirm}
                disabled={isSubmitting}
                activeOpacity={0.9}
                className="w-full h-14 rounded-full items-center justify-center bg-[#DFBE73] mt-6"
                accessibilityRole="button"
                accessibilityLabel="Enviar calificación"
              >
                {isSubmitting ? (
                  <ActivityIndicator color="#08080A" />
                ) : (
                  <Text className="font-montserrat-bold text-[15px] text-[#08080A]">
                    Enviar calificación
                  </Text>
                )}
              </TouchableOpacity>

              {/* Omitir fácilmente */}
              <TouchableOpacity
                onPress={handleSkipRating}
                disabled={isSubmitting}
                activeOpacity={0.75}
                className="w-full py-3.5 mt-1 items-center justify-center"
                accessibilityRole="button"
                accessibilityLabel="Omitir calificación por ahora"
              >
                <Text className="text-ash font-montserrat-semibold text-[14px]">
                  Omitir por ahora
                </Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      )}

      {/* Modal de reporte comunitario de zona peligrosa */}
      <ReportDangerZoneModal
        visible={isDangerZoneModalVisible}
        trip={{
          id: trip.id,
          publicCode: trip.public_code,
          pickup: trip.pickup,
          dropoff: trip.dropoff,
        }}
        onClose={() => setIsDangerZoneModalVisible(false)}
      />

      {/* Modal dedicado de reporte de incidente y daños */}
      <IncidentReportModal
        visible={isIncidentModalVisible}
        tripId={trip.id}
        passengerId={
          trip?.chat?.passenger_user_id ||
          (trip as { passenger_id?: string })?.passenger_id ||
          trip?.passenger?.phone ||
          trip?.id
        }
        passengerName={passengerName}
        onClose={() => setIsIncidentModalVisible(false)}
        onReportSuccess={() => {
          setBlockPassenger(true);
          Alert.alert(
            'Reporte Recibido',
            'El incidente fue registrado. El pasajero fue bloqueado de tu cuenta.',
            [{ text: 'Entendido' }]
          );
        }}
      />
    </Modal>
  );
};
