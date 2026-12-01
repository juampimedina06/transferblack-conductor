import React from 'react';
import { ScrollView, Text, View, Dimensions, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { THEME_COLORS } from '../../../core/constants/theme';
import { router } from 'expo-router';
import { VisualGradient } from '../ui/VisualGradient';

const { width } = Dimensions.get('window');
const CARD_WIDTH = width * 0.86;

export interface DashboardStats {
  earningsToday: number;
  completedTripsToday: number;
  acceptanceRate: number;
  cancellationRate: number;
  rating: number;
  balance?: number;
}

interface DashboardCarouselProps {
  stats?: DashboardStats;
  onPressProgress?: () => void;
}

export const DashboardCarousel = ({ stats, onPressProgress }: DashboardCarouselProps) => {
  // Mock data si no vienen stats
  const defaultStats: DashboardStats = {
    earningsToday: 0,
    completedTripsToday: 0,
    acceptanceRate: 0,
    cancellationRate: 0,
    rating: 5.0,
    balance: 0,
  };

  const currentStats = stats || defaultStats;
  const isNegative = (currentStats.balance ?? 0) < 0;
  const displayAmount = isNegative 
    ? currentStats.balance! 
    : ((currentStats.balance && currentStats.balance > 0) ? currentStats.balance : currentStats.earningsToday);

  return (
    <View className="mt-2">
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        pagingEnabled
        snapToInterval={CARD_WIDTH + 14}
        decelerationRate="fast"
        contentContainerStyle={{ paddingHorizontal: (width - CARD_WIDTH) / 2 }}
      >
        {/* Tarjeta 1: Saldo / Ganancias y Viajes */}
        <TouchableOpacity 
          activeOpacity={0.88}
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            router.push('/wallet' as any);
          }}
          style={{ width: CARD_WIDTH, marginHorizontal: 8 }}
          accessibilityRole="button"
          accessibilityLabel="Ver detalle de la Bóveda"
        >
          <View
            className={`rounded-[28px] p-5 justify-between min-h-[160px] bg-surface border overflow-hidden shadow-xl shadow-black/60 ${
              isNegative ? 'border-danger/40' : 'border-gold/30'
            }`}
          >
            <VisualGradient tone={isNegative ? 'surface' : 'benefit'} />
            <View>
              <View className="flex-row justify-between items-center mb-2">
                <Text className={`font-montserrat-semibold text-[11px] uppercase tracking-[1.2px] ${isNegative ? 'text-danger' : 'text-ash'}`}>
                  {isNegative ? 'Saldo Actual (Deuda)' : 'Ganancias Hoy'}
                </Text>
                <View className={`w-9 h-9 rounded-xl items-center justify-center border ${isNegative ? 'bg-danger/15 border-danger/30' : 'bg-field border-charcoal'}`}>
                  <Ionicons 
                    name={isNegative ? 'warning-outline' : 'wallet-outline'} 
                    size={17} 
                    color={isNegative ? THEME_COLORS.danger : THEME_COLORS.gold} 
                  />
                </View>
              </View>

              <Text 
                numberOfLines={1}
                adjustsFontSizeToFit
                style={{ fontVariant: ['tabular-nums'] }}
                className={`font-display text-3xl mb-1.5 ${isNegative ? 'text-danger' : 'text-platinum'}`}
              >
                {isNegative ? `-$${Math.abs(displayAmount).toLocaleString('es-AR', { minimumFractionDigits: 2 })}` : `$${displayAmount.toLocaleString('es-AR', { minimumFractionDigits: 2 })}`}
              </Text>
            </View>

            <View className="flex-row justify-between items-center pt-3 border-t border-charcoal">
              <Text className={`font-montserrat text-xs flex-1 mr-3 ${isNegative ? 'text-danger/80' : 'text-ash'}`} numberOfLines={1}>
                {isNegative 
                  ? `Comisiones en ${currentStats.completedTripsToday} viajes en efectivo`
                  : `${currentStats.completedTripsToday} solicitudes completadas`}
              </Text>
              <View className="flex-row items-center bg-field px-3 py-1.5 rounded-full border border-charcoal">
                <Text className="text-gold font-montserrat-semibold text-[11px] uppercase mr-1">Bóveda</Text>
                <Ionicons name="chevron-forward" size={12} color={THEME_COLORS.gold} />
              </View>
            </View>
          </View>
        </TouchableOpacity>

        {/* Tarjeta 2: Tasa de Aceptación */}
        <TouchableOpacity 
          activeOpacity={0.88}
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            onPressProgress?.();
          }}
          style={{ width: CARD_WIDTH, marginHorizontal: 8 }}
          accessibilityRole="button"
          accessibilityLabel="Ver progreso del conductor"
        >
          <View className="rounded-[28px] p-5 justify-between min-h-[160px] bg-surface border border-charcoal overflow-hidden shadow-xl shadow-black/60">
            <VisualGradient tone="surface" />
            <View>
              <View className="flex-row justify-between items-center mb-2">
                <Text className="text-ash font-montserrat-semibold text-[11px] uppercase tracking-[1.2px]">Tasa de Aceptación</Text>
                <View className="w-9 h-9 rounded-xl bg-field border border-charcoal items-center justify-center">
                  <Ionicons name="trending-up-outline" size={17} color={THEME_COLORS.gold} />
                </View>
              </View>
              <View className="flex-row items-baseline mb-1">
                <Text 
                  style={{ fontVariant: ['tabular-nums'] }}
                  className="text-platinum font-display text-3xl mr-2"
                >
                  {currentStats.acceptanceRate}%
                </Text>
                <Text className="text-success font-montserrat-semibold text-xs">
                  {currentStats.acceptanceRate >= 80 ? 'Excelente' : 'A mejorar'}
                </Text>
              </View>
              <Text className="text-ash font-montserrat text-xs mt-0.5" numberOfLines={1}>
                Mantené tu tasa alta para recibir prioridad en viajes VIP.
              </Text>
            </View>

            <View className="flex-row justify-between items-center pt-3 border-t border-charcoal">
              <Text className="text-ash font-montserrat text-xs">
                Rendimiento general
              </Text>
              <View className="flex-row items-center bg-field px-3 py-1.5 rounded-full border border-charcoal">
                <Text className="text-gold font-montserrat-semibold text-[11px] uppercase mr-1">
                  Ver Progreso
                </Text>
                <Ionicons name="chevron-forward" size={12} color={THEME_COLORS.gold} />
              </View>
            </View>
          </View>
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
};

