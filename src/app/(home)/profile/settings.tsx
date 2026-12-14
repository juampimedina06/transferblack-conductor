import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  AppState,
  Platform,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import Constants from 'expo-constants';
import * as Haptics from 'expo-haptics';

import { THEME_COLORS } from '@/core/constants/theme';
import { checkBackgroundLocationPermission } from '@/core/location/actions/permissions.actions';
import { PermissionStatus } from '@/core/location/interface/permission.interface';
import { getNavigationAppLabel } from '@/core/navigation/externalNavigation';
import { driverOverlay } from '@/core/overlay/driverOverlay';
import { CircleIconButton } from '@/presentation/components/ui/CircleIconButton';
import { MetallicDivider } from '@/presentation/components/ui/MetallicDivider';
import { MineralSurface } from '@/presentation/components/ui/MineralSurface';
import { StatusPill } from '@/presentation/components/ui/StatusPill';
import { usePushNotifications } from '@/presentation/hooks/usePushNotifications';
import {
  type OfferSoundTone,
  type VibrationIntensity,
  useDriverSettingsStore,
} from '@/presentation/settings/store/useDriverSettingsStore';

const TONE_LABELS: Record<OfferSoundTone, string> = {
  transfer_black: 'Transfer Black',
  transfer_black_male: 'Transfer Black (Hombre)',
  chill: 'Chill',
};

const VIBRATION_LABELS: Record<VibrationIntensity, string> = {
  subtle: 'Suave',
  normal: 'Normal',
  strong: 'Intensa',
};

interface SettingsHubRowProps {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  summary: string;
  badgeLabel?: string;
  badgeVariant?: 'emerald' | 'amber' | 'rhodium';
  onPress: () => void;
  showDivider?: boolean;
}

const SettingsHubRow: React.FC<SettingsHubRowProps> = ({
  icon,
  title,
  summary,
  badgeLabel,
  badgeVariant = 'rhodium',
  onPress,
  showDivider = false,
}) => (
  <View>
    <TouchableOpacity
      onPress={() => {
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        onPress();
      }}
      activeOpacity={0.75}
      accessibilityRole="button"
      accessibilityLabel={`${title}: ${summary}`}
      className="flex-row items-center justify-between px-4 py-4 min-h-[68px]"
    >
      <View className="flex-row items-center flex-1 mr-3">
        <Ionicons name={icon} size={20} color={THEME_COLORS.gold} />
        <View className="flex-1 ml-3.5">
          <Text className="text-platinum font-montserrat-bold text-[15px]">
            {title}
          </Text>
          <Text
            numberOfLines={1}
            className="text-ash font-montserrat text-xs mt-0.5 leading-4"
          >
            {summary}
          </Text>
        </View>
      </View>

      <View className="flex-row items-center gap-2">
        {badgeLabel ? (
          <StatusPill
            label={badgeLabel}
            variant={badgeVariant}
            className="px-2.5 py-0.5"
          />
        ) : null}
        <Ionicons name="chevron-forward" size={18} color={THEME_COLORS.ash} />
      </View>
    </TouchableOpacity>
    {showDivider ? <MetallicDivider tone="mineral" className="my-0" /> : null}
  </View>
);

