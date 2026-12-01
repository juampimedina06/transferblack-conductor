import React from 'react';
import { View, Text } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { THEME_COLORS } from '@/core/constants/theme';
import { DriverVehicle } from '@/core/driver/interface/driver.interface';

interface VehicleCardProps {
  vehicle: DriverVehicle | null;
}

export function VehicleCard({ vehicle }: VehicleCardProps) {
  if (!vehicle) {
    return (
      <View className="rounded-3xl bg-surface border border-charcoal p-5">
        <View className="flex-row items-center justify-between mb-3.5">
          <Text className="text-ash font-montserrat-semibold text-[11px] uppercase tracking-[1.2px]">
            Vehículo activo
          </Text>
          <View className="px-3 py-1 rounded-xl bg-field border border-charcoal">
            <Text className="text-ash font-montserrat-semibold text-[11px] uppercase tracking-wider">
              Sin asignar
            </Text>
          </View>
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
      </View>
    );
  }

  const details = [
    vehicle.year ? String(vehicle.year) : null,
    vehicle.color || null,
    vehicle.vehicleType || null,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <View className="rounded-3xl bg-surface border border-charcoal p-5">
      <View className="flex-row items-center justify-between mb-4">
        <Text className="text-ash font-montserrat-semibold text-[11px] uppercase tracking-[1.2px]">
          Vehículo activo
        </Text>
        <View className="px-3.5 py-1.5 rounded-xl bg-field border border-charcoal">
          <Text
            className="text-platinum font-montserrat-bold text-xs tracking-[1.5px] uppercase"
            style={{ fontVariant: ['tabular-nums'] }}
          >
            {vehicle.plate}
          </Text>
        </View>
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
            <Text className="text-ash font-montserrat text-xs mt-0.5 capitalize" numberOfLines={1}>
              {details}
            </Text>
          ) : null}
        </View>
      </View>

      {/* Image slot: Foto del vehículo del conductor (reemplazar este contenedor con <Image /> 16:7 cuando esté disponible) */}
      <View className="mt-4 h-16 rounded-2xl bg-field/60 border border-dashed border-charcoal flex-row items-center justify-center px-3">
        <Ionicons name="image-outline" size={16} color={THEME_COLORS.ashMuted} />
        <Text className="text-ash-muted font-montserrat-medium text-[11px] ml-2">
          Espacio reservado para foto del vehículo
        </Text>
      </View>
    </View>
  );
}
