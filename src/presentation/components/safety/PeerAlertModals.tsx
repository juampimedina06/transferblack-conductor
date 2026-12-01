import React, { useState } from 'react';
import {
  Modal,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { THEME_COLORS } from '@/core/constants/theme';
import { Button } from '@/presentation/components/ui/Button';
import { CircleIconButton } from '@/presentation/components/ui/CircleIconButton';
import {
  followPeerAlert,
  unfollowPeerAlert,
} from '@/core/safety/actions/peerAlert.actions';
import { useLocationStore } from '@/presentation/maps/store/useLocationStore';
import { usePeerAlertStore } from '@/presentation/safety/store/usePeerAlertStore';
import { useBannerNotificationStore } from '@/presentation/notifications/store/useBannerNotificationStore';

export const PeerAlertModals: React.FC = () => {
  const insets = useSafeAreaInsets();
  const location = useLocationStore((state) => state.lastKnownLocation);
  const incomingAlert = usePeerAlertStore((state) => state.incomingAlert);
  const followingAlert = usePeerAlertStore((state) => state.followingAlert);
  const setIncomingAlert = usePeerAlertStore((state) => state.setIncomingAlert);
  const setFollowingAlert = usePeerAlertStore((state) => state.setFollowingAlert);
  const requestFocusOnPeer = usePeerAlertStore((state) => state.requestFocusOnPeer);
  const showBanner = useBannerNotificationStore((state) => state.show);

  const [isFollowingBusy, setIsFollowingBusy] = useState(false);

  const handleFollow = async (): Promise<void> => {
    if (!incomingAlert || isFollowingBusy) return;

    try {
      setIsFollowingBusy(true);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);

      const response = await followPeerAlert(incomingAlert.alertId, {
        lat: location?.latitude,
        lng: location?.longitude,
      });

      setFollowingAlert({
        alertId: response.alertId,
        driverId: response.driverId,
        driverName: response.driverName,
        vehicleLabel: response.vehicleLabel,
        plate: response.plate,
        lat: response.lat,
        lng: response.lng,
        heading: null,
        speed: null,
        updatedAt: new Date().toISOString(),
      });
      setIncomingAlert(null);
      requestFocusOnPeer();

      showBanner({
        title: 'Retaguardia activa en mapa',
        message: `Viendo la posición en vivo de ${response.driverName} directamente en tu mapa.`,
        type: 'info',
        durationMs: 4000,
      });
    } catch {
      showBanner({
        title: 'No se pudo conectar',
        message: 'La alerta ya no está activa o hubo un problema de conexión.',
        type: 'error',
      });
      setIncomingAlert(null);
    } finally {
      setIsFollowingBusy(false);
    }
  };

  const handleCenterOnPeer = (): void => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    requestFocusOnPeer();
  };

  const handleStopFollowing = async (): Promise<void> => {
    if (!followingAlert || isFollowingBusy) return;
    const alertId = followingAlert.alertId;
    try {
      setIsFollowingBusy(true);
      await unfollowPeerAlert(alertId);
    } catch {
      // Limpiar estado local igualmente
    } finally {
      setFollowingAlert(null);
      setIsFollowingBusy(false);
    }
  };

  return (
    <>
      {/* Modal de alerta entrante para compañeros cercanos */}
      <Modal
        visible={!!incomingAlert}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setIncomingAlert(null)}
      >
        <View className="flex-1 bg-black/80 justify-center px-5">
          <View className="w-full max-w-[380px] self-center rounded-3xl bg-surface border border-gold/40 p-6">
            <View className="flex-row items-center mb-4">
              <View className="w-12 h-12 rounded-2xl bg-field border border-gold/40 items-center justify-center mr-3.5">
                <Ionicons name="shield-half" size={24} color={THEME_COLORS.gold} />
              </View>
              <View className="flex-1">
                <Text className="text-gold font-montserrat-bold text-[11px] uppercase tracking-[1.2px]">
                  Respaldo en ruta
                </Text>
                <Text className="text-platinum font-display text-lg mt-0.5 leading-6">
                  Un compañero pidió retaguardia
                </Text>
              </View>
            </View>

            {incomingAlert && (
              <View className="rounded-2xl bg-obsidian/70 border border-charcoal p-4 mb-5 gap-1">
                <Text className="text-platinum font-montserrat-bold text-sm">
                  {incomingAlert.driverName}
                </Text>
                {(incomingAlert.vehicleLabel || incomingAlert.plate) && (
                  <Text className="text-ash font-montserrat text-xs">
                    {[incomingAlert.vehicleLabel, incomingAlert.plate]
                      .filter(Boolean)
                      .join(' · ')}
                  </Text>
                )}
                <Text
                  className="text-gold font-montserrat-semibold text-xs mt-1"
                  style={{ fontVariant: ['tabular-nums'] }}
                >
                  A {incomingAlert.distanceKm.toFixed(1)} km de tu posición
                </Text>
              </View>
            )}

            <Button
              label="Ver auto en mapa"
              isLoading={isFollowingBusy}
              disabled={isFollowingBusy}
              onPress={() => {
                void handleFollow();
              }}
              accessibilityLabel="Ver vehículo del compañero en el mapa"
            />

            <TouchableOpacity
              onPress={() => setIncomingAlert(null)}
              disabled={isFollowingBusy}
              activeOpacity={0.75}
              accessibilityRole="button"
              accessibilityLabel="Descartar alerta de respaldo"
              className="w-full min-h-[48px] rounded-full bg-field border border-charcoal items-center justify-center mt-2.5"
            >
              <Text className="text-ash font-montserrat-semibold text-xs">
                Ahora no puedo
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Banner flotante compacto mientras estás viendo al compañero en el mapa de la app */}
      {followingAlert && (
        <View
          className="absolute left-4 right-4 z-[120]"
          style={{ top: Math.max(insets.top, 12) + 8 }}
        >
          <View className="rounded-3xl bg-surface border border-gold/45 px-4 py-3.5 flex-row items-center justify-between shadow-lg shadow-black">
            <TouchableOpacity
              onPress={handleCenterOnPeer}
              activeOpacity={0.8}
              className="flex-1 mr-3"
              accessibilityRole="button"
              accessibilityLabel={`Centrar mapa en el vehículo de ${followingAlert.driverName}`}
            >
              <View className="flex-row items-center">
                <View className="w-2 h-2 rounded-full bg-success mr-1.5" />
                <Text className="text-gold font-montserrat-bold text-[10px] uppercase tracking-[1.2px]">
                  Auto compañero en vivo
                </Text>
              </View>
              <Text numberOfLines={1} className="text-platinum font-montserrat-bold text-sm mt-0.5">
                {followingAlert.driverName}
                {followingAlert.plate ? ` · ${followingAlert.plate}` : ''}
              </Text>
              {followingAlert.vehicleLabel ? (
                <Text numberOfLines={1} className="text-ash font-montserrat text-[11px] mt-0.5">
                  {followingAlert.vehicleLabel}
                </Text>
              ) : null}
            </TouchableOpacity>

            <View className="flex-row items-center gap-2">
              <TouchableOpacity
                onPress={handleCenterOnPeer}
                activeOpacity={0.8}
                accessibilityRole="button"
                accessibilityLabel="Centrar mapa en el auto del compañero"
                className="w-11 h-11 rounded-full bg-gold items-center justify-center"
              >
                <Ionicons name="locate" size={19} color={THEME_COLORS.obsidian} />
              </TouchableOpacity>

              <CircleIconButton
                icon="close"
                disabled={isFollowingBusy}
                accessibilityLabel="Dejar de seguir al compañero"
                onPress={() => {
                  void handleStopFollowing();
                }}
              />
            </View>
          </View>
        </View>
      )}
    </>
  );
};
