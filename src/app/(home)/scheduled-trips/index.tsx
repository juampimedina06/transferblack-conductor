import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  FlatList,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useQuery } from '@tanstack/react-query';
import { getDriverScheduledTrips } from '@/core/trip/actions/trip.actions';
import { DriverScheduledTrip } from '@/core/trip/interface/trip.interface';
import { THEME_COLORS } from '@/core/constants/theme';
import { ScheduledTripCard } from '@/presentation/components/scheduled-trips/ScheduledTripCard';
import { ScheduledTripSkeleton } from '@/presentation/components/scheduled-trips/ScheduledTripSkeleton';
import { ScheduledTripDetailModal } from '@/presentation/components/scheduled-trips/ScheduledTripDetailModal';
import * as Haptics from 'expo-haptics';
import { CircleIconButton } from '@/presentation/components/ui/CircleIconButton';
import { VisualGradient } from '@/presentation/components/ui/VisualGradient';

export default function ScheduledTripsScreen() {
  const [selectedTripId, setSelectedTripId] = useState<string | null>(null);
  const [isDetailVisible, setIsDetailVisible] = useState<boolean>(false);

  const {
    data: trips = [],
    isLoading,
    isRefetching,
    error,
    refetch,
  } = useQuery({
    queryKey: ['driver', 'scheduled-trips'],
    queryFn: async () => {
      const data = await getDriverScheduledTrips();
      return [...data].sort(
        (a, b) => new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime()
      );
    },
    staleTime: 1000 * 60 * 2,
  });

  const errorMsg = error
    ? (error as any).message || 'No se pudieron cargar las reservas programadas.'
    : null;

  const totalNetProjected = useMemo(
    () => trips.reduce((acc, item) => acc + Number(item.netEarnings || 0), 0),
    [trips]
  );

  const recurringCount = useMemo(
    () => trips.filter((item) => item.isRecurring).length,
    [trips]
  );

  const selectedTripSummary = useMemo(
    () => trips.find((t) => t.id === selectedTripId) ?? null,
    [selectedTripId, trips]
  );

  const handleCardPress = (trip: DriverScheduledTrip): void => {
    setSelectedTripId(trip.id);
    setIsDetailVisible(true);
  };

  const handleCloseDetail = (): void => {
    setIsDetailVisible(false);
    setSelectedTripId(null);
  };

  return (
    <View className="flex-1 bg-obsidian">
      <StatusBar style="light" />

      <SafeAreaView className="flex-1" edges={['top', 'bottom']}>
        {/* Executive Top Header */}
        <View className="flex-row items-center justify-between px-5 py-3.5 border-b border-charcoal">
          <View className="flex-row items-center flex-1 mr-3">
            <CircleIconButton
              icon="arrow-back"
              accessibilityLabel="Volver al dashboard"
              className="mr-3.5"
              onPress={() => {
                void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                router.back();
              }}
            />
            <View className="flex-1">
              <Text className="text-gold font-montserrat-semibold text-[10px] uppercase tracking-[1.4px] mb-0.5">
                AGENDA EJECUTIVA
              </Text>
              <Text className="text-platinum font-display text-xl">
                Mis Reservas
              </Text>
            </View>
          </View>

          <View className="flex-row items-center bg-surface border border-gold/40 px-3 py-1.5 rounded-full">
            <Ionicons name="calendar-outline" size={14} color={THEME_COLORS.gold} />
            <Text
              className="text-gold font-montserrat-bold text-xs ml-1.5"
              style={{ fontVariant: ['tabular-nums'] }}
            >
              {trips.length} {trips.length === 1 ? 'Viaje' : 'Viajes'}
            </Text>
          </View>
        </View>

        {/* Content Area */}
        <View className="flex-1 px-4 pt-4">
          {isLoading ? (
            <ScheduledTripSkeleton />
          ) : errorMsg ? (
            <View className="flex-1 items-center justify-center px-4">
              <View className="rounded-3xl p-7 items-center justify-center w-full max-w-[340px] bg-surface border border-danger/40 overflow-hidden">
                <VisualGradient tone="surface" />
                <View className="w-16 h-16 rounded-2xl bg-danger/15 border border-danger/40 items-center justify-center mb-4">
                  <Ionicons name="alert-circle-outline" size={32} color={THEME_COLORS.danger} />
                </View>
                <Text className="text-platinum font-display text-lg mb-2 text-center">
                  Error al cargar reservas
                </Text>
                <Text className="text-ash font-montserrat text-xs text-center mb-6 leading-5">
                  {errorMsg}
                </Text>
                <TouchableOpacity
                  onPress={() => {
                    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                    void refetch();
                  }}
                  className="bg-gold w-full h-12 rounded-full items-center justify-center overflow-hidden active:opacity-90"
                >
                  <VisualGradient tone="electrum" />
                  <Text className="text-obsidian font-montserrat-bold text-sm">
                    Reintentar
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          ) : trips.length === 0 ? (
            <View className="flex-1 items-center justify-center px-4 pb-12">
              <View className="rounded-[28px] p-7 items-center justify-center bg-surface border border-charcoal w-full max-w-[350px] overflow-hidden">
                <VisualGradient tone="benefit" />
                {/* Image slot: scheduled-trips empty state illustration (recomendado 16:10 o 200x140 transparente, ej. calendario ejecutivo o auto VIP) */}
                <View className="w-full h-32 rounded-2xl bg-field border border-charcoal items-center justify-center mb-5">
                  <Ionicons name="calendar-clear-outline" size={38} color={THEME_COLORS.gold} />
                </View>
                <View className="bg-field border border-gold/35 px-3 py-1 rounded-full mb-3">
                  <Text className="text-gold font-montserrat-bold text-[10px] uppercase tracking-[1.4px]">
                    AGENDA DESPEJADA
                  </Text>
                </View>
                <Text className="text-platinum font-display text-xl mb-2 text-center">
                  Sin reservas programadas
                </Text>
                <Text className="text-ash font-montserrat text-xs text-center leading-5 mb-6">
                  Cuando la central ejecutiva te asigne un traslado corporativo o abono recurrente, aparecerá detallado en esta agenda.
                </Text>
                <TouchableOpacity
                  onPress={() => {
                    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    void refetch();
                  }}
                  className="flex-row items-center bg-field border border-charcoal px-5 py-3 rounded-full active:opacity-80"
                >
                  <Ionicons name="refresh" size={14} color={THEME_COLORS.gold} />
                  <Text className="text-platinum font-montserrat-semibold text-xs ml-2">
                    Actualizar agenda
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          ) : (
            <FlatList
              data={trips}
              keyExtractor={(item) => item.id}
              ListHeaderComponent={
                <View className="mb-4">
                  <View className="rounded-3xl p-4 bg-surface border border-gold/35 overflow-hidden">
                    <VisualGradient tone="benefit" />
                    <View className="flex-row items-center justify-between">
                      <View className="flex-1 mr-3">
                        <Text className="text-gold font-montserrat-semibold text-[10px] uppercase tracking-[1.4px] mb-1">
                          INGRESOS PROYECTADOS EN AGENDA
                        </Text>
                        <Text
                          className="text-platinum font-display text-2xl"
                          style={{ fontVariant: ['tabular-nums'] }}
                        >
                          ${totalNetProjected.toLocaleString('es-AR')}
                          <Text className="text-ash font-montserrat-medium text-xs"> ARS</Text>
                        </Text>
                      </View>
                      <View className="items-end bg-field border border-charcoal px-3.5 py-2 rounded-2xl">
                        <Text className="text-ash font-montserrat-semibold text-[10px] uppercase tracking-wider">
                          Modalidad
                        </Text>
                        <Text className="text-gold font-montserrat-bold text-xs mt-0.5">
                          {recurringCount > 0
                            ? `${recurringCount} Abono${recurringCount > 1 ? 's' : ''} VIP`
                            : 'Traslados VIP'}
                        </Text>
                      </View>
                    </View>
                  </View>
                </View>
              }
              renderItem={({ item }) => (
                <ScheduledTripCard trip={item} onPress={handleCardPress} />
              )}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{ paddingBottom: 28 }}
              refreshControl={
                <RefreshControl
                  refreshing={isRefetching}
                  onRefresh={() => {
                    void refetch();
                  }}
                  tintColor={THEME_COLORS.gold}
                  colors={[THEME_COLORS.gold]}
                />
              }
            />
          )}
        </View>

        {/* Anticipated Detail Modal */}
        <ScheduledTripDetailModal
          tripId={selectedTripId}
          summaryTrip={selectedTripSummary}
          visible={isDetailVisible}
          onClose={handleCloseDetail}
        />
      </SafeAreaView>
    </View>
  );
}
