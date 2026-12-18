import React from 'react';
import { Modal, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';

import { THEME_COLORS } from '@/core/constants/theme';
import type { EarlyCancellationSettlementSummary } from '@/core/trip/interface/trip.interface';
import { formatEstimatedDistanceMeters } from '@/core/trip/utils/tripServiceTier';
import { Button } from '../ui/Button';
import { MetallicDivider } from '../ui/MetallicDivider';
import { MineralSurface } from '../ui/MineralSurface';
import { StatusPill } from '../ui/StatusPill';

interface EarlyCancellationSummaryModalProps {
  summary: EarlyCancellationSettlementSummary | null;
  onClose: () => void;
}

const formatArs = (value: number): string => {
  if (!Number.isFinite(value)) return '$0';
  return `$${Math.round(Math.max(0, value)).toLocaleString('es-AR')}`;
};

const getCancelledByLabel = (
  role: EarlyCancellationSettlementSummary['cancelledByRole']
): string => {
  switch (role) {
    case 'passenger':
      return 'Cancelado por el pasajero en curso';
    case 'admin':
      return 'Finalizado por soporte en curso';
    case 'driver':
      return 'Cancelado en curso por el conductor';
    default:
      return 'Viaje finalizado anticipadamente';
  }
};

export const EarlyCancellationSummaryModal: React.FC<EarlyCancellationSummaryModalProps> = ({
  summary,
  onClose,
}) => {
  if (!summary) {
    return null;
  }

  const distanceLabel =
    formatEstimatedDistanceMeters(summary.actualDistanceMeters) ?? 'Tramo inicial';

  const handleClose = (): void => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    onClose();
  };

  return (
    <Modal visible={Boolean(summary)} transparent animationType="fade" onRequestClose={handleClose}>
      <View className="flex-1 bg-black/85 justify-center items-center px-5">
        <MineralSurface
          tone="sheet"
          accent="gold"
          className="w-full max-w-sm rounded-3xl p-6 border-gold/35"
        >
          {/* Header */}
          <View className="items-center mb-5">
            <View className="w-16 h-16 rounded-2xl bg-warning-surface border border-gold/40 items-center justify-center mb-3">
              <Ionicons name="receipt-outline" size={30} color={THEME_COLORS.gold} />
            </View>
            <StatusPill label="Finalización anticipada" variant="amber" className="mb-2.5" />
            <Text className="text-platinum font-display text-xl text-center">
              Resumen del tramo recorrido
            </Text>
            <Text className="text-ash font-montserrat text-xs text-center mt-1 leading-5">
              {getCancelledByLabel(summary.cancelledByRole)}
              {summary.passengerName ? ` · ${summary.passengerName}` : ''}
            </Text>
          </View>

          {/* Instrucción crítica anti doble cobro en efectivo */}
          {summary.isCash && (
            <View className="bg-danger-surface border border-danger/50 rounded-2xl p-3.5 mb-4 flex-row items-start">
              <Ionicons
                name="hand-left-outline"
                size={20}
                color={THEME_COLORS.danger}
                style={{ marginRight: 10, marginTop: 1 }}
              />
              <View className="flex-1">
                <Text className="text-danger font-montserrat-bold text-xs uppercase tracking-[0.5px]">
                  NO COBRAR EN EFECTIVO AL PASAJERO
                </Text>
                <Text className="text-platinum/90 font-montserrat text-xs mt-1 leading-4">
                  El tramo recorrido se acredita directo en tu billetera y el saldo queda registrado
                  en la cuenta del pasajero.
                </Text>
              </View>
            </View>
          )}

          {/* Desglose de liquidación */}
          <MineralSurface tone="surface" accent="rhodium" className="rounded-2xl p-4 mb-5">
            <View className="flex-row items-center justify-between py-1">
              <Text className="text-ash font-montserrat text-xs">Distancia recorrida</Text>
              <Text
                className="text-platinum font-montserrat-semibold text-sm"
                style={{ fontVariant: ['tabular-nums'] }}
              >
                {distanceLabel}
              </Text>
            </View>

            <MetallicDivider tone="mineral" className="my-2.5" />

            <View className="flex-row items-center justify-between py-1">
              <Text className="text-ash font-montserrat text-xs">Tarifa proporcional aplicada</Text>
              <Text
                className="text-platinum font-montserrat-semibold text-sm"
                style={{ fontVariant: ['tabular-nums'] }}
              >
                {formatArs(summary.proportionalFareAmount)}
              </Text>
            </View>

            <MetallicDivider tone="mineral" className="my-2.5" />

            <View className="flex-row items-center justify-between py-1">
              <Text className="text-platinum font-montserrat-semibold text-xs">
                Ganancia neta acreditada
              </Text>
              <Text
                className="text-success font-display text-xl"
                style={{ fontVariant: ['tabular-nums'] }}
              >
                {formatArs(summary.driverCompensationAmount)}
              </Text>
            </View>

            <Text className="text-ash font-montserrat text-[11px] mt-2 leading-4">
              {summary.isCash
                ? 'Tu billetera ya fue actualizada automáticamente con esta compensación.'
                : `Medio original: ${summary.paymentMethodLabel}. Tu saldo ya fue actualizado en la Bóveda.`}
            </Text>
          </MineralSurface>

          <Button
            label="Entendido, continuar"
            variant="primary"
            accessibilityLabel="Cerrar resumen de finalización anticipada"
            onPress={handleClose}
          />
        </MineralSurface>
      </View>
    </Modal>
  );
};
