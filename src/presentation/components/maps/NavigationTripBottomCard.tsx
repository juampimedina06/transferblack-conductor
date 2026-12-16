import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { TimeAndDistance } from '@googlemaps/react-native-navigation-sdk';
import { VisualGradient } from '@/presentation/components/ui/VisualGradient';

import {
  formatNavigationDistance,
  formatNavigationDuration,
  formatSpeedKmh,
} from '@/presentation/maps/utils/navigationFormatting';

export interface NavigationTripBottomCardProps {
  remainingTimeAndDistance: TimeAndDistance | null;
  speedMetersPerSecond?: number | null;
  statusLabel: string;
  destinationAddress: string;
  passengerSummary: string;
  paymentBadgeText: string;
  isCashPayment: boolean;
  primaryActionLabel: string;
  primaryActionTone: 'dark' | 'emerald';
  isActionLoading: boolean;
  onPrimaryAction: () => void;
  onExpandPress: () => void;
  onExternalGpsPress: () => void;
  bottomInset: number;
}

/**
 * Tarjeta inferior blanca minimalista con bordes redondeados (estilo Uber + acento dorado TransferBlack):
 * - Tiempo y distancia restantes GRANDES y centrados para lectura instantánea en ruta.
 * - Velocidad en km/h integrada en la misma tarjeta (sin elemento flotante).
 * - Botón principal dorado de TransferBlack al finalizar / avanzar fase.
 */
