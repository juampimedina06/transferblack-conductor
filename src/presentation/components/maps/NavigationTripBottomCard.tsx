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
 * Tarjeta inferior blanca minimalista con bordes redondeados (estilo Uber):
 * - Tiempo y distancia restantes en vivo (`setOnRemainingTimeOrDistanceChanged` + `getCurrentTimeAndDistance`).
 * - Velocidad actual en km/h integrada en la misma tarjeta (sin elemento flotante).
 * - Estado del viaje, dirección y botón de acción principal.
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
        className="items-center pb-2.5"
      >
        <View className="w-10 h-1 rounded-full bg-black/15" />
      </TouchableOpacity>

      {/* Fila 1: Tiempo + Distancia + Velocidad en km/h integrada */}
      <View className="flex-row items-center justify-between mb-2">
        <View className="flex-row items-baseline flex-1 mr-3">
          <Text
            className="text-[#0B0B0E] font-display text-[26px] leading-8 tracking-tight"
            style={{ fontVariant: ['tabular-nums'] }}
          >
            {durationText}
          </Text>
          <Text
            className="text-[#52525B] font-montserrat-semibold text-sm ml-2"
            style={{ fontVariant: ['tabular-nums'] }}
          >
            · {distanceText}
          </Text>
        </View>

        {/* Velocidad integrada en la tarjeta (sin flotar sobre el mapa) */}
        <View className="flex-row items-center gap-2">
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
      </View>

      {/* Fila 2: Estado del viaje + Dirección + Pasajero / Pago */}
      <TouchableOpacity
        onPress={onExpandPress}
        activeOpacity={0.8}
        className="mb-3.5"
      >
        <Text className="text-[#71717A] font-montserrat-bold text-[10px] uppercase tracking-[1.2px]">
          {statusLabel}
        </Text>
        <Text
          numberOfLines={1}
          className="text-[#0B0B0E] font-montserrat-bold text-[15px] mt-0.5"
        >
          {destinationAddress}
        </Text>
        <View className="flex-row items-center justify-between mt-1">
          <Text
            numberOfLines={1}
            className="text-[#52525B] font-montserrat text-xs flex-1 mr-2"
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

      {/* Fila 3: Navegador externo + Acción principal */}
      <View className="flex-row items-center gap-2.5">
        <Pressable
          onPress={onExternalGpsPress}
          accessibilityRole="button"
          accessibilityLabel="Abrir navegación externa en Google Maps o Waze"
          style={({ pressed }) => ({ opacity: pressed ? 0.75 : 1 })}
          className="w-12 h-12 rounded-2xl bg-[#F4F4F5] border border-black/10 items-center justify-center"
        >
          <Ionicons name="navigate-outline" size={20} color="#0B0B0E" />
        </Pressable>

        <Pressable
          onPress={onPrimaryAction}
          disabled={isActionLoading}
          accessibilityRole="button"
          accessibilityLabel={primaryActionLabel}
          style={({ pressed }) => ({ opacity: pressed ? 0.88 : 1 })}
          className={`flex-1 h-12 rounded-2xl items-center justify-center ${
            primaryActionTone === 'emerald' ? 'bg-[#16A34A]' : 'bg-[#0B0B0E]'
          }`}
        >
          {isActionLoading ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <Text className="text-white font-montserrat-bold text-sm tracking-wide">
              {primaryActionLabel}
            </Text>
          )}
        </Pressable>
      </View>
    </View>
  );
};
