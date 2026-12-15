import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Image, type ImageSource } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';

import { THEME_COLORS } from '@/core/constants/theme';
import type { MapVisualType } from '@/presentation/settings/store/useDriverSettingsStore';

export interface NavigationMapPreviewProps {
  mapVisualType: MapVisualType;
  mapTrafficEnabled: boolean;
  navigationVoiceEnabled: boolean;
  navigationBluetoothAudio: boolean;
}

export const MAP_PREVIEW_IMAGES: Record<MapVisualType, ImageSource> = {
  standard: require('../../../../assets/images/maps/preview-standard.jpg') as ImageSource,
  satellite: require('../../../../assets/images/maps/preview-satellite.jpg') as ImageSource,
  hybrid: require('../../../../assets/images/maps/preview-hybrid.jpg') as ImageSource,
};

const MAP_VISUAL_LABELS: Record<MapVisualType, string> = {
  standard: 'Estándar',
  satellite: 'Satélite',
  hybrid: 'Híbrido',
};

export const NavigationMapPreview: React.FC<NavigationMapPreviewProps> = ({
  mapVisualType,
  mapTrafficEnabled,
  navigationVoiceEnabled,
  navigationBluetoothAudio,
}) => {
  return (
    <View
      className="rounded-3xl overflow-hidden border border-charcoal bg-obsidian"
      accessibilityRole="image"
      accessibilityLabel={`Vista previa del mapa en modo ${MAP_VISUAL_LABELS[mapVisualType]}`}
    >
      <View className="h-[220px] w-full relative">
        <Image
          source={MAP_PREVIEW_IMAGES[mapVisualType]}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          transition={220}
          cachePolicy="memory-disk"
        />

        {/* Scrim sutil superior e inferior para garantizar legibilidad sobre foto satelital */}
        <View
          pointerEvents="none"
          className="absolute inset-x-0 top-0 h-20 bg-black/35"
        />
        <View
          pointerEvents="none"
          className="absolute inset-x-0 bottom-0 h-16 bg-black/65"
        />

        {/* HUD Superior de navegación integrada Transfer Black 3D */}
        <View className="absolute top-3 left-3 right-3">
          <View className="flex-row items-center justify-between px-3.5 py-2.5 rounded-2xl bg-[#111622]/95 border border-white/15">
            <View className="flex-row items-center flex-1 mr-2">
              <View className="w-8 h-8 rounded-xl bg-[#276EF1]/20 items-center justify-center mr-2.5">
                <Ionicons name="arrow-redo" size={17} color="#FFFFFF" />
              </View>
              <View className="flex-1">
                <Text
                  numberOfLines={1}
                  className="text-white font-montserrat-bold text-xs"
                >
                  250 m · Girá a la derecha
                </Text>
                <Text
                  numberOfLines={1}
                  className="text-ash font-montserrat text-[11px]"
                >
                  hacia Av. Colón · Transfer Black 3D
                </Text>
              </View>
            </View>

            <View className="flex-row items-center gap-1.5">
              {navigationBluetoothAudio && navigationVoiceEnabled && (
                <Ionicons name="bluetooth" size={14} color="#38BDF8" />
              )}
              <Ionicons
                name={navigationVoiceEnabled ? 'volume-high' : 'volume-mute'}
                size={16}
                color={navigationVoiceEnabled ? THEME_COLORS.gold : THEME_COLORS.ash}
              />
            </View>
          </View>
        </View>

        {/* Pie con resumen activo + indicador de tráfico en vivo */}
        <View className="absolute bottom-3 left-3.5 right-3.5 flex-row items-center justify-between">
          <View className="flex-row items-center gap-2">
            <Text className="text-white font-montserrat-semibold text-xs">
              Vista: {MAP_VISUAL_LABELS[mapVisualType]}
            </Text>
            {mapTrafficEnabled && (
              <View className="flex-row items-center gap-1 px-2 py-0.5 rounded-full bg-black/70 border border-white/15">
                <View className="w-1.5 h-1.5 rounded-full bg-[#22C55E]" />
                <View className="w-1.5 h-1.5 rounded-full bg-[#F59E0B]" />
                <View className="w-1.5 h-1.5 rounded-full bg-[#EF4444]" />
                <Text className="text-platinum font-montserrat-semibold text-[10px] ml-0.5">
                  Tráfico
                </Text>
              </View>
            )}
          </View>

          <Text className="text-white/75 font-montserrat text-[10px] uppercase tracking-wider">
            Referencia
          </Text>
        </View>
      </View>
    </View>
  );
};
