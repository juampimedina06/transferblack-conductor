import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  AppState,
  Linking,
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
import Constants from 'expo-constants';
import * as Haptics from 'expo-haptics';

import { THEME_COLORS } from '@/core/constants/theme';
import { CircleIconButton } from '@/presentation/components/ui/CircleIconButton';
import { MetallicDivider } from '@/presentation/components/ui/MetallicDivider';
import { MineralSurface } from '@/presentation/components/ui/MineralSurface';
import {
  checkBackgroundLocationPermission,
  requestBackgroundLocationPermission,
} from '@/core/location/actions/permissions.actions';
import { PermissionStatus } from '@/core/location/interface/permission.interface';
import { driverOverlay } from '@/core/overlay/driverOverlay';
import {
  checkNavigationAppInstalled,
  getNavigationAppLabel,
  getNavigationAppOptions,
  type NavigationAppProvider,
} from '@/core/navigation/externalNavigation';
import { usePushNotifications } from '@/presentation/hooks/usePushNotifications';
import {
  type MapVisualType,
  type OfferSoundTone,
  type PeerAlertRadiusKm,
  type VibrationIntensity,
  useDriverSettingsStore,
} from '@/presentation/settings/store/useDriverSettingsStore';
import { offerAlarmService } from '@/presentation/trip/services/offerAlarmService';

interface SettingToggleRowProps {
  title: string;
  subtitle: string;
  value: boolean;
  onValueChange: (next: boolean) => void;
  showDivider?: boolean;
}

