import React from 'react';
import { View, Text } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { THEME_COLORS } from '@/core/constants/theme';
import { DriverVehicle } from '@/core/driver/interface/driver.interface';
import { MineralSurface } from '@/presentation/components/ui/MineralSurface';
import { VehiclePreviewImage } from '@/presentation/components/vehicle/VehiclePreviewImage';
import { useVehicleCatalog } from '@/presentation/vehicle/hooks/useVehicleCatalog';

interface VehicleCardProps {
  vehicle: DriverVehicle | null;
}

export function VehicleCard({ vehicle }: VehicleCardProps) {
  const { data: catalogData } = useVehicleCatalog();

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
    </MineralSurface>
  );
}
