import React from 'react';
import {
  ScrollView,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';

import { THEME_COLORS } from '@/core/constants/theme';
import { CircleIconButton } from '@/presentation/components/ui/CircleIconButton';
import { MetallicDivider } from '@/presentation/components/ui/MetallicDivider';
import { MineralSurface } from '@/presentation/components/ui/MineralSurface';
import {
  type PeerAlertRadiusKm,
  useDriverSettingsStore,
} from '@/presentation/settings/store/useDriverSettingsStore';

const RADIUS_OPTIONS: { value: PeerAlertRadiusKm; label: string }[] = [
  { value: 3, label: '3 km' },
  { value: 5, label: '5 km' },
  { value: 10, label: '10 km' },
];

export default function DriverSafetySettingsScreen(): React.JSX.Element {
  const settings = useDriverSettingsStore();

  return (
    <View className="flex-1 bg-obsidian">
      <StatusBar style="light" />
      <SafeAreaView className="flex-1" edges={['top', 'bottom']}>
        <View className="flex-row items-center px-5 pt-2 pb-4">
          <CircleIconButton
            icon="arrow-back"
            accessibilityLabel="Volver a configuración"
            onPress={() => {
              void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              router.back();
            }}
          />
          <View className="ml-3.5 flex-1">
            <Text className="text-platinum font-display text-xl">
              Seguridad y compañeros
            </Text>
            <Text className="text-ash font-montserrat text-xs mt-0.5">
              Red de respaldo entre conductores en ruta
            </Text>
          </View>
        </View>

        <ScrollView
          className="flex-1"
          contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 40 }}
          showsVerticalScrollIndicator={false}
        >
          <View className="mb-6">
            <Text className="text-ash font-montserrat-semibold text-[11px] uppercase tracking-[1.5px] mb-3 px-1">
              RESPALDO EN RUTA
            </Text>
            <MineralSurface tone="surface" accent="rhodium" className="rounded-3xl">
              <View className="flex-row items-center justify-between px-4 py-4">
                <View className="flex-1 mr-4">
                  <Text className="text-platinum font-montserrat-bold text-[15px]">
                    Alertas de respaldo cercanas
                  </Text>
                  <Text className="text-ash font-montserrat text-xs mt-1 leading-4">
                    Recibí pedidos de retaguardia de otros conductores cercanos
                  </Text>
                </View>

                <Switch
                  value={settings.peerSafetyAlertsEnabled}
                  onValueChange={(next) => {
                    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    settings.setSetting('peerSafetyAlertsEnabled', next);
                  }}
                  trackColor={{ false: THEME_COLORS.charcoal, true: THEME_COLORS.gold }}
                  thumbColor={
                    settings.peerSafetyAlertsEnabled ? THEME_COLORS.platinum : THEME_COLORS.ash
                  }
                  ios_backgroundColor={THEME_COLORS.charcoal}
                  accessibilityLabel="Alertas de respaldo cercanas"
                />
              </View>

              <MetallicDivider tone="mineral" className="my-0" />

              <View className="px-4 py-4">
                <Text className="text-platinum font-montserrat-bold text-[15px]">
                  Radio de aviso silencioso
                </Text>
                <Text className="text-ash font-montserrat text-xs mt-1 leading-4 mb-3">
                  Distancia máxima para alertar compañeros con el botón de cara feliz
                </Text>
                <View className="flex-row gap-2.5">
                  {RADIUS_OPTIONS.map((option) => {
                    const selected = settings.peerSafetyRadiusKm === option.value;
                    return (
                      <TouchableOpacity
                        key={option.value}
                        onPress={() => {
                          void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                          settings.setSetting('peerSafetyRadiusKm', option.value);
                        }}
                        activeOpacity={0.8}
                        accessibilityRole="button"
                        accessibilityState={{ selected }}
                        className={`flex-1 h-11 rounded-full items-center justify-center border ${
                          selected
                            ? 'bg-warning-surface border-gold'
                            : 'bg-field border-charcoal'
                        }`}
                      >
                        <Text
                          className={`font-montserrat-semibold text-sm ${
                            selected ? 'text-gold' : 'text-platinum'
                          }`}
                          style={{ fontVariant: ['tabular-nums'] }}
                        >
                          {option.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            </MineralSurface>
          </View>
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}
