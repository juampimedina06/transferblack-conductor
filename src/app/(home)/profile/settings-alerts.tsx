import React, { useState } from 'react';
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
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';

import { THEME_COLORS } from '@/core/constants/theme';
import { CircleIconButton } from '@/presentation/components/ui/CircleIconButton';
import { MetallicDivider } from '@/presentation/components/ui/MetallicDivider';
import { MineralSurface } from '@/presentation/components/ui/MineralSurface';
import {
  type OfferSoundTone,
  type VibrationIntensity,
  useDriverSettingsStore,
} from '@/presentation/settings/store/useDriverSettingsStore';
import { offerAlarmService } from '@/presentation/trip/services/offerAlarmService';

const SOUND_TONE_OPTIONS: {
  value: OfferSoundTone;
  label: string;
  description: string;
}[] = [
  { value: 'transfer_black', label: 'Transfer Black', description: 'Tono principal' },
  { value: 'transfer_black_male', label: 'Transfer Black (Hombre)', description: 'Voz secundaria' },
  { value: 'chill', label: 'Chill', description: 'Timbre suave y relajado' },
];

const VIBRATION_OPTIONS: { value: VibrationIntensity; label: string }[] = [
  { value: 'subtle', label: 'Suave' },
  { value: 'normal', label: 'Normal' },
  { value: 'strong', label: 'Intensa' },
];

interface AlertToggleRowProps {
  title: string;
  subtitle: string;
  value: boolean;
  onValueChange: (next: boolean) => void;
  showDivider?: boolean;
}

const AlertToggleRow: React.FC<AlertToggleRowProps> = ({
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

export default function DriverAlertsSettingsScreen(): React.JSX.Element {
  const settings = useDriverSettingsStore();
  const [isTestingAlert, setIsTestingAlert] = useState(false);

  const handleTestOfferAlert = async (): Promise<void> => {
    if (isTestingAlert) return;
    setIsTestingAlert(true);
    try {
      await offerAlarmService.testAlert({
        vibrate: settings.offerVibrationEnabled,
        intensity: settings.offerVibrationIntensity,
        sound: settings.offerSoundEnabled,
        tone: settings.offerSoundTone,
      });
    } finally {
      setTimeout(() => {
        setIsTestingAlert(false);
      }, 1500);
    }
  };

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
              Sonidos y alertas
            </Text>
            <Text className="text-ash font-montserrat text-xs mt-0.5">
              Avisos de ofertas, vibración y respuesta táctil
            </Text>
          </View>
        </View>

        <ScrollView
          className="flex-1"
          contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 40 }}
          showsVerticalScrollIndicator={false}
        >
          {/* 1. SONIDO */}
          <View className="mb-6">
            <Text className="text-ash font-montserrat-semibold text-[11px] uppercase tracking-[1.5px] mb-3 px-1">
              SONIDO DE OFERTAS
            </Text>
            <MineralSurface tone="surface" accent="rhodium" className="rounded-3xl">
              <AlertToggleRow
                title="Sonido al recibir oferta"
                subtitle="Reproduce un aviso cuando entra una solicitud"
                value={settings.offerSoundEnabled}
                onValueChange={(val) => settings.setSetting('offerSoundEnabled', val)}
                showDivider={settings.offerSoundEnabled}
              />

              {settings.offerSoundEnabled && (
                <View className="px-4 pb-4 pt-2">
                  <Text className="text-ash font-montserrat text-xs mb-2.5">
                    Tocá un tono para escucharlo
                  </Text>
                  <View className="gap-2.5">
                    {SOUND_TONE_OPTIONS.map((option) => {
                      const selected = settings.offerSoundTone === option.value;
                      return (
                        <TouchableOpacity
                          key={option.value}
                          onPress={() => {
                            void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                            settings.setSetting('offerSoundTone', option.value);
                            void offerAlarmService.testAlert({
                              vibrate: false,
                              intensity: settings.offerVibrationIntensity,
                              sound: true,
                              tone: option.value,
                            });
                          }}
                          activeOpacity={0.8}
                          accessibilityRole="radio"
                          accessibilityState={{ checked: selected }}
                          accessibilityLabel={`${option.label}: ${option.description}`}
                          className={`w-full min-h-[56px] px-4 py-3 rounded-2xl flex-row items-center justify-between border ${
                            selected
                              ? 'bg-warning-surface border-gold'
                              : 'bg-field border-charcoal'
                          }`}
                        >
                          <View className="flex-1 mr-3">
                            <Text
                              className={`font-montserrat-bold text-sm leading-5 ${
                                selected ? 'text-gold' : 'text-platinum'
                              }`}
                            >
                              {option.label}
                            </Text>
                            <Text
                              className={`font-montserrat text-xs mt-0.5 ${
                                selected ? 'text-gold/75' : 'text-ash'
                              }`}
                              numberOfLines={1}
                            >
                              {option.description}
                            </Text>
                          </View>
                          <Ionicons
                            name={selected ? 'checkmark-circle' : 'volume-medium-outline'}
                            size={20}
                            color={selected ? THEME_COLORS.gold : THEME_COLORS.ash}
                          />
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>
              )}
            </MineralSurface>
          </View>

          {/* 2. VIBRACIÓN Y PANTALLA */}
          <View className="mb-6">
            <Text className="text-ash font-montserrat-semibold text-[11px] uppercase tracking-[1.5px] mb-3 px-1">
              VIBRACIÓN Y AVISOS
            </Text>
            <MineralSurface tone="surface" accent="rhodium" className="rounded-3xl">
              <AlertToggleRow
                title="Vibración de oferta"
                subtitle="Vibra mientras tenés una solicitud pendiente"
                value={settings.offerVibrationEnabled}
                onValueChange={(val) => settings.setSetting('offerVibrationEnabled', val)}
                showDivider
              />

              {settings.offerVibrationEnabled && (
                <View>
                  <View className="px-4 pb-4 pt-2">
                    <Text className="text-ash font-montserrat text-xs mb-2.5">
                      Intensidad
                    </Text>
                    <View className="flex-row gap-2.5">
                      {VIBRATION_OPTIONS.map((option) => {
                        const selected = settings.offerVibrationIntensity === option.value;
                        return (
                          <TouchableOpacity
                            key={option.value}
                            onPress={() => {
                              void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                              settings.setSetting('offerVibrationIntensity', option.value);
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
                            >
                              {option.label}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  </View>
                  <MetallicDivider tone="mineral" className="my-0" />
                </View>
              )}

              {Platform.OS === 'android' && (
                <AlertToggleRow
                  title="Tarjeta flotante de oferta"
                  subtitle="Muestra la oferta encima de Waze o WhatsApp"
                  value={settings.offerOverlayEnabled}
                  onValueChange={(val) => settings.setSetting('offerOverlayEnabled', val)}
                  showDivider
                />
              )}

              <AlertToggleRow
                title="Respuesta táctil"
                subtitle="Vibración suave al tocar controles principales"
                value={settings.hapticFeedbackEnabled}
                onValueChange={(val) => settings.setSetting('hapticFeedbackEnabled', val)}
              />
            </MineralSurface>
          </View>

          <TouchableOpacity
            onPress={() => {
              void handleTestOfferAlert();
            }}
            disabled={isTestingAlert}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel="Probar sonido y vibración de oferta"
            className="w-full h-12 rounded-full bg-field border border-gold/40 items-center justify-center"
          >
            <Text className="text-gold font-montserrat-bold text-sm">
              {isTestingAlert ? 'Probando alerta...' : 'Probar alerta ahora'}
            </Text>
          </TouchableOpacity>
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}
