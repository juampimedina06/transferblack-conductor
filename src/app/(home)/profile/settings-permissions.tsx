import React, { useCallback, useEffect, useState } from 'react';
import {
  AppState,
  Linking,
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
import * as Haptics from 'expo-haptics';

import { THEME_COLORS } from '@/core/constants/theme';
import {
  checkBackgroundLocationPermission,
  requestBackgroundLocationPermission,
} from '@/core/location/actions/permissions.actions';
import { PermissionStatus } from '@/core/location/interface/permission.interface';
import { driverOverlay } from '@/core/overlay/driverOverlay';
import { CircleIconButton } from '@/presentation/components/ui/CircleIconButton';
import { MetallicDivider } from '@/presentation/components/ui/MetallicDivider';
import { MineralSurface } from '@/presentation/components/ui/MineralSurface';
import { usePushNotifications } from '@/presentation/hooks/usePushNotifications';

interface PermissionRowProps {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  statusLabel: string;
  isGranted: boolean;
  actionLabel: string;
  onPress: () => void;
  showDivider?: boolean;
}

const PermissionRow: React.FC<PermissionRowProps> = ({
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
      className="flex-row items-center justify-between px-4 py-4 min-h-[64px]"
    >
      <View className="flex-row items-center flex-1 mr-3">
        <Ionicons
          name={icon}
          size={20}
          color={isGranted ? THEME_COLORS.success : THEME_COLORS.warning}
        />
        <View className="flex-1 ml-3.5">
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

export default function DriverPermissionsSettingsScreen(): React.JSX.Element {
  const { isRegistered: isPushRegistered, syncDeviceToken, isExpoGoOnAndroid } =
    usePushNotifications({ enableListeners: false });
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
              Permisos del dispositivo
            </Text>
            <Text className="text-ash font-montserrat text-xs mt-0.5">
              Requisitos para recibir viajes en segundo plano
            </Text>
          </View>
        </View>

        <ScrollView
          className="flex-1"
          contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 40 }}
          showsVerticalScrollIndicator={false}
        >
          <MineralSurface tone="surface" accent="rhodium" className="rounded-3xl">
            <PermissionRow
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

            <PermissionRow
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
              <PermissionRow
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
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}
