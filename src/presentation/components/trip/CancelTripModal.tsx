import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { THEME_COLORS } from '@/core/constants/theme';
import { socket } from '@/core/socket/socket';
import { CircleIconButton } from '../ui/CircleIconButton';
import { MetallicDivider } from '../ui/MetallicDivider';
import { SkeletonBox } from '../ui/SkeletonBox';
import {
  CancellationReasonCode,
  CancellationResult,
  getCancellationReasonsForPhase,
} from '@/core/driver/interface/driverStatus.interface';
import {
  driverCancelTrip,
  getTripById,
  getTripCancellationPreview,
} from '@/core/trip/actions/trip.actions';
import {
  Trip,
  TripCancellationPreview,
  getPaymentMethodInfo,
} from '@/core/trip/interface/trip.interface';
import { formatEstimatedDistanceMeters } from '@/core/trip/utils/tripServiceTier';
import { useDriverStatusStore } from '@/presentation/driver/store/useDriverStatusStore';
import { useLocationStore } from '@/presentation/maps/store/useLocationStore';
import { useDriverTripStore } from '@/presentation/trip/store/useDriverTripStore';
import { useWalletStore } from '@/presentation/wallet/store/useWalletStore';
import { LatLng } from '@/core/location/interface/latLng.interface';

interface CancelTripModalProps {
  visible: boolean;
  tripId: string;
  tripStatus?: Trip['status'];
  paymentMethod?: string | null;
  publicCode?: string | null;
  passengerName?: string | null;
  location?: LatLng | null;
  onClose: () => void;
}

const INITIAL_VISIBLE_REASONS = 3;

const REASONS_WITH_AUTO_NOTE = new Set<CancellationReasonCode>([
  'passenger_gender_mismatch',
  'SAFETY_ISSUE',
  'VEHICLE_EMERGENCY',
  'ROUTE_BLOCKED',
  'OTHER',
]);

const NOTE_PLACEHOLDERS: Partial<Record<CancellationReasonCode, string>> = {
  passenger_gender_mismatch:
    'Ej: la persona que se presentó no coincide con el género declarado',
  SAFETY_ISSUE: 'Ej: zona insegura o situación de riesgo',
  VEHICLE_EMERGENCY: 'Ej: falla mecánica, pinchadura o emergencia del vehículo',
  ROUTE_BLOCKED: 'Ej: manifestación, corte policial o calle anegada',
  OTHER: 'Describí brevemente el motivo de la cancelación...',
};

const formatArsMoney = (value: string | number | null | undefined): string => {
  const num = Number(value ?? 0);
  if (!Number.isFinite(num)) return '$0';
  return `$${Math.round(num).toLocaleString('es-AR')}`;
};