export default function DriverSettingsScreen(): React.JSX.Element {
  const settings = useDriverSettingsStore();
  const { isRegistered: isPushRegistered } = usePushNotifications({
    enableListeners: false,
  });

  const [bgLocationGranted, setBgLocationGranted] = useState(false);
  const [overlayGranted, setOverlayGranted] = useState(false);

  const refreshSystemPermissions = useCallback(async () => {
    const bgStatus = await checkBackgroundLocationPermission();
    setBgLocationGranted(bgStatus === PermissionStatus.GRANTED);
    if (Platform.OS === 'android') {
      const canDraw = await driverOverlay.canDrawOverlays();
      setOverlayGranted(canDraw);
    }
  }, []);

  useEffect(() => {
    let isCancelled = false;

    const loadPermissions = async () => {
      const bgStatus = await checkBackgroundLocationPermission();
      if (!isCancelled) {
        setBgLocationGranted(bgStatus === PermissionStatus.GRANTED);
      }
      if (Platform.OS === 'android') {
        const canDraw = await driverOverlay.canDrawOverlays();
        if (!isCancelled) {
          setOverlayGranted(canDraw);
        }
      }
    };

    void loadPermissions();
    const sub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        void refreshSystemPermissions();
      }
    });
    return () => {
      isCancelled = true;
      sub.remove();
    };
  }, [refreshSystemPermissions]);

  const mapVisualLabel =
    settings.mapVisualType === 'satellite'
      ? 'Satélite'
      : settings.mapVisualType === 'hybrid'
        ? 'Híbrido'
        : 'Estándar';

  const alertsSummary = settings.offerSoundEnabled
    ? `${TONE_LABELS[settings.offerSoundTone]} · Vibración ${
        settings.offerVibrationEnabled
          ? VIBRATION_LABELS[settings.offerVibrationIntensity].toLowerCase()
          : 'apagada'
      }`
    : settings.offerVibrationEnabled
      ? `Silenciado · Vibración ${VIBRATION_LABELS[settings.offerVibrationIntensity].toLowerCase()}`
      : 'Sonido y vibración apagados';

  const safetySummary = settings.peerSafetyAlertsEnabled
    ? `Respaldo activo · Radio ${settings.peerSafetyRadiusKm} km`
    : `Respaldo pausado · Radio ${settings.peerSafetyRadiusKm} km`;

  const pendingPermissionsCount =
    (isPushRegistered ? 0 : 1) +
    (bgLocationGranted ? 0 : 1) +
    (Platform.OS === 'android' && !overlayGranted ? 1 : 0);

  const permissionsSummary =
    pendingPermissionsCount === 0
      ? 'Notificaciones, GPS y pantalla activos'
      : `${pendingPermissionsCount} permiso${pendingPermissionsCount > 1 ? 's' : ''} por revisar`;

  const handleResetDefaults = (): void => {
    Alert.alert(
      'Restablecer configuración',
      '¿Querés volver todas las preferencias a sus valores predeterminados?',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Restablecer',
          style: 'destructive',
          onPress: () => {
            void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            settings.resetToDefaults();
          },
        },
      ]
    );
  };

  const appVersion = Constants.expoConfig?.version ?? '1.0.0';

  return (
    <View className="flex-1 bg-obsidian">
      <StatusBar style="light" />

      <SafeAreaView className="flex-1" edges={['top', 'bottom']}>
        {/* Header */}
        <View className="flex-row items-center px-5 py-3">
          <CircleIconButton
            icon="arrow-back"
            accessibilityLabel="Volver al perfil"
            onPress={() => {
              void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              router.back();
            }}
          />

          <Text className="text-platinum font-display text-2xl ml-4">
            Configuración
          </Text>
        </View>

        <ScrollView
          className="flex-1"
          contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 12, paddingBottom: 40 }}
          showsVerticalScrollIndicator={false}
        >
          <Text className="text-ash font-montserrat-semibold text-[11px] uppercase tracking-[1.5px] mb-3 px-1">
            PREFERENCIAS DEL CONDUCTOR
          </Text>

          <MineralSurface tone="surface" accent="rhodium" className="rounded-3xl mb-8">
            <SettingsHubRow
              icon="navigate-outline"
              title="Navegación y mapa"
              summary={`${getNavigationAppLabel(settings.navigationApp)} · Vista ${mapVisualLabel}${
                settings.mapTrafficEnabled ? ' · Tráfico' : ''
              }`}
              onPress={() => router.push('/(home)/profile/navigation' as any)}
              showDivider
            />

            <SettingsHubRow
              icon="notifications-outline"
              title="Sonidos y alertas"
              summary={alertsSummary}
              onPress={() => router.push('/(home)/profile/settings-alerts' as any)}
              showDivider
            />

            <SettingsHubRow
              icon="shield-checkmark-outline"
              title="Seguridad y compañeros"
              summary={safetySummary}
              onPress={() => router.push('/(home)/profile/settings-safety' as any)}
              showDivider
            />

            <SettingsHubRow
              icon="options-outline"
              title="Permisos del dispositivo"
              summary={permissionsSummary}
              badgeLabel={
                pendingPermissionsCount === 0
                  ? 'LISTO'
                  : `${pendingPermissionsCount} PEND.`
              }
              badgeVariant={pendingPermissionsCount === 0 ? 'emerald' : 'amber'}
              onPress={() => router.push('/(home)/profile/settings-permissions' as any)}
            />
          </MineralSurface>

          {/* Pie: Restablecer + Versión */}
          <TouchableOpacity
            onPress={handleResetDefaults}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel="Restablecer configuración predeterminada"
            className="w-full h-12 rounded-full bg-field border border-charcoal items-center justify-center mb-4"
          >
            <Text className="text-platinum font-montserrat-semibold text-sm">
              Restablecer valores predeterminados
            </Text>
          </TouchableOpacity>

          <Text
            className="text-ash-muted font-montserrat text-xs text-center"
            style={{ fontVariant: ['tabular-nums'] }}
          >
            Transfer Black Conductor · v{appVersion}
          </Text>
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}
