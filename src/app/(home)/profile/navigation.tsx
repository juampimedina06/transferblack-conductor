import React, { useCallback, useEffect, useState } from 'react';
import {
  AppState,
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
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';

import { THEME_COLORS } from '@/core/constants/theme';
import {
  checkNavigationAppInstalled,
  getNavigationAppLabel,
  getNavigationAppOptions,
  type NavigationAppProvider,
} from '@/core/navigation/externalNavigation';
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

const NAVIGATION_APP_OPTIONS = getNavigationAppOptions();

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
  const [installedNavApps, setInstalledNavApps] = useState<
    Partial<Record<NavigationAppProvider, boolean>>
  >({ in_app: true });

  const refreshInstalledNavApps = useCallback(async () => {
    const entries = await Promise.all(
      NAVIGATION_APP_OPTIONS.map(async (option) => {
        const installed = await checkNavigationAppInstalled(option.provider);
        return [option.provider, installed] as const;
      })
    );
    setInstalledNavApps(Object.fromEntries(entries));
  }, []);

  useEffect(() => {
    let isCancelled = false;

    const loadInstalledNavApps = async () => {
      const entries = await Promise.all(
        NAVIGATION_APP_OPTIONS.map(async (option) => {
          const installed = await checkNavigationAppInstalled(option.provider);
          return [option.provider, installed] as const;
        })
      );
      if (!isCancelled) {
        setInstalledNavApps(Object.fromEntries(entries));
      }
    };

    void loadInstalledNavApps();
    const sub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        void refreshInstalledNavApps();
      }
    });
    return () => {
      isCancelled = true;
      sub.remove();
    };
  }, [refreshInstalledNavApps]);

  const isExternalNavigatorSelected = settings.navigationApp !== 'in_app';

  const handleSelectNavigationApp = (provider: NavigationAppProvider) => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    settings.setSetting('navigationApp', provider);
  };

  return (
    <View className="flex-1 bg-obsidian">
      <StatusBar style="light" />
      <SafeAreaView className="flex-1" edges={['top']}>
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
              Navegación y mapa
            </Text>
            <Text className="text-ash font-montserrat text-xs mt-0.5">
              Personalizá tu navegador y el estilo visual en ruta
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
              navigationApp={settings.navigationApp}
              mapVisualType={settings.mapVisualType}
              mapTrafficEnabled={settings.mapTrafficEnabled}
              autoLaunchExternalNavigation={settings.autoLaunchExternalNavigation}
              navigationVoiceEnabled={settings.navigationVoiceEnabled}
              navigationBluetoothAudio={settings.navigationBluetoothAudio}
              floatingBubbleEnabled={settings.floatingBubbleEnabled}
            />
          </View>

          {/* 1. APP DE NAVEGACIÓN */}
          <View className="mb-6">
            <Text className="text-ash font-montserrat-semibold text-[11px] uppercase tracking-[1.5px] mb-3 px-1">
              APP DE NAVEGACIÓN
            </Text>
            <MineralSurface tone="surface" accent="rhodium" className="rounded-3xl">
              {NAVIGATION_APP_OPTIONS.map((option, index) => {
                const selected = settings.navigationApp === option.provider;
                const isInstalled = installedNavApps[option.provider] !== false;
                const isLast = index === NAVIGATION_APP_OPTIONS.length - 1;

                return (
                  <View key={option.provider}>
                    <TouchableOpacity
                      onPress={() => handleSelectNavigationApp(option.provider)}
                      activeOpacity={0.75}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: selected }}
                      accessibilityLabel={`${option.label}: ${option.description}`}
                      className="flex-row items-center justify-between px-4 py-4 min-h-[60px]"
                    >
                      <View className="flex-1 mr-3">
                        <View className="flex-row items-center gap-2">
                          <Text
                            className={`font-montserrat-bold text-[15px] ${
                              selected ? 'text-gold' : 'text-platinum'
                            }`}
                          >
                            {option.label}
                          </Text>
                          {!isInstalled && option.provider !== 'in_app' && (
                            <Text className="text-ash font-montserrat text-[10px] uppercase tracking-wider">
                              No detectada
                            </Text>
                          )}
                        </View>
                        <Text className="text-ash font-montserrat text-xs mt-0.5 leading-4">
                          {option.description}
                        </Text>
                      </View>

                      <Ionicons
                        name={selected ? 'radio-button-on' : 'radio-button-off'}
                        size={21}
                        color={selected ? THEME_COLORS.gold : THEME_COLORS.ash}
                      />
                    </TouchableOpacity>
                    {(!isLast || isExternalNavigatorSelected) && (
                      <MetallicDivider tone="mineral" className="my-0" />
                    )}
                  </View>
                );
              })}

              {isExternalNavigatorSelected && (
                <NavToggleRow
                  title="Abrir navegador automáticamente"
                  subtitle={`Lanza ${getNavigationAppLabel(settings.navigationApp)} al aceptar o iniciar un viaje`}
                  value={settings.autoLaunchExternalNavigation}
                  onValueChange={(val) =>
                    settings.setSetting('autoLaunchExternalNavigation', val)
                  }
                />
              )}
            </MineralSurface>
          </View>

          {/* 2. MAPA INTERNO */}
          <View className="mb-6">
            <Text className="text-ash font-montserrat-semibold text-[11px] uppercase tracking-[1.5px] mb-3 px-1">
              MAPA INTERNO
            </Text>
            <MineralSurface tone="surface" accent="rhodium" className="rounded-3xl">
              <View className="px-4 py-4">
                <Text className="text-platinum font-montserrat-bold text-[15px]">
                  Tipo de vista
                </Text>
                <Text className="text-ash font-montserrat text-xs mt-1 leading-4 mb-3">
                  Elegí cómo se muestra el mapa principal dentro de Transfer Black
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
                subtitle="Muestra congestión y fluidez de calles en el mapa interno"
                value={settings.mapTrafficEnabled}
                onValueChange={(val) => settings.setSetting('mapTrafficEnabled', val)}
                showDivider={Platform.OS === 'android'}
              />

              {Platform.OS === 'android' && (
                <NavToggleRow
                  title="Esfera flotante al minimizar"
                  subtitle="Acceso rápido con el logo mientras navegás en otra app"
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

          {/* 3. GUÍA POR VOZ (solo cuando usa Transfer Black integrado) */}
          {!isExternalNavigatorSelected && (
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
          )}
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}
