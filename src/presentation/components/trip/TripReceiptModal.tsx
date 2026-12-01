import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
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
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { Trip, getPaymentMethodInfo } from '../../../core/trip/interface/trip.interface';
import { THEME_COLORS } from '../../../core/constants/theme';
import { useDriverTripStore } from '../../trip/store/useDriverTripStore';
import { useWalletStore } from '../../wallet/store/useWalletStore';
import { useSafetyStore } from '../../safety/store/useSafetyStore';
import { ratePassenger } from '../../../core/trip/actions/trip.actions';
import { CircleIconButton } from '../ui/CircleIconButton';
import { VisualGradient } from '../ui/VisualGradient';
import { IncidentReportModal } from './IncidentReportModal';

type SettledTrip = Trip & {
  tolls_amount?: number | string | null;
  commission?: number | string | null;
  platform_fee?: number | string | null;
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
  const [activeStep, setActiveStep] = useState<'receipt' | 'rating'>('receipt');

  const rawThirdPartyName =
    trip?.thirdPartyName || trip?.third_party?.name || trip?.chat?.third_party?.name;
  const isThirdParty = Boolean(rawThirdPartyName || trip?.chat?.is_third_party_trip);
  const passengerName =
    isThirdParty && rawThirdPartyName
      ? `Viaja: ${rawThirdPartyName} (Tercero)`
      : trip?.passenger?.fullName || 'Pasajero';

  // Payment method info & Cash verification
  const paymentInfo = getPaymentMethodInfo(trip?.payment_method);
  const isCash = paymentInfo.isCash;

  // Tolls and extras declared by driver
  const tollsAmount = useDriverTripStore((s) => s.getTripExtrasTotal());
  const tripExtras = useDriverTripStore((s) => s.tripExtras);
  const settledTrip = trip as SettledTrip;

  // Calculate fees safely & transparently (prioritizing authoritative backend settlement values)
  const finalFareNum = toFiniteNumber(trip?.final_fare);
  const estimatedFareNum = toFiniteNumber(trip?.estimated_fare);
  const hasFinalFare = finalFareNum !== null && finalFareNum > 0;
  const baseFare = Math.max(0, hasFinalFare ? finalFareNum : (estimatedFareNum ?? 0));

  const backendTollsNum = toFiniteNumber(settledTrip?.tolls_amount);
  const displayTollsAmount = backendTollsNum !== null ? Math.max(0, backendTollsNum) : tollsAmount;

  // Evitar doble conteo de peajes cuando final_fare ya viene liquidado desde backend
  const totalAmountToCollect = hasFinalFare ? baseFare : baseFare + tollsAmount;

  const hasBackendEarnings =
    typeof trip?.driver_earnings === 'number' && Number.isFinite(trip.driver_earnings);
  const netEarnings = hasBackendEarnings
    ? Math.max(0, trip.driver_earnings as number)
    : Math.max(0, baseFare * 0.8) + (hasFinalFare ? 0 : tollsAmount);
  const commission = hasBackendEarnings
    ? Math.max(0, totalAmountToCollect - netEarnings)
    : Math.max(0, baseFare * 0.2);
  const derivedCommissionPct =
    totalAmountToCollect > 0 ? Math.round((commission / totalAmountToCollect) * 100) : 0;
  const commissionLabel = hasBackendEarnings
    ? `Comisión de plataforma (${derivedCommissionPct}%)`
    : 'Comisión de plataforma (20% sobre base)';

  const finishAndClose = () => {
    useWalletStore.getState().fetchSummary().catch(() => {});
    useDriverTripStore.getState().clearTripExtras();
    useDriverTripStore.getState().setActiveTrip(null);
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

      // Persist blocked passenger in local store if selected
      const passengerId =
        trip?.chat?.passenger_user_id ||
        (trip as any)?.passenger_id ||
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
    } catch (err: any) {
      const msg = err.message || 'Error al calificar al pasajero';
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
        `${msg}. ¿Deseas reintentar o continuar al inicio?`,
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

  return (
    <Modal visible={visible} animationType="fade" transparent={false} onRequestClose={finishAndClose}>
      <SafeAreaView className="flex-1 bg-obsidian">
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          className="flex-1"
        >
          {activeStep === 'receipt' ? (
            <ScrollView
              contentContainerStyle={{ flexGrow: 1, paddingHorizontal: 20, paddingVertical: 16 }}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              {/* Header del recibo */}
              <View className="items-center mb-5 mt-2">
                <View className="w-14 h-14 rounded-full bg-field border border-charcoal items-center justify-center mb-3">
                  <Ionicons name="checkmark" size={26} color={THEME_COLORS.gold} />
                </View>
                <Text className="text-platinum font-display text-2xl tracking-tight">
                  Viaje completado
                </Text>
                <Text className="text-ash font-montserrat text-xs mt-1">
                  Desglose transparente y cobro verificado
                </Text>
              </View>

              {/* Tarjeta principal de cobro */}
              {isCash ? (
                <View className="w-full rounded-[28px] p-6 mb-5 items-center bg-[#0E1E19] border border-success/40">
                  {/* Badge superior */}
                  <View className="px-4 py-1.5 rounded-full bg-success/10 border border-success/45 mb-4">
                    <Text className="text-success font-montserrat-bold text-[11px] uppercase tracking-[1.4px]">
                      Cobro en efectivo
                    </Text>
                  </View>

                  {/* Título de cobro */}
                  <Text className="text-success font-montserrat-bold text-[11px] uppercase tracking-[1.4px] text-center">
                    Total a cobrar al pasajero
                  </Text>

                  {/* Monto Gigante Syne */}
                  <Text
                    className="text-platinum font-display text-[46px] leading-[54px] text-center my-2 tracking-tight"
                    style={{ fontVariant: ['tabular-nums'] }}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                  >
                    ${totalAmountToCollect.toLocaleString('es-AR', { minimumFractionDigits: 0 })}
                  </Text>

                  {/* Mensaje instructivo para el conductor */}
                  <View className="bg-success/10 border border-success/30 rounded-2xl px-4 py-3.5 w-full mt-2">
                    <Text className="text-platinum font-montserrat text-[13px] text-center leading-5">
                      {displayTollsAmount > 0
                        ? `Incluye $${displayTollsAmount.toLocaleString('es-AR', { minimumFractionDigits: 0 })} en peajes y extras declarados. Cobrá el total antes de que descienda.`
                        : 'Cobrá este importe al pasajero antes de que descienda del vehículo.'}
                    </Text>
                  </View>
                </View>
              ) : (
                <View className="w-full rounded-[28px] p-6 mb-5 bg-surface border border-charcoal overflow-hidden">
                  <VisualGradient tone="surface" />
                  <View className="flex-row items-center mb-3">
                    <View className="w-12 h-12 rounded-2xl bg-field border border-charcoal items-center justify-center mr-3.5">
                      <Ionicons name="card-outline" size={24} color={THEME_COLORS.gold} />
                    </View>
                    <View className="flex-1">
                      <Text className="text-ash font-montserrat-semibold text-[11px] uppercase tracking-[1.2px]">
                        Total del servicio acreditado
                      </Text>
                      <Text
                        className="text-platinum font-display text-3xl mt-0.5"
                        style={{ fontVariant: ['tabular-nums'] }}
                      >
                        ${totalAmountToCollect.toLocaleString('es-AR', { minimumFractionDigits: 0 })}
                      </Text>
                    </View>
                  </View>
                  <Text className="text-success font-montserrat-semibold text-xs">
                    Pago electrónico acreditado. No cobrar al pasajero.
                  </Text>
                </View>
              )}

              {/* Tarjeta de desglose y ganancia neta */}
              <View className="w-full rounded-[28px] p-5 mb-6 bg-surface border border-gold/30 overflow-hidden">
                <VisualGradient tone="benefit" />

                <View className="flex-row items-center justify-between bg-field p-4 rounded-2xl border border-charcoal">
                  <View className="flex-1 mr-3">
                    <Text className="text-ash font-montserrat-semibold text-[11px] tracking-[1.2px] uppercase">
                      Ganancia neta
                    </Text>
                    <Text className="text-ash font-montserrat text-xs mt-0.5">
                      Acreditada en tu saldo
                    </Text>
                  </View>
                  <Text
                    className="text-gold font-display text-2xl"
                    style={{ fontVariant: ['tabular-nums'] }}
                  >
                    ${netEarnings.toLocaleString('es-AR', { minimumFractionDigits: 0 })}
                  </Text>
                </View>

                {/* Divisor dorado con degradé */}
                <View className="w-full h-[2px] my-4">
                  <Svg width="100%" height="2">
                    <Defs>
                      <LinearGradient id="receipt-gold-divider" x1="0%" y1="0%" x2="100%" y2="0%">
                        <Stop offset="0%" stopColor={THEME_COLORS.gold} stopOpacity="0" />
                        <Stop offset="50%" stopColor="#F3E5AB" stopOpacity="0.9" />
                        <Stop offset="100%" stopColor={THEME_COLORS.gold} stopOpacity="0" />
                      </LinearGradient>
                    </Defs>
                    <Rect width="100%" height="2" fill="url(#receipt-gold-divider)" />
                  </Svg>
                </View>

                {/* Line items */}
                <View className="w-full gap-3">
                  <View className="flex-row justify-between items-center">
                    <Text className="text-ash font-montserrat text-sm">Tarifa del servicio</Text>
                    <Text
                      className="text-platinum font-montserrat-semibold text-sm"
                      style={{ fontVariant: ['tabular-nums'] }}
                    >
                      ${baseFare.toLocaleString('es-AR', { minimumFractionDigits: 0 })}
                    </Text>
                  </View>

                  {tripExtras.length > 0 && (
                    <View className="bg-field px-3 py-2.5 rounded-xl border border-gold/25 gap-1.5">
                      <View className="flex-row justify-between items-center">
                        <View className="flex-row items-center gap-1.5">
                          <Ionicons name="car-outline" size={14} color={THEME_COLORS.gold} />
                          <Text className="text-gold font-montserrat-semibold text-xs">
                            Peajes y Extras (100% conductor)
                          </Text>
                        </View>
                        <Text
                          className="text-gold font-montserrat-bold text-xs"
                          style={{ fontVariant: ['tabular-nums'] }}
                        >
                          +${tollsAmount.toLocaleString('es-AR', { minimumFractionDigits: 0 })}
                        </Text>
                      </View>
                      {tripExtras.map((item) => (
                        <View key={item.id} className="flex-row justify-between items-center pl-4">
                          <Text className="text-ash font-montserrat text-[11px]">
                            • {item.notes || item.label}
                          </Text>
                          <Text
                            className="text-platinum font-montserrat text-[11px]"
                            style={{ fontVariant: ['tabular-nums'] }}
                          >
                            +${item.amount.toLocaleString('es-AR', { minimumFractionDigits: 0 })}
                          </Text>
                        </View>
                      ))}
                    </View>
                  )}

                  <View className="flex-row justify-between items-start">
                    <Text className="text-ash font-montserrat text-sm flex-1 pr-3">
                      {commissionLabel}
                    </Text>
                    <Text
                      className="text-danger font-montserrat-semibold text-sm"
                      style={{ fontVariant: ['tabular-nums'] }}
                    >
                      -${commission.toLocaleString('es-AR', { minimumFractionDigits: 0 })}
                    </Text>
                  </View>

                  <View className="flex-row justify-between items-center pt-1">
                    <Text className="text-ash font-montserrat text-sm">Método de cobro</Text>
                    <Text className="text-gold font-montserrat-semibold text-sm capitalize">
                      {paymentInfo.label}
                    </Text>
                  </View>
                </View>
              </View>

              {/* Footer buttons */}
              <View className="w-full mt-auto pb-4">
                <TouchableOpacity
                  onPress={() => {
                    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    setActiveStep('rating');
                  }}
                  className="w-full h-14 rounded-full items-center justify-center bg-gold overflow-hidden active:opacity-90"
                  accessibilityRole="button"
                  accessibilityLabel="Continuar a calificar el viaje"
                >
                  <VisualGradient tone="electrum" />
                  <Text className="font-montserrat-bold text-base text-obsidian">
                    Continuar
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={() => {
                    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    setActiveStep('rating');
                  }}
                  className="w-full py-3.5 items-center justify-center mt-1"
                  accessibilityRole="button"
                  accessibilityLabel="Ver calificación"
                >
                  <Text className="font-montserrat-semibold text-sm text-ash">
                    Ver calificación
                  </Text>
                </TouchableOpacity>
              </View>
            </ScrollView>
          ) : (
            <ScrollView
              contentContainerStyle={{ flexGrow: 1, paddingHorizontal: 20, paddingVertical: 16 }}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              {/* Header: Back + Calificá el viaje */}
              <View className="flex-row items-center mb-6 mt-1">
                <CircleIconButton
                  icon="arrow-back"
                  accessibilityLabel="Volver al resumen de cobro"
                  className="mr-4"
                  onPress={() => {
                    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    setActiveStep('receipt');
                  }}
                />
                <Text className="text-platinum font-display text-2xl">
                  Calificá el viaje
                </Text>
              </View>

              {/* Rating Card */}
              <View className="w-full rounded-[28px] p-6 mb-4 bg-surface border border-charcoal">
                <View className="items-center mb-4">
                  <View className="w-16 h-16 rounded-full bg-field border border-charcoal items-center justify-center mb-3">
                    <Text className="text-platinum font-montserrat-bold text-xl">
                      {passengerInitial}
                    </Text>
                  </View>
                  <Text className="text-platinum font-montserrat-bold text-base text-center">
                    {passengerName}
                  </Text>
                </View>

                {/* Ergonomic 48x48 Star Rating */}
                <View className="flex-row items-center justify-center gap-2 mb-6">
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
                        size={36}
                        color={THEME_COLORS.gold}
                      />
                    </TouchableOpacity>
                  ))}
                </View>

                {/* Comment Input */}
                <Text className="text-ash font-montserrat-semibold text-[11px] uppercase tracking-[1.2px] mb-2">
                  Comentario (opcional)
                </Text>
                <TextInput
                  value={comment}
                  onChangeText={setComment}
                  placeholder="Contá cómo fue el viaje"
                  placeholderTextColor={THEME_COLORS.ashMuted}
                  multiline
                  maxLength={500}
                  className="w-full bg-field border border-charcoal rounded-2xl p-4 text-platinum font-montserrat text-sm min-h-[100px]"
                  textAlignVertical="top"
                />

                {/* Error banner if submission failed */}
                {submitError && (
                  <View className="w-full bg-danger/10 border border-danger/40 rounded-2xl p-3 mt-3 flex-row items-center">
                    <Ionicons name="alert-circle" size={16} color={THEME_COLORS.danger} />
                    <Text className="text-danger font-montserrat text-xs ml-2 flex-1">
                      {submitError}
                    </Text>
                  </View>
                )}
              </View>

              {/* Bloqueo de pasajero card */}
              <View className="flex-row items-center justify-between p-4 rounded-[22px] bg-surface border border-charcoal mb-4">
                <View className="flex-1 mr-3">
                  <Text className="text-platinum font-montserrat-bold text-sm">
                    Bloquear emparejamientos futuros
                  </Text>
                  <Text className="text-ash font-montserrat text-xs mt-0.5">
                    Dejás de recibir ofertas de este pasajero
                  </Text>
                </View>
                <Switch
                  value={blockPassenger}
                  onValueChange={(val) => {
                    void Haptics.selectionAsync();
                    setBlockPassenger(val);
                  }}
                  trackColor={{ false: THEME_COLORS.field, true: THEME_COLORS.danger }}
                  thumbColor={THEME_COLORS.platinum}
                />
              </View>

              {/* Acceso a Reporte de Incidente / Daños */}
              <TouchableOpacity
                onPress={() => setIsIncidentModalVisible(true)}
                className="w-full py-4 px-5 rounded-[22px] border border-danger/35 bg-[#2A1216] flex-row items-center justify-between mb-6"
                accessibilityRole="button"
                accessibilityLabel="Reportar incidente o pasajero conflictivo"
              >
                <Text className="text-platinum font-montserrat-medium text-sm flex-1 pr-3 leading-5">
                  ¿Hubo agresión, suciedad o daños?
                </Text>
                <Text className="text-danger font-montserrat-bold text-sm">Reportar →</Text>
              </TouchableOpacity>

              {/* Footer 56px Ergonomic Pill Button */}
              <View className="w-full mt-auto pb-4">
                <TouchableOpacity
                  onPress={handleConfirm}
                  disabled={isSubmitting}
                  className="w-full h-14 rounded-full items-center justify-center bg-gold overflow-hidden active:opacity-90"
                  accessibilityRole="button"
                  accessibilityLabel="Enviar y volver al inicio"
                >
                  <VisualGradient tone="electrum" />
                  {isSubmitting ? (
                    <ActivityIndicator color={THEME_COLORS.obsidian} />
                  ) : (
                    <Text className="font-montserrat-bold text-base text-obsidian">
                      Enviar y volver al inicio
                    </Text>
                  )}
                </TouchableOpacity>
              </View>
            </ScrollView>
          )}
        </KeyboardAvoidingView>
      </SafeAreaView>

      {/* Modal dedicado de reporte de incidente y daños */}
      <IncidentReportModal
        visible={isIncidentModalVisible}
        tripId={trip.id}
        passengerId={
          trip?.chat?.passenger_user_id ||
          (trip as any)?.passenger_id ||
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
