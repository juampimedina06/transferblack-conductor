import React from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import { Image, type ImageSource } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';

import { THEME_COLORS } from '@/core/constants/theme';
import {
  getNavigationAppLabel,
  type NavigationAppProvider,
} from '@/core/navigation/externalNavigation';
import type { MapVisualType } from '@/presentation/settings/store/useDriverSettingsStore';

export interface NavigationMapPreviewProps {
  navigationApp: NavigationAppProvider;
  mapVisualType: MapVisualType;
  mapTrafficEnabled: boolean;
  autoLaunchExternalNavigation: boolean;
  navigationVoiceEnabled: boolean;
  navigationBluetoothAudio: boolean;
  floatingBubbleEnabled: boolean;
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

function getExternalProviderAccent(provider: NavigationAppProvider): {
  color: string;
  bgClass: string;
  borderClass: string;
  icon: keyof typeof Ionicons.glyphMap;
  subtitle: string;
} {
  switch (provider) {
    case 'waze':
      return {
        color: '#38BDF8',
        bgClass: 'bg-[#0C2230]/95',
        borderClass: 'border-[#38BDF8]/40',
        icon: 'navigate-circle',
        subtitle: 'Alertas de tráfico en vivo',
      };
    case 'google_maps':
      return {
        color: '#34D399',
        bgClass: 'bg-[#0C261E]/95',
        borderClass: 'border-[#34D399]/40',
        icon: 'map',
        subtitle: 'Soporte de paradas intermedias',
      };
    case 'apple_maps':
      return {
        color: '#E2E8F0',
        bgClass: 'bg-[#181C24]/95',
        borderClass: 'border-white/25',
        icon: 'compass',
        subtitle: 'Navegación nativa de iOS',
      };
    default:
      return {
        color: '#276EF1',
        bgClass: 'bg-[#111622]/95',
        borderClass: 'border-white/15',
        icon: 'navigate',
        subtitle: 'Guía 3D dentro de Transfer Black',
      };
  }
}

export const NavigationMapPreview: React.FC<NavigationMapPreviewProps> = ({
  navigationApp,
  mapVisualType,
  mapTrafficEnabled,
  autoLaunchExternalNavigation,
  navigationVoiceEnabled,
  navigationBluetoothAudio,
  floatingBubbleEnabled,
}) => {
  const isExternal = navigationApp !== 'in_app';
  const providerMeta = getExternalProviderAccent(navigationApp);

  return (
    <View
      className="rounded-3xl overflow-hidden border border-charcoal bg-obsidian"
      accessibilityRole="image"
      accessibilityLabel={`Vista previa del mapa en modo ${MAP_VISUAL_LABELS[mapVisualType]} con navegación ${getNavigationAppLabel(navigationApp)}`}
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

        {/* HUD Superior según app de navegación elegida */}
        <View className="absolute top-3 left-3 right-3">
          {!isExternal ? (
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
          ) : (
            <View
              className={`flex-row items-center justify-between px-3.5 py-2.5 rounded-2xl border ${providerMeta.bgClass} ${providerMeta.borderClass}`}
            >
              <View className="flex-row items-center flex-1 mr-2">
                <Ionicons
                  name={providerMeta.icon}
                  size={20}
                  color={providerMeta.color}
                />
                <View className="ml-2.5 flex-1">
                  <Text
                    numberOfLines={1}
                    className="text-platinum font-montserrat-bold text-xs"
                  >
                    Navegando en {getNavigationAppLabel(navigationApp)}
                  </Text>
                  <Text
                    numberOfLines={1}
                    className="text-ash font-montserrat text-[11px]"
                  >
                    {providerMeta.subtitle}
                  </Text>
                </View>
              </View>

              {autoLaunchExternalNavigation && (
                <View className="px-2 py-0.5 rounded-full bg-gold/15 border border-gold/40">
                  <Text className="text-gold font-montserrat-semibold text-[10px]">
                    AUTO
                  </Text>
                </View>
              )}
            </View>
          )}
        </View>

        {/* Mini esfera flotante de retorno (solo cuando usa navegador externo en Android) */}
        {Platform.OS === 'android' && isExternal && floatingBubbleEnabled && (
          <View className="absolute right-3 bottom-12 w-9 h-9 rounded-full bg-obsidian/95 border border-gold items-center justify-center">
            <Ionicons name="car-sport" size={15} color={THEME_COLORS.gold} />
          </View>
        )}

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
