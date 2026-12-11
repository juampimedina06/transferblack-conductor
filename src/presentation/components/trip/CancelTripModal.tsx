import React, { useState } from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { THEME_COLORS } from '@/core/constants/theme';
import { CircleIconButton } from '../ui/CircleIconButton';
import {
  CANCELLATION_REASONS,
  CancellationReasonCode,
  CancellationResult,
} from '@/core/driver/interface/driverStatus.interface';
import { driverCancelTrip } from '@/core/trip/actions/trip.actions';
import { useDriverStatusStore } from '@/presentation/driver/store/useDriverStatusStore';
import { useLocationStore } from '@/presentation/maps/store/useLocationStore';
import { useDriverTripStore } from '@/presentation/trip/store/useDriverTripStore';
import { LatLng } from '@/core/location/interface/latLng.interface';

interface CancelTripModalProps {
  visible: boolean;
  tripId: string;
  location?: LatLng | null;
  onClose: () => void;
}

export const CancelTripModal: React.FC<CancelTripModalProps> = ({
  visible,
  tripId,
  location,
  onClose,
}) => {
  const [selectedCode, setSelectedCode] = useState<CancellationReasonCode>('PASSENGER_NO_SHOW');
  const [isSubmitting, setIsSubmitting] = useState(false);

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

  const selectedReason = CANCELLATION_REASONS.find((r) => r.code === selectedCode);
  const isUnjustified = selectedReason ? !selectedReason.isJustified : false;
  const isGenderMismatch = selectedCode === 'passenger_gender_mismatch';

  const executeCancel = async () => {
    if (!location) {
      Alert.alert('Ubicación requerida', 'Esperando coordenadas para confirmar la cancelación.');
      return;
    }

    setIsSubmitting(true);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);

    try {
      const response = await driverCancelTrip(tripId, {
        reasonCode: selectedCode,
        reason_code: selectedCode,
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

      // Cerrar viaje en el store local manteniendo disponibilidad activa y refrescando sensor GPS
      if (!cancellation?.suspension) {
        useDriverTripStore.getState().setIsAvailable(true);
      }
      useDriverTripStore.getState().setActiveTrip(null);
      void useLocationStore.getState().restartWatchLocation();
      void fetchStatus();

      // Mostrar feedback si hubo advertencia o suspensión informada por el backend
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
      animationType="fade"
      onRequestClose={onClose}
    >
      <View className="flex-1 bg-black/85 justify-center items-center px-5">
        <View className="w-full bg-surface rounded-[28px] p-5 border border-charcoal shadow-2xl max-h-[90%]">
          {/* Header */}
          <View className="flex-row items-center justify-between pb-3.5 border-b border-charcoal mb-3.5">
            <View className="flex-row items-center">
              <View className="w-10 h-10 rounded-xl bg-danger/15 border border-danger/35 items-center justify-center mr-3">
                <Ionicons name="close-circle-outline" size={20} color={THEME_COLORS.danger} />
              </View>
              <Text className="text-platinum font-display text-lg">
                Cancelar servicio
              </Text>
            </View>
            <CircleIconButton
              icon="close"
              accessibilityLabel="Cerrar modal de cancelación"
              onPress={onClose}
              disabled={isSubmitting}
            />
          </View>

          {/* Banner de Política de Transparencia de Cancelaciones */}
          <View className="bg-field border border-charcoal rounded-2xl p-3 mb-3.5 flex-row items-center">
            <Ionicons name="information-circle-outline" size={18} color={THEME_COLORS.gold} style={{ marginRight: 8 }} />
            <Text className="text-ash font-montserrat text-[11px] flex-1 leading-4">
              <Text className="font-montserrat-bold text-platinum">Política Justa TransferBlack:</Text> Espera de +5 min, exceso de pasajeros o motivos de seguridad nunca penalizan tu cuenta.
            </Text>
          </View>

          {/* Reason options */}
          <ScrollView className="max-h-64 mb-3.5" showsVerticalScrollIndicator={false}>
            {CANCELLATION_REASONS.map((reason) => {
              const isSelected = selectedCode === reason.code;
              return (
                <TouchableOpacity
                  key={reason.code}
                  activeOpacity={0.75}
                  onPress={() => setSelectedCode(reason.code)}
                  className={`p-3.5 rounded-2xl mb-2 border flex-row items-center justify-between ${
                    isSelected
                      ? 'bg-gold/10 border-gold/50'
                      : 'bg-field border-charcoal'
                  }`}
                >
                  <View className="flex-1 mr-2">
                    <Text
                      className={`font-montserrat-semibold text-xs leading-4 ${
                        isSelected ? 'text-platinum' : 'text-platinum/85'
                      }`}
                    >
                      {reason.label}
                    </Text>
                    <View className="flex-row items-center mt-1.5">
                      <View
                        className={`px-2 py-0.5 rounded-full border ${
                          reason.isJustified
                            ? 'bg-success/10 border-success/35'
                            : 'bg-gold/10 border-gold/35'
                        }`}
                      >
                        <Text
                          className={`font-montserrat-bold text-[9px] ${
                            reason.isJustified ? 'text-success' : 'text-gold'
                          }`}
                        >
                          {reason.isJustified ? 'JUSTIFICADA • NO PENALIZA' : 'SIN JUSTIFICACIÓN'}
                        </Text>
                      </View>
                    </View>
                  </View>
                  <Ionicons
                    name={isSelected ? 'radio-button-on' : 'radio-button-off'}
                    size={18}
                    color={isSelected ? THEME_COLORS.gold : THEME_COLORS.ashMuted}
                  />
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          {/* Aviso de cancelación sin penalidad por discrepancia de género */}
          {isGenderMismatch && (
            <View className="bg-success/10 border border-success/35 rounded-2xl p-3 mb-4 flex-row items-start">
              <Ionicons
                name="shield-checkmark-outline"
                size={18}
                color={THEME_COLORS.success}
                style={{ marginRight: 8, marginTop: 1 }}
              />
              <Text className="text-platinum/90 font-montserrat text-[11px] leading-4 flex-1">
                El viaje se cancela sin penalidad para vos y se reporta al pasajero para su
                revisión.
              </Text>
            </View>
          )}

          {/* Pre-advertencia en tiempo real si el motivo no es justificado */}
          {isUnjustified && (
            <View className="bg-gold/10 border border-gold/40 rounded-2xl p-3 mb-4 flex-row items-start">
              <Ionicons name="warning-outline" size={18} color={THEME_COLORS.gold} style={{ marginRight: 8, marginTop: 1 }} />
              <View className="flex-1">
                <Text className="text-gold font-montserrat-bold text-xs mb-0.5">
                  Atención con las cancelaciones
                </Text>
                <Text className="text-ash font-montserrat text-[11px] leading-4">
                  {consecutiveCancellations > 0
                    ? `Llevás ${consecutiveCancellations} cancelación(es) seguidas. A la 3ª consecutiva se te suspenderá la recepción de ofertas por 15 minutos.`
                    : 'Las cancelaciones reiteradas sin motivo justificado aplican un cooldown de 15 minutos sin despacho.'}
                </Text>
              </View>
            </View>
          )}

          {/* Actions */}
          <TouchableOpacity
            activeOpacity={0.88}
            onPress={handleConfirmCancel}
            disabled={isSubmitting}
            className="w-full h-14 bg-danger/15 border border-danger/50 rounded-full items-center justify-center flex-row mb-2"
          >
            {isSubmitting ? (
              <ActivityIndicator color={THEME_COLORS.danger} size="small" />
            ) : (
              <Text className="text-danger font-montserrat-bold text-sm">
                Confirmar cancelación
              </Text>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.7}
            onPress={onClose}
            disabled={isSubmitting}
            className="w-full h-11 rounded-full items-center justify-center"
          >
            <Text className="text-ash font-montserrat-semibold text-xs">
              Volver al viaje
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};
