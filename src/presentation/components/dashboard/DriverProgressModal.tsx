import React from 'react';
import {
  Modal,
  View,
  Text,
  ScrollView,
  TouchableWithoutFeedback,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { THEME_COLORS } from '../../../core/constants/theme';
import { CircleIconButton } from '../ui/CircleIconButton';
import { VisualGradient } from '../ui/VisualGradient';
import type { DashboardStats } from './DashboardCarousel';

interface DriverProgressModalProps {
  visible: boolean;
  stats?: DashboardStats;
  onClose: () => void;
}

export const DriverProgressModal = ({
  visible,
  stats,
  onClose,
}: DriverProgressModalProps) => {
  const currentStats = {
    earningsToday: Number(stats?.earningsToday) || 0,
    completedTripsToday: Number(stats?.completedTripsToday) || 0,
    acceptanceRate: Number(stats?.acceptanceRate) || 100,
    cancellationRate: Number(stats?.cancellationRate) || 0,
    rating: Number(stats?.rating) || 5.0,
    balance: Number(stats?.balance) || 0,
  };
  const isNegative = currentStats.balance < 0;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <TouchableWithoutFeedback onPress={onClose}>
        <View className="flex-1 bg-black/75 justify-end">
          <TouchableWithoutFeedback>
            <View className="bg-surface rounded-t-[32px] border-t border-charcoal max-h-[85%] pb-8 shadow-2xl relative overflow-hidden">
              <VisualGradient tone="sheet" />
              <View className="absolute top-0 left-10 right-10 h-[1.5px] bg-gold/60 pointer-events-none" />

              {/* Drag Handle Indicator */}
              <View className="w-11 h-1 bg-charcoal rounded-full self-center mt-3 mb-1" />

              {/* Header */}
              <View className="px-5 pt-3 pb-3.5 flex-row items-center justify-between border-b border-charcoal">
                <CircleIconButton
                  icon="close"
                  accessibilityLabel="Cerrar progreso"
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    onClose();
                  }}
                />

                <Text className="text-platinum font-display text-lg text-center flex-1 pr-11">
                  Rendimiento y progreso
                </Text>
              </View>

              <ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={{ paddingHorizontal: 20, paddingVertical: 16 }}
              >
                {/* Rating Card */}
                <View className="p-5 rounded-3xl bg-field border border-gold/30 items-center mb-4 overflow-hidden">
                  <VisualGradient tone="benefit" />
                  <View className="flex-row items-center mb-1">
                    <Ionicons name="star" size={30} color={THEME_COLORS.gold} />
                    <Text 
                      style={{ fontVariant: ['tabular-nums'] }}
                      className="text-platinum font-display text-4xl ml-2.5"
                    >
                      {Number(currentStats.rating || 5.0).toFixed(1)}
                    </Text>
                  </View>
                  <View className="bg-gold/15 px-3.5 py-1 rounded-full border border-gold/35 mt-1 mb-2.5">
                    <Text className="text-gold font-montserrat-bold text-[11px] tracking-[1.2px] uppercase">
                      Conductor VIP TransferBlack
                    </Text>
                  </View>
                  <Text className="text-ash font-montserrat text-xs text-center leading-4">
                    Reputación sobresaliente. Tus pasajeros destacan tu elegancia, puntualidad y servicio.
                  </Text>
                </View>

                {/* Acceptance Rate Card */}
                <View className="p-4 rounded-2xl bg-field border border-charcoal mb-3">
                  <View className="flex-row justify-between items-center mb-2">
                    <View className="flex-row items-center">
                      <Ionicons name="checkmark-circle" size={19} color={THEME_COLORS.success} />
                      <Text className="text-platinum font-montserrat-semibold text-xs uppercase tracking-wider ml-2">
                        Tasa de Aceptación
                      </Text>
                    </View>
                    <Text 
                      style={{ fontVariant: ['tabular-nums'] }}
                      className="text-platinum font-display text-base"
                    >
                      {currentStats.acceptanceRate}%
                    </Text>
                  </View>
                  {/* Progress bar */}
                  <View className="h-2 w-full bg-obsidian rounded-full overflow-hidden mb-2">
                    <View
                      style={{ width: `${Math.min(currentStats.acceptanceRate, 100)}%` }}
                      className="h-full bg-success rounded-full"
                    />
                  </View>
                  <Text className="text-ash font-montserrat text-[11px]">
                    Meta sugerida: mantenerla en 80% o más para recibir asignaciones prioritarias.
                  </Text>
                </View>

                {/* Cancellation Rate Card */}
                <View className="p-4 rounded-2xl bg-field border border-charcoal mb-3">
                  <View className="flex-row justify-between items-center mb-2">
                    <View className="flex-row items-center">
                      <Ionicons name="close-circle" size={19} color={THEME_COLORS.danger} />
                      <Text className="text-platinum font-montserrat-semibold text-xs uppercase tracking-wider ml-2">
                        Tasa de Cancelación
                      </Text>
                    </View>
                    <Text 
                      style={{ fontVariant: ['tabular-nums'] }}
                      className="text-platinum font-display text-base"
                    >
                      {currentStats.cancellationRate}%
                    </Text>
                  </View>
                  {/* Progress bar */}
                  <View className="h-2 w-full bg-obsidian rounded-full overflow-hidden mb-2">
                    <View
                      style={{ width: `${Math.min(currentStats.cancellationRate, 100)}%` }}
                      className="h-full bg-danger rounded-full"
                    />
                  </View>
                  <Text className="text-ash font-montserrat text-[11px]">
                    Mantenela por debajo del 5% para evitar penalizaciones en el sistema.
                  </Text>
                </View>

                {/* Stats Grid: Trips & Earnings */}
                <View className="flex-row gap-3 mb-4">
                  <View className="flex-1 p-4 rounded-2xl bg-field border border-charcoal">
                    <View className="flex-row items-center mb-1">
                      <Ionicons name="car-outline" size={17} color={THEME_COLORS.gold} />
                      <Text className="text-ash font-montserrat text-xs ml-1.5 uppercase">Viajes Hoy</Text>
                    </View>
                    <Text 
                      style={{ fontVariant: ['tabular-nums'] }}
                      className="text-platinum font-display text-2xl"
                      numberOfLines={1}
                      adjustsFontSizeToFit
                    >
                      {currentStats.completedTripsToday}
                    </Text>
                    <Text className="text-ash font-montserrat text-[11px] mt-1">Completados</Text>
                  </View>

                  <View
                    className={`flex-1 p-4 rounded-2xl bg-field border ${
                      isNegative ? 'border-danger/40' : 'border-gold/30'
                    }`}
                  >
                    <View className="flex-row items-center mb-1">
                      <Ionicons 
                        name={isNegative ? 'warning-outline' : 'wallet-outline'} 
                        size={17} 
                        color={isNegative ? THEME_COLORS.danger : THEME_COLORS.gold} 
                      />
                      <Text className={`font-montserrat text-xs ml-1.5 uppercase ${
                        isNegative ? 'text-danger' : 'text-ash'
                      }`} numberOfLines={1}>
                        {isNegative ? 'Saldo Actual' : 'Ganancias Hoy'}
                      </Text>
                    </View>
                    <Text 
                      style={{ fontVariant: ['tabular-nums'] }}
                      className={`font-display text-xl ${
                        isNegative ? 'text-danger' : 'text-platinum'
                      }`}
                      numberOfLines={1}
                      adjustsFontSizeToFit
                    >
                      {isNegative 
                        ? `-$${Math.abs(currentStats.balance).toLocaleString('es-AR', { minimumFractionDigits: 2 })}` 
                        : `$${(currentStats.balance > 0 ? currentStats.balance : currentStats.earningsToday).toLocaleString('es-AR', { minimumFractionDigits: 2 })}`}
                    </Text>
                    <Text className={`font-montserrat text-[11px] mt-1 ${
                      isNegative ? 'text-danger/80' : 'text-ash'
                    }`} numberOfLines={1}>
                      {isNegative ? 'Deuda comisiones' : 'Total turno'}
                    </Text>
                  </View>
                </View>

                {/* Tips Card */}
                <View className="p-4 rounded-2xl bg-field border border-charcoal">
                  <View className="flex-row items-center mb-1.5">
                    <Ionicons name="bulb-outline" size={17} color={THEME_COLORS.gold} />
                    <Text className="text-gold font-montserrat-bold text-xs ml-1.5 uppercase tracking-wider">
                      Consejo VIP para tus ingresos
                    </Text>
                  </View>
                  <Text className="text-ash font-montserrat text-xs leading-5">
                    Conducir en horarios pico (de 7 a 10 y de 18 a 21) incrementa la demanda de clientes corporativos en zonas ejecutivas.
                  </Text>
                </View>
              </ScrollView>
            </View>
          </TouchableWithoutFeedback>
        </View>
      </TouchableWithoutFeedback>
    </Modal>
  );
};