export const CancelTripModal: React.FC<CancelTripModalProps> = ({
  visible,
  tripId,
  tripStatus,
  paymentMethod,
  publicCode,
  passengerName,
  location,
  onClose,
}) => {
  const insets = useSafeAreaInsets();
  const isInProgress = tripStatus === 'in_progress';
  const availableReasons = useMemo(
    () => getCancellationReasonsForPhase(isInProgress),
    [isInProgress]
  );
  const defaultReasonCode: CancellationReasonCode = isInProgress
    ? 'PASSENGER_REQUEST'
    : 'PASSENGER_NO_SHOW';

  const [selectedCode, setSelectedCode] = useState<CancellationReasonCode>(defaultReasonCode);
  const [showAllReasons, setShowAllReasons] = useState(false);
  const [showOptionalNote, setShowOptionalNote] = useState(false);
  const [notes, setNotes] = useState('');
  const [noteError, setNoteError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [preview, setPreview] = useState<TripCancellationPreview | null>(null);
  const [isLoadingPreview, setIsLoadingPreview] = useState(false);
  const [previewError, setPreviewError] = useState<string | null>(null);

  const effectiveSelectedCode: CancellationReasonCode = availableReasons.some(
    (r) => r.code === selectedCode
  )
    ? selectedCode
    : defaultReasonCode;

  useEffect(() => {
    if (!visible || !isInProgress || !tripId) {
      return;
    }

    let isCancelled = false;
    const loadPreview = async () => {
      setIsLoadingPreview(true);
      setPreviewError(null);
      try {
        const data = await getTripCancellationPreview(tripId);
        if (!isCancelled) {
          setPreview(data);
        }
      } catch (err: unknown) {
        if (!isCancelled) {
          setPreviewError(
            err instanceof Error
              ? err.message
              : 'No pudimos calcular el tramo recorrido en este momento.'
          );
        }
      } finally {
        if (!isCancelled) {
          setIsLoadingPreview(false);
        }
      }
    };

    void loadPreview();
    return () => {
      isCancelled = true;
    };
  }, [isInProgress, tripId, visible]);

  const consecutiveCancellations = useDriverStatusStore(
    (state) => state.consecutiveCancellations
  );
  const setDispatchSuspendedUntil = useDriverStatusStore(
    (state) => state.setDispatchSuspendedUntil
  );
  const setConsecutiveCancellations = useDriverStatusStore(
    (state) => state.setConsecutiveCancellations
  );
  const fetchStatus = useDriverStatusStore((state) => state.fetchStatus);

  const selectedReason = availableReasons.find((r) => r.code === effectiveSelectedCode);
  const isUnjustified = selectedReason ? !selectedReason.isJustified : false;
  const isGenderMismatch = effectiveSelectedCode === 'passenger_gender_mismatch';
  const requiresNote = effectiveSelectedCode === 'OTHER';
  const shouldShowNoteInput =
    REASONS_WITH_AUTO_NOTE.has(effectiveSelectedCode) || showOptionalNote;
  const paymentInfo = getPaymentMethodInfo(paymentMethod);

  const visibleReasons = showAllReasons
    ? availableReasons
    : availableReasons.slice(0, INITIAL_VISIBLE_REASONS);

  const handleClose = (): void => {
    if (isSubmitting) return;
    setNotes('');
    setNoteError(null);
    setShowOptionalNote(false);
    setShowAllReasons(false);
    onClose();
  };

  const handleSelectReason = (code: CancellationReasonCode): void => {
    void Haptics.selectionAsync();
    setSelectedCode(code);
    setNoteError(null);
  };

  const executeCancel = async () => {
    if (!location) {
      Alert.alert('Ubicación requerida', 'Esperando coordenadas para confirmar la cancelación.');
      return;
    }

    const trimmedNotes = notes.trim();
    setIsSubmitting(true);
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);

    try {
      const response = await driverCancelTrip(tripId, {
        reasonCode: effectiveSelectedCode,
        reason_code: effectiveSelectedCode,
        ...(trimmedNotes.length > 0 ? { notes: trimmedNotes } : {}),
        latitude: location.latitude,
        longitude: location.longitude,
      });

      const cancellation: CancellationResult | undefined =
        response?.cancellation || response?.data?.cancellation;

      if (cancellation) {
        if (typeof cancellation.consecutiveCancellations === 'number') {
          setConsecutiveCancellations(cancellation.consecutiveCancellations);
        }
        if (cancellation.suspension?.dispatchSuspendedUntil) {
          setDispatchSuspendedUntil(cancellation.suspension.dispatchSuspendedUntil);
        }
      }

      socket.emit('ride:leave', { rideId: tripId });
      if (!cancellation?.suspension) {
        useDriverTripStore.getState().setIsAvailable(true);
      }
      useDriverTripStore.getState().setActiveTrip(null);
      void useLocationStore.getState().restartWatchLocation();
      void fetchStatus();
      void useWalletStore.getState().fetchSummary();
      void useWalletStore.getState().fetchTransactions();

      if (isInProgress) {
        const responseData = response?.data ?? response;
        let actualDistanceMeters: number | null =
          preview?.actual_distance_m ?? responseData?.actual_distance_m ?? null;
        let proportionalFareAmount = Number(
          responseData?.final_fare ??
            responseData?.cancellation_penalty_amount ??
            preview?.penalty_amount ??
            0
        );
        let driverCompensationAmount = Number(
          responseData?.driver_earnings ?? preview?.driver_compensation_amount ?? 0
        );

        try {
          const settledTrip = await getTripById(tripId);
          if (settledTrip.actual_distance_m != null) {
            actualDistanceMeters = settledTrip.actual_distance_m;
          }
          const settledFare = Number(
            settledTrip.final_fare || settledTrip.cancellation_penalty_amount || 0
          );
          if (Number.isFinite(settledFare) && settledFare > 0) {
            proportionalFareAmount = settledFare;
          }
          const settledEarnings = Number(settledTrip.driver_earnings ?? 0);
          if (Number.isFinite(settledEarnings) && settledEarnings > 0) {
            driverCompensationAmount = settledEarnings;
          }
        } catch {
          // Usar valores de respuesta / preview si falla el detalle
        }

        useDriverTripStore.getState().setEarlyCancellationSummary({
          tripId,
          publicCode: publicCode ?? null,
          cancelledByRole: 'driver',
          isCash: paymentInfo.isCash,
          paymentMethodLabel: paymentInfo.label,
          actualDistanceMeters,
          proportionalFareAmount: Number.isFinite(proportionalFareAmount)
            ? proportionalFareAmount
            : 0,
          driverCompensationAmount: Number.isFinite(driverCompensationAmount)
            ? driverCompensationAmount
            : 0,
          currency: preview?.currency || 'ARS',
          passengerName: passengerName ?? null,
        });
      }

      setNotes('');
      setNoteError(null);
      setShowOptionalNote(false);
      setShowAllReasons(false);
      setPreview(null);
      setPreviewError(null);

      if (cancellation?.suspension) {
        Alert.alert(
          'Despacho Suspendido Temporalmente',
          cancellation.suspension.code === 'DISPATCH_SUSPENDED'
            ? 'Has alcanzado 3 cancelaciones seguidas sin justificación. No recibirás nuevas ofertas por 15 minutos.'
            : 'Tu recepción de ofertas ha sido suspendida temporalmente.',
          [{ text: 'Entendido', onPress: onClose }]
        );
      } else if (cancellation?.warning?.message) {
        Alert.alert('Aviso de Cancelación', cancellation.warning.message, [
          { text: 'Entendido', onPress: onClose },
        ]);
      } else {
        onClose();
      }
    } catch (error: any) {
      Alert.alert('Error', error?.message || 'No se pudo cancelar el viaje.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleConfirmCancel = () => {
    if (!location) {
      Alert.alert('Ubicación requerida', 'Esperando coordenadas para confirmar la cancelación.');
      return;
    }

    if (requiresNote && notes.trim().length < 3) {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      setNoteError('Escribí brevemente el motivo para continuar.');
      return;
    }

    if (isGenderMismatch) {
      Alert.alert(
        'Confirmar cancelación',
        'El viaje se cancela sin penalidad para vos y se reporta al pasajero para su revisión.',
        [
          { text: 'Volver', style: 'cancel' },
          {
            text: 'Cancelar viaje',
            style: 'destructive',
            onPress: () => {
              void executeCancel();
            },
          },
        ]
      );
      return;
    }

    void executeCancel();
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={handleClose}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        className="flex-1 justify-end bg-black/75"
      >
        <View
          className="w-full bg-surface rounded-t-[28px] border-t border-x border-charcoal px-5 pt-3 max-h-[88%]"
          style={{ paddingBottom: Math.max(insets.bottom, 18) }}
        >
          {/* Top drag handle */}
          <View className="w-11 h-1 rounded-full bg-charcoal self-center mb-4" />

          {/* Header */}
          <View className="flex-row items-center justify-between mb-3.5">
            <View className="flex-row items-center flex-1 mr-3">
              <Ionicons
                name="close-circle-outline"
                size={22}
                color={THEME_COLORS.danger}
                style={{ marginRight: 10 }}
              />
              <Text className="text-platinum font-display text-xl">
                Cancelar servicio
              </Text>
            </View>
            <CircleIconButton
              icon="close"
              accessibilityLabel="Cerrar modal de cancelación"
              onPress={handleClose}
              disabled={isSubmitting}
            />
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            {/* Previsualización de liquidación proporcional en viaje en curso */}
            {isInProgress && (
              <View className="bg-field border border-gold/30 rounded-2xl p-3.5 mb-4">
                <Text className="text-gold font-montserrat-bold text-[10px] uppercase tracking-[1.2px] mb-2">
                  Cálculo del tramo recorrido
                </Text>

                {isLoadingPreview ? (
                  <View className="gap-2">
                    <SkeletonBox className="h-4 w-full rounded-md" />
                    <SkeletonBox className="h-4 w-3/4 rounded-md" />
                  </View>
                ) : preview ? (
                  <View className="gap-1.5">
                    <View className="flex-row items-center justify-between">
                      <Text className="text-ash font-montserrat text-xs">Distancia recorrida</Text>
                      <Text
                        className="text-platinum font-montserrat-semibold text-xs"
                        style={{ fontVariant: ['tabular-nums'] }}
                      >
                        {formatEstimatedDistanceMeters(preview.actual_distance_m) ?? 'Menos de 100 m'}
                      </Text>
                    </View>
                    <View className="flex-row items-center justify-between">
                      <Text className="text-ash font-montserrat text-xs">Tarifa proporcional</Text>
                      <Text
                        className="text-platinum font-montserrat-semibold text-xs"
                        style={{ fontVariant: ['tabular-nums'] }}
                      >
                        {formatArsMoney(preview.penalty_amount)}
                      </Text>
                    </View>
                    <View className="flex-row items-center justify-between">
                      <Text className="text-ash font-montserrat text-xs">
                        Tu compensación neta estimada
                      </Text>
                      <Text
                        className="text-gold font-montserrat-bold text-sm"
                        style={{ fontVariant: ['tabular-nums'] }}
                      >
                        {formatArsMoney(preview.driver_compensation_amount)}
                      </Text>
                    </View>
                    {paymentInfo.isCash && (
                      <View className="mt-1.5 pt-2 border-t border-charcoal flex-row items-start">
                        <Ionicons
                          name="alert-circle-outline"
                          size={14}
                          color={THEME_COLORS.gold}
                          style={{ marginRight: 6, marginTop: 1 }}
                        />
                        <Text className="text-gold font-montserrat-semibold text-[11px] flex-1 leading-4">
                          No cobres en efectivo al pasajero: el tramo se acredita directo en tu
                          billetera.
                        </Text>
                      </View>
                    )}
                  </View>
                ) : (
                  <Text className="text-ash font-montserrat text-xs leading-4">
                    {previewError ||
                      'Se liquidará el tramo recorrido automáticamente en tu billetera.'}
                  </Text>
                )}
              </View>
            )}

            {/* Aclaración editorial de Política Justa */}
            <View className="flex-row items-start mb-4">
              <Ionicons
                name="information-circle-outline"
                size={16}
                color={THEME_COLORS.gold}
                style={{ marginRight: 8, marginTop: 1 }}
              />
              <Text className="text-ash font-montserrat text-xs flex-1 leading-4">
                <Text className="font-montserrat-bold text-platinum">
                  Política Justa TransferBlack:
                </Text>{' '}
                espera de +5 min, exceso de pasajeros o motivos de seguridad nunca penalizan tu
                cuenta.
              </Text>
            </View>

            {/* Título de lista */}
            <Text className="text-ash font-montserrat-semibold text-[11px] uppercase tracking-[1.4px] mb-2.5">
              MOTIVO DE LA CANCELACIÓN
            </Text>

            {/* Lista unificada sin tarjetas anidadas */}
            <View className="bg-field border border-charcoal rounded-2xl overflow-hidden mb-3.5">
              {visibleReasons.map((reason, idx) => {
                const isSelected = effectiveSelectedCode === reason.code;
                const isLastVisible =
                  idx === visibleReasons.length - 1 &&
                  availableReasons.length <= INITIAL_VISIBLE_REASONS;

                return (
                  <View key={reason.code}>
                    <TouchableOpacity
                      activeOpacity={0.75}
                      onPress={() => handleSelectReason(reason.code)}
                      accessibilityRole="radio"
                      accessibilityState={{ selected: isSelected, checked: isSelected }}
                      className={`px-4 py-3.5 flex-row items-center justify-between ${
                        isSelected ? 'bg-gold/[0.08]' : ''
                      }`}
                    >
                      <View className="flex-1 pr-3">
                        <Text
                          className={`font-montserrat-semibold text-sm leading-5 ${
                            isSelected ? 'text-platinum' : 'text-platinum/85'
                          }`}
                        >
                          {reason.label}
                        </Text>
                        <View className="flex-row items-center mt-1">
                          <View
                            className={`w-1.5 h-1.5 rounded-full mr-1.5 ${
                              reason.isJustified ? 'bg-success' : 'bg-gold'
                            }`}
                          />
                          <Text
                            className={`font-montserrat-bold text-[10px] tracking-[0.5px] ${
                              reason.isJustified ? 'text-success' : 'text-gold'
                            }`}
                          >
                            {reason.isJustified
                              ? 'JUSTIFICADA · NO PENALIZA'
                              : 'SIN JUSTIFICACIÓN'}
                          </Text>
                        </View>
                      </View>

                      <View
                        className={`w-5 h-5 rounded-full border-2 items-center justify-center ${
                          isSelected ? 'border-gold' : 'border-charcoal'
                        }`}
                      >
                        {isSelected && <View className="w-2.5 h-2.5 rounded-full bg-gold" />}
                      </View>
                    </TouchableOpacity>

                    {!isLastVisible && <MetallicDivider tone="mineral" className="my-0" />}
                  </View>
                );
              })}

              {availableReasons.length > INITIAL_VISIBLE_REASONS && (
                <TouchableOpacity
                  activeOpacity={0.75}
                  onPress={() => {
                    void Haptics.selectionAsync();
                    setShowAllReasons((prev) => !prev);
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={showAllReasons ? 'Ver menos motivos' : 'Ver más motivos'}
                  className="py-3.5 items-center justify-center"
                >
                  <Text className="text-gold font-montserrat-bold text-xs">
                    {showAllReasons ? 'Ver menos motivos' : 'Ver más motivos'}
                  </Text>
                </TouchableOpacity>
              )}
            </View>

            {/* Campo de Asunto / Detalle para el conductor */}
            {shouldShowNoteInput ? (
              <View className="mb-3.5">
                <View className="flex-row items-center justify-between mb-1.5 px-0.5">
                  <Text className="text-ash font-montserrat-semibold text-[11px] uppercase tracking-[1.2px]">
                    {requiresNote ? 'ASUNTO / DETALLE (OBLIGATORIO)' : 'ASUNTO / DETALLE (OPCIONAL)'}
                  </Text>
                  <Text className="text-ash-muted font-montserrat text-[10px]">
                    {notes.length}/200
                  </Text>
                </View>
                <TextInput
                  value={notes}
                  onChangeText={(text) => {
                    setNotes(text);
                    if (noteError) setNoteError(null);
                  }}
                  placeholder={
                    NOTE_PLACEHOLDERS[effectiveSelectedCode] ||
                    'Agregá un breve comentario (opcional)...'
                  }
                  placeholderTextColor={THEME_COLORS.ashMuted}
                  multiline
                  maxLength={200}
                  textAlignVertical="top"
                  className={`w-full bg-field border rounded-2xl px-4 py-3 text-platinum font-montserrat text-sm min-h-[76px] ${
                    noteError ? 'border-danger' : 'border-charcoal'
                  }`}
                />
                {noteError && (
                  <Text className="text-danger font-montserrat text-xs mt-1 ml-1">
                    {noteError}
                  </Text>
                )}
              </View>
            ) : (
              <TouchableOpacity
                activeOpacity={0.75}
                onPress={() => {
                  void Haptics.selectionAsync();
                  setShowOptionalNote(true);
                }}
                accessibilityRole="button"
                accessibilityLabel="Agregar asunto o detalle de la cancelación"
                className="flex-row items-center py-2 mb-3 px-1 self-start"
              >
                <Ionicons name="create-outline" size={15} color={THEME_COLORS.gold} />
                <Text className="text-gold font-montserrat-semibold text-xs ml-1.5">
                  Agregar asunto o detalle (opcional)
                </Text>
              </TouchableOpacity>
            )}

            {/* Aviso contextual según motivo elegido */}
            {isGenderMismatch && (
              <View className="pl-3 border-l-2 border-success mb-4">
                <Text className="text-platinum/90 font-montserrat text-xs leading-4">
                  El viaje se cancela sin penalidad para vos y se reporta al pasajero para su
                  revisión.
                </Text>
              </View>
            )}

            {isUnjustified && (
              <View className="pl-3 border-l-2 border-gold mb-4">
                <Text className="text-gold font-montserrat-semibold text-xs mb-0.5">
                  Atención con las cancelaciones
                </Text>
                <Text className="text-ash font-montserrat text-xs leading-4">
                  {consecutiveCancellations > 0
                    ? `Llevás ${consecutiveCancellations} cancelación(es) seguidas. A la 3ª consecutiva se suspende el despacho por 15 minutos.`
                    : 'Las cancelaciones reiteradas sin justificar aplican una pausa de 15 minutos sin despacho.'}
                </Text>
              </View>
            )}
          </ScrollView>

          {/* Actions */}
          <View className="pt-2">
            <TouchableOpacity
              activeOpacity={0.88}
              onPress={handleConfirmCancel}
              disabled={isSubmitting}
              accessibilityRole="button"
              accessibilityLabel="Confirmar cancelación del servicio"
              className="w-full h-14 bg-danger/15 border border-danger/55 rounded-full items-center justify-center flex-row mb-1.5"
            >
              {isSubmitting ? (
                <ActivityIndicator color={THEME_COLORS.danger} size="small" />
              ) : (
                <Text className="text-danger font-montserrat-bold text-[15px]">
                  Confirmar cancelación
                </Text>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.7}
              onPress={handleClose}
              disabled={isSubmitting}
              accessibilityRole="button"
              accessibilityLabel="Volver al viaje"
              className="w-full h-11 rounded-full items-center justify-center"
            >
              <Text className="text-ash font-montserrat-semibold text-xs">
                Volver al viaje
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};
