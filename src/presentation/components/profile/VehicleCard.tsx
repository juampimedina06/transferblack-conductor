import React from 'react';
import { ActivityIndicator, Alert, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';

import { THEME_COLORS } from '@/core/constants/theme';
import { DriverVehicle } from '@/core/driver/interface/driver.interface';
import type { DriverVehicleWithDocsDto } from '@/core/vehicle/interface/vehicleChange.interface';
import { MetallicDivider } from '@/presentation/components/ui/MetallicDivider';
import { MineralSurface } from '@/presentation/components/ui/MineralSurface';
import { StatusPill } from '@/presentation/components/ui/StatusPill';
import { VehiclePreviewImage } from '@/presentation/components/vehicle/VehiclePreviewImage';
import { useVehicleCatalog } from '@/presentation/vehicle/hooks/useVehicleCatalog';

interface VehicleCardProps {
  vehicle: DriverVehicle | null;
  pendingVehicle?: DriverVehicleWithDocsDto | null;
  rejectedVehicle?: DriverVehicleWithDocsDto | null;
  isCancellingPending?: boolean;
  onChangeVehiclePress?: () => void;
  onCancelPendingPress?: () => void;
  onRetryRejectedPress?: () => void;
}

export function VehicleCard({
  vehicle,
  pendingVehicle = null,
  rejectedVehicle = null,
  isCancellingPending = false,
  onChangeVehiclePress,
  onCancelPendingPress,
  onRetryRejectedPress,
}: VehicleCardProps) {
  const { data: catalogData } = useVehicleCatalog();

  const handleConfirmCancel = (): void => {
    if (!onCancelPendingPress || isCancellingPending) return;
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    Alert.alert(
      'Cancelar cambio de vehículo',
      '¿Querés cancelar la solicitud en revisión? Tu vehículo actual seguirá activo sin cambios.',
      [
        { text: 'Mantener solicitud', style: 'cancel' },
        {
          text: 'Cancelar solicitud',
          style: 'destructive',
          onPress: onCancelPendingPress,
        },
      ]
    );
  };

  if (!vehicle) {
    return (
      <MineralSurface tone="surface" accent="rhodium" className="rounded-3xl p-5">
        <View className="flex-row items-center justify-between mb-3.5">
          <Text className="text-ash font-montserrat-semibold text-[11px] uppercase tracking-[1.2px]">
            Vehículo activo
          </Text>
          <MineralSurface tone="field" accent="none" className="px-3 py-1 rounded-xl">
            <Text className="text-ash font-montserrat-semibold text-[11px] uppercase tracking-wider">
              Sin asignar
            </Text>
          </MineralSurface>
        </View>
        <View className="flex-row items-center">
          <View className="w-12 h-12 rounded-2xl bg-field border border-charcoal items-center justify-center mr-3.5">
            <Ionicons name="car-outline" size={22} color={THEME_COLORS.ash} />
          </View>
          <View className="flex-1">
            <Text className="text-platinum font-montserrat-bold text-base">
              Sin vehículo asignado
            </Text>
            <Text className="text-ash font-montserrat text-xs mt-0.5 leading-4">
              Contactá a soporte para vincular tu unidad.
            </Text>
          </View>
        </View>
      </MineralSurface>
    );
  }

  const details = [
    vehicle.year ? String(vehicle.year) : null,
    vehicle.color || null,
    vehicle.vehicleType || null,
  ]
    .filter(Boolean)
    .join(' · ');

  const rejectedDocsCount =
    rejectedVehicle?.documents?.filter((d) => d.status === 'rejected').length ?? 0;

  return (
    <MineralSurface tone="surface" accent="rhodium" className="rounded-3xl p-5">
      <View className="flex-row items-center justify-between mb-4">
        <Text className="text-ash font-montserrat-semibold text-[11px] uppercase tracking-[1.2px]">
          Vehículo activo
        </Text>
        <MineralSurface
          tone="field"
          accent="rhodium"
          className="px-3.5 py-1.5 rounded-xl border-ash/30"
        >
          <Text
            className="text-platinum font-montserrat-bold text-xs tracking-[1.8px] uppercase"
            style={{ fontVariant: ['tabular-nums'] }}
          >
            {vehicle.plate}
          </Text>
        </MineralSurface>
      </View>

      <View className="flex-row items-center">
        <View className="w-12 h-12 rounded-2xl bg-field border border-charcoal items-center justify-center mr-3.5">
          <Ionicons name="car-outline" size={22} color={THEME_COLORS.gold} />
        </View>
        <View className="flex-1">
          <Text
            className="text-platinum font-montserrat-bold text-lg"
            numberOfLines={1}
          >
            {vehicle.brand} {vehicle.model}
          </Text>
          {details ? (
            <Text
              className="text-ash font-montserrat text-xs mt-0.5 capitalize"
              numberOfLines={1}
              style={{ fontVariant: ['tabular-nums'] }}
            >
              {details}
            </Text>
          ) : null}
        </View>
      </View>

      <VehiclePreviewImage
        brand={vehicle.brand}
        model={vehicle.model}
        color={vehicle.color}
        vehicleType={vehicle.vehicleType}
        catalogSlug={vehicle.catalogSlug}
        explicitImageUrl={vehicle.imageUrl}
        catalog={catalogData?.models}
        cdnBaseUrl={catalogData?.cdnBaseUrl}
        height={118}
        className="mt-4"
      />

      {/* Estado de solicitud pendiente */}
      {pendingVehicle ? (
        <View className="mt-4">
          <MetallicDivider tone="mineral" className="mb-3.5" />
          <View className="flex-row items-center justify-between mb-1.5">
            <Text className="text-platinum font-montserrat-bold text-sm flex-1 mr-2">
              {pendingVehicle.brand} {pendingVehicle.model} · {pendingVehicle.plate}
            </Text>
            <StatusPill label="EN REVISIÓN" variant="amber" className="px-2.5 py-0.5" />
          </View>
          <Text className="text-ash font-montserrat text-xs leading-4 mb-3">
            Tu solicitud de cambio está siendo revisada por Operaciones. Seguís operando
            normalmente con tu auto actual.
          </Text>
          {onCancelPendingPress ? (
            <TouchableOpacity
              onPress={handleConfirmCancel}
              disabled={isCancellingPending}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityLabel="Cancelar solicitud de cambio de vehículo"
              className="h-11 rounded-full bg-field border border-charcoal items-center justify-center flex-row gap-2"
            >
              {isCancellingPending ? (
                <ActivityIndicator size="small" color={THEME_COLORS.ash} />
              ) : (
                <Text className="text-ash font-montserrat-semibold text-xs">
                  Cancelar solicitud pendiente
                </Text>
              )}
            </TouchableOpacity>
          ) : null}
        </View>
      ) : rejectedVehicle ? (
        <View className="mt-4">
          <MetallicDivider tone="mineral" className="mb-3.5" />
          <View className="flex-row items-center justify-between mb-1.5">
            <Text className="text-platinum font-montserrat-bold text-sm flex-1 mr-2">
              {rejectedVehicle.brand} {rejectedVehicle.model} · {rejectedVehicle.plate}
            </Text>
            <StatusPill label="OBSERVADO" variant="garnet" className="px-2.5 py-0.5" />
          </View>
          <Text className="text-danger font-montserrat text-xs leading-4 mb-3">
            {rejectedVehicle.rejectionReason ||
              (rejectedDocsCount > 0
                ? `${rejectedDocsCount} documento${rejectedDocsCount > 1 ? 's' : ''} observado${rejectedDocsCount > 1 ? 's' : ''}. Corregilo para continuar.`
                : 'La solicitud anterior fue rechazada. Revisá los papeles y volvé a enviarla.')}
          </Text>
          <View className="flex-row gap-2.5">
            {onRetryRejectedPress ? (
              <TouchableOpacity
                onPress={() => {
                  void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  onRetryRejectedPress();
                }}
                activeOpacity={0.85}
                accessibilityRole="button"
                accessibilityLabel="Corregir y reenviar solicitud de cambio de vehículo"
                className="flex-1 h-11 rounded-full bg-gold items-center justify-center"
              >
                <Text className="text-obsidian font-montserrat-bold text-xs">
                  Corregir y reenviar
                </Text>
              </TouchableOpacity>
            ) : null}
            {onChangeVehiclePress ? (
              <TouchableOpacity
                onPress={() => {
                  void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  onChangeVehiclePress();
                }}
                activeOpacity={0.8}
                accessibilityRole="button"
                accessibilityLabel="Cargar otro vehículo"
                className="h-11 px-4 rounded-full bg-field border border-charcoal items-center justify-center"
              >
                <Text className="text-platinum font-montserrat-semibold text-xs">
                  Otro auto
                </Text>
              </TouchableOpacity>
            ) : null}
          </View>
        </View>
      ) : onChangeVehiclePress ? (
        <View className="mt-4">
          <MetallicDivider tone="mineral" className="mb-3.5" />
          <TouchableOpacity
            onPress={() => {
              void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              onChangeVehiclePress();
            }}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel="Cambiar vehículo registrado"
            className="h-11 rounded-full bg-field border border-charcoal items-center justify-center flex-row gap-2"
          >
            <Ionicons name="swap-horizontal-outline" size={16} color={THEME_COLORS.gold} />
            <Text className="text-gold font-montserrat-bold text-xs">
              Cambiar vehículo
            </Text>
          </TouchableOpacity>
        </View>
      ) : null}
    </MineralSurface>
  );
}
