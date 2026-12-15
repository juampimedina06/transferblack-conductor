import React from 'react';
import {
  Platform,
  ScrollView,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';

import { THEME_COLORS } from '@/core/constants/theme';
import { driverOverlay } from '@/core/overlay/driverOverlay';
import {
  MAP_PREVIEW_IMAGES,
  NavigationMapPreview,
} from '@/presentation/components/maps/NavigationMapPreview';
import { CircleIconButton } from '@/presentation/components/ui/CircleIconButton';
import { MetallicDivider } from '@/presentation/components/ui/MetallicDivider';
import { MineralSurface } from '@/presentation/components/ui/MineralSurface';
import {
  type MapVisualType,
  useDriverSettingsStore,
} from '@/presentation/settings/store/useDriverSettingsStore';

const MAP_VISUAL_OPTIONS: { value: MapVisualType; label: string }[] = [
  { value: 'standard', label: 'Estándar' },
  { value: 'satellite', label: 'Satélite' },
  { value: 'hybrid', label: 'Híbrido' },
];

interface NavToggleRowProps {
  title: string;
  subtitle: string;
  value: boolean;
  onValueChange: (next: boolean) => void;
  showDivider?: boolean;
}

const NavToggleRow: React.FC<NavToggleRowProps> = ({
  title,
  subtitle,
  value,
  onValueChange,
  showDivider = false,
}) => (
  <View>
    <View className="flex-row items-center justify-between px-4 py-4">
      <View className="flex-1 mr-4">
        <Text className="text-platinum font-montserrat-bold text-[15px]">{title}</Text>
        <Text className="text-ash font-montserrat text-xs mt-1 leading-4">
          {subtitle}
        </Text>
      </View>

      <Switch
        value={value}
        onValueChange={(next) => {
          void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
          onValueChange(next);
        }}
        trackColor={{ false: THEME_COLORS.charcoal, true: THEME_COLORS.gold }}
        thumbColor={value ? THEME_COLORS.platinum : THEME_COLORS.ash}
        ios_backgroundColor={THEME_COLORS.charcoal}
        accessibilityLabel={title}
      />
    </View>
    {showDivider ? <MetallicDivider tone="mineral" className="my-0" /> : null}
  </View>
);

export default function DriverNavigationSettingsScreen(): React.JSX.Element {
  const settings = useDriverSettingsStore();

  return (
    <View className="flex-1 bg-obsidian">
      <StatusBar style="light" />
      <SafeAreaView className="flex-1" edges={['top', 'bottom']}>
        {/* Header */}
        <View className="flex-row items-center px-5 pt-2 pb-4">
          <CircleIconButton
            icon="arrow-back"
            onPress={() => {
              void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              router.back();
            }}
            accessibilityLabel="Volver"
          />
          <View className="ml-3.5 flex-1">
            <Text className="text-platinum font-display text-xl">
              Mapa y conducción
            </Text>
            <Text className="text-ash font-montserrat text-xs mt-0.5">
              Personalizá la vista del mapa y las indicaciones en ruta
            </Text>
          </View>
        </View>

        <ScrollView
          className="flex-1"
          contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 40 }}
          showsVerticalScrollIndicator={false}
        >
          {/* Vista previa en vivo */}
          <View className="mb-6">
            <NavigationMapPreview
              mapVisualType={settings.mapVisualType}
              mapTrafficEnabled={settings.mapTrafficEnabled}
              navigationVoiceEnabled={settings.navigationVoiceEnabled}
              navigationBluetoothAudio={settings.navigationBluetoothAudio}
            />
          </View>

          {/* 1. MAPA INTERNO */}
          <View className="mb-6">
            <Text className="text-ash font-montserrat-semibold text-[11px] uppercase tracking-[1.5px] mb-3 px-1">
              VISTA DEL MAPA
            </Text>
            <MineralSurface tone="surface" accent="rhodium" className="rounded-3xl">
              <View className="px-4 py-4">
                <Text className="text-platinum font-montserrat-bold text-[15px]">
                  Tipo de mapa
                </Text>
                <Text className="text-ash font-montserrat text-xs mt-1 leading-4 mb-3">
                  Elegí cómo se muestra el mapa principal de Transfer Black
                </Text>
                <View className="flex-row gap-2.5">
                  {MAP_VISUAL_OPTIONS.map((option) => {
                    const selected = settings.mapVisualType === option.value;
                    return (
                      <TouchableOpacity
                        key={option.value}
                        onPress={() => {
                          void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                          settings.setSetting('mapVisualType', option.value);
                        }}
                        activeOpacity={0.8}
                        accessibilityRole="radio"
                        accessibilityState={{ checked: selected }}
                        accessibilityLabel={`Vista del mapa ${option.label}`}
                        className="flex-1 items-center"
                      >
                        <View
                          className={`w-full aspect-[16/11] rounded-2xl overflow-hidden border-2 ${
                            selected ? 'border-gold' : 'border-charcoal'
                          }`}
                        >
                          <Image
                            source={MAP_PREVIEW_IMAGES[option.value]}
                            style={{ width: '100%', height: '100%' }}
                            contentFit="cover"
                            cachePolicy="memory-disk"
                          />
                        </View>
                        <Text
                          className={`font-montserrat-semibold text-xs mt-2 ${
                            selected ? 'text-gold' : 'text-platinum'
                          }`}
                        >
                          {option.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>

              <MetallicDivider tone="mineral" className="my-0" />

              <NavToggleRow
                title="Tráfico en tiempo real"
                subtitle="Muestra congestión y fluidez de calles en el mapa"
                value={settings.mapTrafficEnabled}
                onValueChange={(val) => settings.setSetting('mapTrafficEnabled', val)}
                showDivider
              />

              <NavToggleRow
                title="Capa de Zonas Rojas"
                subtitle="Mostrar zonas de riesgo oficiales y alertas de colegas"
                value={settings.showRedZonesLayer}
                onValueChange={(val) => settings.setSetting('showRedZonesLayer', val)}
                showDivider={Platform.OS === 'android'}
              />

              {Platform.OS === 'android' && (
                <NavToggleRow
                  title="Esfera flotante al minimizar"
                  subtitle="Acceso rápido con el logo mientras estás en línea"
                  value={settings.floatingBubbleEnabled}
                  onValueChange={(val) => {
                    settings.setSetting('floatingBubbleEnabled', val);
                    if (!val) {
                      void driverOverlay.hideFloatingBubble();
                    }
                  }}
                />
              )}
            </MineralSurface>
          </View>

          {/* 2. AUDIO EN RUTA */}
          <View className="mb-6">
            <Text className="text-ash font-montserrat-semibold text-[11px] uppercase tracking-[1.5px] mb-3 px-1">
              AUDIO EN RUTA
            </Text>
            <MineralSurface tone="surface" accent="rhodium" className="rounded-3xl">
              <NavToggleRow
                title="Indicaciones por voz"
                subtitle="Guía hablada giro a giro en el mapa integrado"
                value={settings.navigationVoiceEnabled}
                onValueChange={(val) =>
                  settings.setSetting('navigationVoiceEnabled', val)
                }
                showDivider
              />
              <NavToggleRow
                title="Audio por Bluetooth"
                subtitle="Enviar voz de navegación al estéreo del vehículo"
                value={settings.navigationBluetoothAudio}
                onValueChange={(val) =>
                  settings.setSetting('navigationBluetoothAudio', val)
                }
              />
            </MineralSurface>
          </View>
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}