const SettingToggleRow: React.FC<SettingToggleRowProps> = ({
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

interface PermissionStatusRowProps {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  statusLabel: string;
  isGranted: boolean;
  actionLabel: string;
  onPress: () => void;
  showDivider?: boolean;
}

const PermissionStatusRow: React.FC<PermissionStatusRowProps> = ({
  icon,
  title,
  statusLabel,
  isGranted,
  actionLabel,
  onPress,
  showDivider = false,
}) => (
  <View>
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.75}
      accessibilityRole="button"
      accessibilityLabel={`${title}: ${statusLabel}`}
      className="flex-row items-center justify-between px-4 py-4 min-h-[60px]"
    >
      <View className="flex-row items-center flex-1 mr-3">
        <View className="w-10 h-10 rounded-2xl bg-field border border-charcoal items-center justify-center mr-3">
          <Ionicons
            name={icon}
            size={18}
            color={isGranted ? THEME_COLORS.success : THEME_COLORS.warning}
          />
        </View>
        <View className="flex-1">
          <Text className="text-platinum font-montserrat-bold text-sm">{title}</Text>
          <Text
            className={`font-montserrat-medium text-xs mt-0.5 ${
              isGranted ? 'text-success' : 'text-warning'
            }`}
          >
            {statusLabel}
          </Text>
        </View>
      </View>

      <View className="px-3 py-1.5 rounded-full bg-field border border-charcoal">
        <Text className="text-gold font-montserrat-semibold text-xs">{actionLabel}</Text>
      </View>
    </TouchableOpacity>
    {showDivider ? <MetallicDivider tone="mineral" className="my-0" /> : null}
  </View>
);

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

const RADIUS_OPTIONS: { value: PeerAlertRadiusKm; label: string }[] = [
  { value: 3, label: '3 km' },
  { value: 5, label: '5 km' },
  { value: 10, label: '10 km' },
];

const MAP_VISUAL_OPTIONS: { value: MapVisualType; label: string }[] = [
  { value: 'standard', label: 'Estándar' },
  { value: 'satellite', label: 'Satélite' },
  { value: 'hybrid', label: 'Híbrido' },
];

const NAVIGATION_APP_OPTIONS = getNavigationAppOptions();

export default function DriverSettingsScreen(): React.JSX.Element {
  const settings = useDriverSettingsStore();
  const { isRegistered: isPushRegistered, syncDeviceToken, isExpoGoOnAndroid } =
    usePushNotifications({ enableListeners: false });

  const [bgLocationGranted, setBgLocationGranted] = useState<boolean>(false);
  const [overlayGranted, setOverlayGranted] = useState<boolean>(false);
  const [isTestingAlert, setIsTestingAlert] = useState<boolean>(false);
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

  const handleSelectNavigationApp = (provider: NavigationAppProvider) => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    settings.setSetting('navigationApp', provider);
  };

  const isExternalNavigatorSelected = settings.navigationApp !== 'in_app';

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

    const sub = AppState.addEventListener('change', (next) => {
      if (next === 'active') {
        void loadPermissions();
      }
    });

    return () => {
      isCancelled = true;
      sub.remove();
    };
  }, []);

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
          contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 10, paddingBottom: 40 }}
          showsVerticalScrollIndicator={false}
        >
          {/* 1. ALERTAS DE VIAJE */}
          <View className="mb-6">
            <Text className="text-ash font-montserrat-semibold text-[11px] uppercase tracking-[1.5px] mb-3 px-1">
              ALERTAS DE VIAJE
            </Text>
            <MineralSurface tone="surface" accent="rhodium" className="rounded-3xl">
              <SettingToggleRow
                title="Sonido al recibir oferta"
                subtitle="Aviso cuando entra una solicitud"
                value={settings.offerSoundEnabled}
                onValueChange={(val) => settings.setSetting('offerSoundEnabled', val)}
                showDivider={!settings.offerSoundEnabled}
              />

              {settings.offerSoundEnabled && (
                <View>
                  <View className="px-4 pb-4 pt-1">
                    <Text className="text-ash font-montserrat text-xs mb-2.5">
                      Tono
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
                            accessibilityRole="button"
                            accessibilityState={{ selected }}
                            accessibilityLabel={`${option.label}: ${option.description}`}
                            className={`w-full min-h-[58px] px-4 py-3 rounded-2xl flex-row items-center justify-between border ${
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
                  <MetallicDivider tone="mineral" className="my-0" />
                </View>
              )}

              <SettingToggleRow
                title="Vibración"
                subtitle="Vibra mientras tenés una solicitud pendiente"
                value={settings.offerVibrationEnabled}
                onValueChange={(val) => settings.setSetting('offerVibrationEnabled', val)}
                showDivider={!settings.offerVibrationEnabled}
              />

              {settings.offerVibrationEnabled && (
                <View>
                  <View className="px-4 pb-4 pt-1">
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
                <SettingToggleRow
                  title="Tarjeta flotante de oferta"
                  subtitle="Muestra la oferta encima de Waze o WhatsApp"
                  value={settings.offerOverlayEnabled}
                  onValueChange={(val) => settings.setSetting('offerOverlayEnabled', val)}
                />
              )}

              <View className="px-4 pb-4 pt-1">
                <TouchableOpacity
                  onPress={() => {
                    void handleTestOfferAlert();
                  }}
                  disabled={isTestingAlert}
                  activeOpacity={0.8}
                  accessibilityRole="button"
                  accessibilityLabel="Probar sonido y vibración de oferta"
                  className="w-full h-12 rounded-full bg-field border border-charcoal items-center justify-center"
                >
                  <Text className="text-gold font-montserrat-bold text-sm">
                    {isTestingAlert ? 'Probando alerta...' : 'Probar alerta ahora'}
                  </Text>
                </TouchableOpacity>
              </View>
            </MineralSurface>
          </View>

          {/* 2. NAVEGACIÓN Y CONDUCCIÓN */}
          <View className="mb-6">
            <Text className="text-ash font-montserrat-semibold text-[11px] uppercase tracking-[1.5px] mb-3 px-1">
              NAVEGACIÓN Y CONDUCCIÓN
            </Text>
            <MineralSurface tone="surface" accent="rhodium" className="rounded-3xl">
              {/* Selector de app de navegación */}
              <View className="px-4 pt-4 pb-3">
                <Text className="text-platinum font-montserrat-bold text-[15px]">
                  App de navegación
                </Text>
                <Text className="text-ash font-montserrat text-xs mt-1 leading-4 mb-3">
                  Elegí qué mapa usar para navegar hacia el pasajero y su destino
                </Text>
                <View className="gap-2">
                  {NAVIGATION_APP_OPTIONS.map((option) => {
                    const selected = settings.navigationApp === option.provider;
                    const isInstalled = installedNavApps[option.provider] !== false;
                    return (
                      <TouchableOpacity
                        key={option.provider}
                        onPress={() => handleSelectNavigationApp(option.provider)}
                        activeOpacity={0.8}
                        accessibilityRole="radio"
                        accessibilityState={{ checked: selected }}
                        accessibilityLabel={`${option.label}: ${option.description}`}
                        className={`flex-row items-center justify-between px-3.5 py-3 rounded-2xl border min-h-[54px] ${
                          selected
                            ? 'bg-warning-surface border-gold'
                            : 'bg-field border-charcoal'
                        }`}
                      >
                        <View className="flex-1 mr-3">
                          <View className="flex-row items-center gap-2">
                            <Text
                              className={`font-montserrat-semibold text-sm ${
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
                          <Text className="text-ash font-montserrat text-xs mt-0.5">
                            {option.description}
                          </Text>
                        </View>
                        <Ionicons
                          name={selected ? 'radio-button-on' : 'radio-button-off'}
                          size={20}
                          color={selected ? THEME_COLORS.gold : THEME_COLORS.ash}
                        />
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
              <MetallicDivider tone="mineral" className="my-0" />

              {isExternalNavigatorSelected && (
                <SettingToggleRow
                  title="Abrir navegador automáticamente"
                  subtitle={`Lanza ${getNavigationAppLabel(settings.navigationApp)} al aceptar o iniciar un viaje`}
                  value={settings.autoLaunchExternalNavigation}
                  onValueChange={(val) =>
                    settings.setSetting('autoLaunchExternalNavigation', val)
                  }
                  showDivider
                />
              )}

              {/* Vista del mapa interno */}
              <View className="px-4 py-4">
                <Text className="text-platinum font-montserrat-bold text-[15px]">
                  Vista del mapa interno
                </Text>
                <Text className="text-ash font-montserrat text-xs mt-1 leading-4 mb-3">
                  Personalizá cómo se ve el mapa dentro de Transfer Black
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

              <SettingToggleRow
                title="Tráfico en tiempo real"
                subtitle="Muestra congestión y fluidez de calles en el mapa interno"
                value={settings.mapTrafficEnabled}
                onValueChange={(val) => settings.setSetting('mapTrafficEnabled', val)}
                showDivider
              />

              {!isExternalNavigatorSelected && (
                <>
                  <SettingToggleRow
                    title="Indicaciones por voz"
                    subtitle="Guía hablada giro a giro en el mapa integrado"
                    value={settings.navigationVoiceEnabled}
                    onValueChange={(val) => settings.setSetting('navigationVoiceEnabled', val)}
                    showDivider
                  />

                  <SettingToggleRow
                    title="Audio por Bluetooth"
                    subtitle="Enviar voz de navegación al estéreo del vehículo"
                    value={settings.navigationBluetoothAudio}
                    onValueChange={(val) => settings.setSetting('navigationBluetoothAudio', val)}
                    showDivider
                  />
                </>
              )}

              {Platform.OS === 'android' && (
                <SettingToggleRow
                  title="Esfera flotante al minimizar"
                  subtitle="Acceso rápido con el logo mientras estás en línea"
                  value={settings.floatingBubbleEnabled}
                  onValueChange={(val) => {
                    settings.setSetting('floatingBubbleEnabled', val);
                    if (!val) {
                      void driverOverlay.hideFloatingBubble();
                    }
                  }}
                  showDivider
                />
              )}

              <SettingToggleRow
                title="Respuesta táctil"
                subtitle="Vibración suave al tocar controles principales"
                value={settings.hapticFeedbackEnabled}
                onValueChange={(val) => settings.setSetting('hapticFeedbackEnabled', val)}
              />
            </MineralSurface>
          </View>

          {/* 3. SEGURIDAD Y RETAGUARDIA */}
          <View className="mb-6">
            <Text className="text-ash font-montserrat-semibold text-[11px] uppercase tracking-[1.5px] mb-3 px-1">
              SEGURIDAD Y COMPAÑEROS
            </Text>
            <MineralSurface tone="surface" accent="rhodium" className="rounded-3xl">
              <SettingToggleRow
                title="Alertas de respaldo cercanas"
                subtitle="Recibir pedidos de retaguardia de otros conductores"
                value={settings.peerSafetyAlertsEnabled}
                onValueChange={(val) => settings.setSetting('peerSafetyAlertsEnabled', val)}
                showDivider
              />

              <View className="px-4 py-4">
                <Text className="text-ash font-montserrat text-xs mb-2.5">
                  Radio de tu aviso silencioso (cara feliz)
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

          {/* 4. PERMISOS Y SISTEMA */}
          <View className="mb-8">
            <Text className="text-ash font-montserrat-semibold text-[11px] uppercase tracking-[1.5px] mb-3 px-1">
              PERMISOS Y SISTEMA
            </Text>
            <MineralSurface tone="surface" accent="rhodium" className="rounded-3xl">
              <PermissionStatusRow
                icon="notifications-outline"
                title="Notificaciones push"
                statusLabel={
                  isPushRegistered
                    ? 'Activas y vinculadas'
                    : isExpoGoOnAndroid
                    ? 'Requiere Development Build'
                    : 'Pendientes de activación'
                }
                isGranted={isPushRegistered}
                actionLabel={isPushRegistered ? 'Ajustes' : 'Activar'}
                onPress={() => {
                  if (!isPushRegistered && !isExpoGoOnAndroid) {
                    void syncDeviceToken(undefined, true);
                  } else {
                    void Linking.openSettings();
                  }
                }}
                showDivider
              />

              <PermissionStatusRow
                icon="location-outline"
                title="Ubicación en segundo plano"
                statusLabel={
                  bgLocationGranted ? 'Permitida todo el tiempo' : 'Pendiente de configurar'
                }
                isGranted={bgLocationGranted}
                actionLabel={bgLocationGranted ? 'Ajustes' : 'Configurar'}
                onPress={() => {
                  if (bgLocationGranted) {
                    void Linking.openSettings();
                  } else {
                    void requestBackgroundLocationPermission().then(() =>
                      refreshSystemPermissions()
                    );
                  }
                }}
                showDivider={Platform.OS === 'android'}
              />

              {Platform.OS === 'android' && (
                <PermissionStatusRow
                  icon="browsers-outline"
                  title="Mostrar sobre otras apps"
                  statusLabel={
                    overlayGranted
                      ? 'Habilitado para esfera y ofertas'
                      : 'Sin permiso asignado'
                  }
                  isGranted={overlayGranted}
                  actionLabel={overlayGranted ? 'Revisar' : 'Habilitar'}
                  onPress={() => {
                    void driverOverlay.requestOverlayPermission();
                  }}
                />
              )}
            </MineralSurface>
          </View>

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