export const NavigationTripBottomCard: React.FC<NavigationTripBottomCardProps> = ({
  remainingTimeAndDistance,
  speedMetersPerSecond,
  statusLabel,
  destinationAddress,
  passengerSummary,
  paymentBadgeText,
  isCashPayment,
  primaryActionLabel,
  primaryActionTone,
  isActionLoading,
  onPrimaryAction,
  onExpandPress,
  onExternalGpsPress,
  bottomInset,
}) => {
  const durationText = formatNavigationDuration(remainingTimeAndDistance?.seconds);
  const distanceText = formatNavigationDistance(remainingTimeAndDistance?.meters);
  const speedKmh = formatSpeedKmh(speedMetersPerSecond);
  const isGoldAction = primaryActionTone === 'emerald';

  return (
    <View
      className="bg-white rounded-t-[28px] px-5 pt-3 border-t border-black/5"
      style={{
        paddingBottom: Math.max(bottomInset, 16) + 4,
        shadowColor: '#000000',
        shadowOffset: { width: 0, height: -6 },
        shadowOpacity: 0.14,
        shadowRadius: 16,
        elevation: 16,
      }}
    >
      {/* Handle discreto para expandir detalles del viaje */}
      <TouchableOpacity
        onPress={onExpandPress}
        activeOpacity={0.7}
        hitSlop={{ top: 10, bottom: 10, left: 40, right: 40 }}
        accessibilityRole="button"
        accessibilityLabel="Expandir detalles del viaje, chat y opciones"
        className="items-center pb-2"
      >
        <View className="w-10 h-1 rounded-full bg-black/15" />
      </TouchableOpacity>

      {/* Fila superior: Velocidad integrada + Estado + Botón expandir */}
      <View className="flex-row items-center justify-between mb-1">
        <View className="px-2.5 py-1 rounded-full bg-[#F4F4F5] border border-black/10 flex-row items-baseline">
          <Text
            className="text-[#0B0B0E] font-montserrat-bold text-xs"
            style={{ fontVariant: ['tabular-nums'] }}
          >
            {speedKmh}
          </Text>
          <Text className="text-[#52525B] font-montserrat-medium text-[10px] ml-0.5">
            km/h
          </Text>
        </View>

        <Text className="text-[#71717A] font-montserrat-bold text-[10px] uppercase tracking-[1.2px]">
          {statusLabel}
        </Text>

        <TouchableOpacity
          onPress={onExpandPress}
          activeOpacity={0.75}
          accessibilityRole="button"
          accessibilityLabel="Ver más opciones del viaje"
          className="w-9 h-9 rounded-full bg-[#F4F4F5] items-center justify-center"
        >
          <Ionicons name="chevron-up" size={18} color="#0B0B0E" />
        </TouchableOpacity>
      </View>

      {/* Bloque central GRANDE: Tiempo + Distancia restantes centrados */}
      <TouchableOpacity
        onPress={onExpandPress}
        activeOpacity={0.85}
        className="items-center py-2 mb-3"
      >
        <View className="flex-row items-baseline justify-center">
          <Text
            className="text-[#0B0B0E] font-display text-[34px] leading-[40px] tracking-tight"
            style={{ fontVariant: ['tabular-nums'] }}
            numberOfLines={1}
          >
            {durationText}
          </Text>
          <Text
            className="text-[#3F3F46] font-montserrat-bold text-lg ml-2.5"
            style={{ fontVariant: ['tabular-nums'] }}
            numberOfLines={1}
          >
            · {distanceText}
          </Text>
        </View>

        <Text
          numberOfLines={1}
          className="text-[#18181B] font-montserrat-semibold text-sm mt-1 text-center px-2"
        >
          {destinationAddress}
        </Text>

        <View className="flex-row items-center justify-center gap-2 mt-1.5">
          <Text
            numberOfLines={1}
            className="text-[#52525B] font-montserrat text-xs"
          >
            {passengerSummary}
          </Text>
          <View
            className={`px-2.5 py-0.5 rounded-full ${
              isCashPayment ? 'bg-[#DCFCE7]' : 'bg-[#F4F4F5]'
            }`}
          >
            <Text
              className={`font-montserrat-bold text-[10px] ${
                isCashPayment ? 'text-[#15803D]' : 'text-[#3F3F46]'
              }`}
            >
              {paymentBadgeText}
            </Text>
          </View>
        </View>
      </TouchableOpacity>

      {/* Fila de acción: Navegador externo + Botón dorado TransferBlack */}
      <View className="flex-row items-center gap-2.5">
        <Pressable
          onPress={onExternalGpsPress}
          accessibilityRole="button"
          accessibilityLabel="Abrir navegación externa en Google Maps o Waze"
          style={({ pressed }) => ({ opacity: pressed ? 0.75 : 1 })}
          className="w-13 h-13 px-3.5 py-3.5 rounded-full bg-[#F4F4F5] border border-black/10 items-center justify-center"
        >
          <Ionicons name="navigate-outline" size={20} color="#0B0B0E" />
        </Pressable>

        <Pressable
          onPress={onPrimaryAction}
          disabled={isActionLoading}
          accessibilityRole="button"
          accessibilityLabel={primaryActionLabel}
          style={({ pressed }) => ({
            opacity: pressed ? 0.88 : 1,
            shadowColor: isGoldAction ? '#B89438' : '#000000',
            shadowOffset: { width: 0, height: 4 },
            shadowOpacity: isGoldAction ? 0.35 : 0.2,
            shadowRadius: 8,
            elevation: 6,
          })}
          className={`flex-1 h-13 py-3.5 rounded-full items-center justify-center border overflow-hidden relative ${
            isGoldAction
              ? 'bg-gold border-gold-bright/50'
              : 'bg-[#0B0B0E] border-[#0B0B0E]'
          }`}
        >
          {isGoldAction ? <VisualGradient tone="electrum" /> : null}
          {isActionLoading ? (
            <ActivityIndicator size="small" color={isGoldAction ? '#08080A' : '#FFFFFF'} />
          ) : (
            <Text
              className={`font-display text-[14px] tracking-wide ${
                isGoldAction ? 'text-[#08080A]' : 'text-white'
              }`}
            >
              {primaryActionLabel}
            </Text>
          )}
        </Pressable>
      </View>
    </View>
  );
};
