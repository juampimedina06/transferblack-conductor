import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRootNavigationState, useRouter, type Href } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Platform, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { THEME_COLORS } from '../../core/constants/theme';
import { socket } from '../../core/socket/socket';
import { authStorage } from '../../presentation/auth/store/authStorage';
import { useAuthStore } from '../../presentation/auth/store/useAuthStore';
import { CustomMap } from '../../presentation/components/maps/CustomMap';
import * as Haptics from 'expo-haptics';
import { ProfileAvatarImage } from '../../presentation/components/profile/ProfileAvatarImage';
import { useProfileAvatar } from '../../presentation/profile/hooks/useProfileAvatar';
import { useDriverLocation } from '../../presentation/maps/hooks/useDriverLocation';
import { DashboardCarousel } from '../../presentation/components/dashboard/DashboardCarousel';
import { EmergencyFAB } from '../../presentation/components/dashboard/EmergencyFAB';
import { ConnectionBottomSheet } from '../../presentation/components/dashboard/ConnectionBottomSheet';
import { SecurityModal } from '../../presentation/components/dashboard/SecurityModal';
import { DriverProgressModal } from '../../presentation/components/dashboard/DriverProgressModal';
import { useDashboardStats } from '../../presentation/hooks/useDashboardStats';
import { useTripSocket } from '../../presentation/trip/hooks/useTripSocket';
import { useTripTelemetry } from '../../presentation/trip/hooks/useTripTelemetry';
import { useActiveTripSync } from '../../presentation/trip/hooks/useActiveTripSync';
import { useForegroundResync } from '../../presentation/trip/hooks/useForegroundResync';
import { useDriverFloatingBubble } from '../../presentation/trip/hooks/useDriverFloatingBubble';
import { useDriverTripStore } from '../../presentation/trip/store/useDriverTripStore';
import { ActiveTripOverlay } from '../../presentation/components/trip/ActiveTripOverlay';
import { EarlyCancellationSummaryModal } from '../../presentation/components/trip/EarlyCancellationSummaryModal';
import { TripReceiptModal } from '../../presentation/components/trip/TripReceiptModal';
import { SosConfirmationModal } from '../../presentation/components/safety/SosConfirmationModal';
import { useWalletStore } from '../../presentation/wallet/store/useWalletStore';
import {
  isDriverDebtBlocked,
  isDriverDebtWarningActive,
} from '../../core/wallet/utils/wallet.utils';
import { DebtBlockModal } from '../../presentation/components/wallet/DebtBlockModal';
import { DebtWarningBanner } from '../../presentation/components/wallet/DebtWarningBanner';
import { useActivityFeedStore } from '../../presentation/notifications/store/useActivityFeedStore';
import { pushNotificationService } from '../../core/push/services/pushNotificationService';
import { DispatchSuspensionBanner } from '../../presentation/components/dashboard/DispatchSuspensionBanner';
import { ComplianceRenewalBanner } from '../../presentation/components/compliance/ComplianceRenewalBanner';
import { useDriverStatusStore } from '../../presentation/driver/store/useDriverStatusStore';
import { updateDriverAvailability } from '../../core/driver/actions/driverStatus.actions';
import { requestBackgroundLocationPermission } from '../../core/location/actions/permissions.actions';
import { PermissionStatus } from '../../core/location/interface/permission.interface';
import {
  startBackgroundLocationTracking,
  stopBackgroundLocationTracking,
} from '../../core/location/tasks/backgroundLocationTask';
import { driverOverlay } from '../../core/overlay/driverOverlay';
import {
  cancelPeerAlert,
  triggerPeerAlert,
} from '../../core/safety/actions/peerAlert.actions';
import { usePeerAlertStore } from '../../presentation/safety/store/usePeerAlertStore';
import { usePeerSafetySocket } from '../../presentation/safety/hooks/usePeerSafetySocket';
import { PeerAlertModals } from '../../presentation/components/safety/PeerAlertModals';
import { useDriverSettingsStore } from '../../presentation/settings/store/useDriverSettingsStore';
import { useDrivingTimeSync } from '../../presentation/driver/hooks/useDrivingTimeSync';
import { MetallicAvatarRing } from '../../presentation/components/ui/MetallicAvatarRing';
import { MineralSurface } from '../../presentation/components/ui/MineralSurface';

export default function DriverDashboardScreen() {
  const router = useRouter();
  const rootNavigationState = useRootNavigationState();
  const isNavigationReady = Boolean(rootNavigationState?.key);

  const safePush = useCallback(
    (href: Href): void => {
      if (!isNavigationReady) return;
      try {
        router.push(href);
      } catch {
        // Evitar crash si el router imperativo aún está inicializando (SDK 58 throwBeforeFirstRender)
      }
    },
    [isNavigationReady, router]
  );

  const safeReplace = useCallback(
    (href: Href): void => {
      if (!isNavigationReady) return;
      try {
        router.replace(href);
      } catch {
        // Evitar crash si el router imperativo aún está inicializando (SDK 58 throwBeforeFirstRender)
      }
    },
    [isNavigationReady, router]
  );

  const user = useAuthStore(state => state.user);
  const logout = useAuthStore(state => state.logout);
  const activeTrip = useDriverTripStore(state => state.activeTrip);
  const earlyCancellationSummary = useDriverTripStore(state => state.earlyCancellationSummary);
  const setEarlyCancellationSummary = useDriverTripStore(state => state.setEarlyCancellationSummary);
  const isAvailable = useDriverTripStore(state => state.isAvailable);
  const setIsAvailable = useDriverTripStore(state => state.setIsAvailable);
  const [isStatsExpanded, setIsStatsExpanded] = useState(false);
  const [isSecurityModalVisible, setIsSecurityModalVisible] = useState(false);
  const [isProgressModalVisible, setIsProgressModalVisible] = useState(false);
  // Estado asociado al tripId: al cambiar el viaje queda inválido solo, sin efectos de reset.
  const [sosOpenTripId, setSosOpenTripId] = useState<string | null>(null);
  const [bottomHeight, setBottomHeight] = useState(100);

  const myActivePeerAlert = usePeerAlertStore((state) => state.myActiveAlert);
  const setMyActivePeerAlert = usePeerAlertStore((state) => state.setMyActiveAlert);
  const hasActivePeerAlert = !!myActivePeerAlert;

  const hasActiveTrip = !!activeTrip && activeTrip.status !== 'completed' && activeTrip.status !== 'cancelled';
  const activeTripId = activeTrip?.id ?? null;

  const { location, errorMsg } = useDriverLocation(isAvailable || hasActiveTrip || hasActivePeerAlert);
  const { stats, refetch: refetchStats } = useDashboardStats(isAvailable);
  const {
    summary,
    fetchSummary,
    isDebtBlockModalVisible,
    openDebtBlockModal,
    closeDebtBlockModal,
  } = useWalletStore();
  const isDebtBlocked = isDriverDebtBlocked(summary);
  const isDebtWarning = isDriverDebtWarningActive(summary);
  const activityUnreadCount = useActivityFeedStore((state) => state.unreadCount);
  const hydrateActivity = useActivityFeedStore((state) => state.hydrate);
  const syncActivity = useActivityFeedStore((state) => state.syncFromBackend);

  useEffect(() => {
    void hydrateActivity().then(() => syncActivity());
  }, [hydrateActivity, syncActivity]);
  const { refreshAvatarUrl } = useProfileAvatar();

  useFocusEffect(
    useCallback(() => {
      void fetchSummary();
      void refetchStats();
      void useDriverStatusStore.getState().fetchStatus();
    }, [fetchSummary, refetchStats])
  );

  const synchronizedStats = stats ? {
    ...stats,
    balance: summary?.balance ? parseFloat(summary.balance) : stats.balance,
  } : (summary ? {
    earningsToday: parseFloat(summary.earningsToday || '0') || 0,
    completedTripsToday: Number(summary.completedTripsToday || 0) || 0,
    acceptanceRate: Math.round(Number(summary.acceptanceRate || 0)) || 0,
    cancellationRate: Math.round(Number(summary.cancellationRate || 0)) || 0,
    rating: parseFloat(summary.rating as any) || 5.0,
    balance: parseFloat(summary.balance || '0') || 0,
  } : null);

  useEffect(() => {
    fetchSummary();
    void pushNotificationService.initialize();
    void useDriverStatusStore.getState().fetchStatus();
    void useDriverStatusStore.getState().fetchDocuments();
    const cleanupSocket = useDriverStatusStore.getState().initSocketListeners();
    return () => {
      cleanupSocket();
    };
  }, [fetchSummary]);

  // Asegurar que la tarjeta flotante de oferta y su sonido se cierren al aceptar o finalizar un viaje
  useEffect(() => {
    if (activeTrip) {
      void driverOverlay.hideOfferOverlay();
      void driverOverlay.stopOfferSound();
    }
  }, [activeTrip]);

  // Inicializa la escucha de eventos de socket (trip:offer)
  useTripSocket();
  useTripTelemetry();

  // Manejo declarativo de la conexión del socket (activo si está disponible, en viaje o con carita activa)
  useEffect(() => {
    let isCancelled = false;

    const manageSocketConnection = async () => {
      if (isAvailable || hasActiveTrip || hasActivePeerAlert) {
        const token = await authStorage.getAccessToken();
        if (token && !isCancelled) {
          if (!socket.connected) {
            socket.connect();
          }
        }
      } else {
        if (socket.connected) {
          socket.disconnect();
        }
      }
    };

    manageSocketConnection();

    return () => {
      isCancelled = true;
    };
  }, [isAvailable, hasActiveTrip, hasActivePeerAlert]);

  // Sincroniza el estado del viaje activo con GET /driver/me/active-trip al abrir o montar la app
  useActiveTripSync();
  useForegroundResync();
  useDriverFloatingBubble();
  usePeerSafetySocket();
  useDrivingTimeSync();

  const [isSilentAlertBusy, setIsSilentAlertBusy] = useState(false);

  const handleTriggerSilentAlert = async (): Promise<void> => {
    if (!location || isSilentAlertBusy) return;
    try {
      setIsSilentAlertBusy(true);
      const created = await triggerPeerAlert({
        lat: location.latitude,
        lng: location.longitude,
        tripId: activeTrip?.status !== 'completed' ? activeTrip?.id ?? null : null,
        radiusKm: useDriverSettingsStore.getState().peerSafetyRadiusKm,
      });
      setMyActivePeerAlert({
        id: created.id,
        notifiedCount: created.notifiedCount,
        followersCount: created.followersCount,
        createdAt: created.createdAt,
      });
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    } finally {
      setIsSilentAlertBusy(false);
    }
  };

  const handleCancelSilentAlert = async (): Promise<void> => {
    if (!myActivePeerAlert || isSilentAlertBusy) return;
    try {
      setIsSilentAlertBusy(true);
      await cancelPeerAlert(myActivePeerAlert.id);
      setMyActivePeerAlert(null);
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } catch {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    } finally {
      setIsSilentAlertBusy(false);
    }
  };

  const toggleAvailability = (value: boolean) => {
    if (value && isDriverDebtBlocked(useWalletStore.getState().summary)) {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      openDebtBlockModal();
      return;
    }

    setIsAvailable(value);
    void updateDriverAvailability(value ? 'online' : 'offline').catch((err: unknown) => {
      if (!value) return;
      const responseData = (err as { response?: { status?: number; data?: { error?: { code?: string; message?: string } } } })?.response;
      const errCode = responseData?.data?.error?.code ?? '';
      const errMsg = responseData?.data?.error?.message ?? '';
      if (
        responseData?.status === 403 ||
        errCode.includes('DEBT') ||
        errMsg.toLowerCase().includes('deuda')
      ) {
        setIsAvailable(false);
        void fetchSummary().then((freshSummary) => {
          if (isDriverDebtBlocked(freshSummary)) {
            openDebtBlockModal(errMsg || null);
          }
        });
      }
    });

    if (value) {
      void requestBackgroundLocationPermission()
        .then((status) => {
          if (status === PermissionStatus.GRANTED) {
            void startBackgroundLocationTracking();
          }
        })
        .finally(() => {
          if (Platform.OS === 'android') {
            void driverOverlay
              .ensureOverlayPermissionWithPrompt()
              .finally(() => {
                void driverOverlay.ensureBatteryOptimizationExemptionWithPrompt();
              });
          }
        });
    } else {
      void driverOverlay.hideOfferOverlay();
      void driverOverlay.hideFloatingBubble();
      if (!hasActiveTrip && !hasActivePeerAlert) {
        void stopBackgroundLocationTracking();
      }
    }
  };

  const performLogout = async () => {
    setIsAvailable(false);
    const trip = useDriverTripStore.getState().activeTrip;
    const isTripLive = !!trip && trip.status !== 'completed' && trip.status !== 'cancelled';

    if (!isTripLive) {
      await updateDriverAvailability('offline').catch(() => {});
      await stopBackgroundLocationTracking();
    }
    socket.disconnect();
    await pushNotificationService.revoke();

    // Un viaje en curso NO se borra. Es el unico id del viaje que la app tiene,
    // y no hay forma de recuperarlo si se pierde: no existe endpoint de "mi
    // viaje activo" para el conductor. El store esta persistido, asi que vuelve
    // al iniciar sesion y el sync de arriba lo resincroniza con el backend.
    // Borrarlo dejaba el viaje asignado en el servidor y al conductor sin
    // forma de sacarselo de encima. Un viaje ya terminado solo estorba: se limpia.
    if (!isTripLive) {
      useDriverTripStore.getState().setActiveTrip(null);
    }

    await logout();
    safeReplace('/auth/login' as Href);
  };

  const handleLogout = () => {
    const trip = activeTrip;
    const isTripLive = !!trip && trip.status !== 'completed' && trip.status !== 'cancelled';

    if (!isTripLive) {
      performLogout();
      return;
    }

    Alert.alert(
      'Tenés un viaje en curso',
      'Si cerrás sesión, el viaje sigue asignado y lo vas a tener al volver a entrar.',
      [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Cerrar sesión', style: 'destructive', onPress: performLogout },
      ]
    );
  };

  // Coordenadas por defecto (ej. centro de Buenos Aires) si aún no hay ubicación
  const defaultLocation = { latitude: -34.6037, longitude: -58.3816 };

  return (
    <View className="flex-1 bg-obsidian">
      <StatusBar style="light" />

      {/* Map Content */}
      <View className="flex-1" style={{ flex: 1 }}>
        <CustomMap
          initialLocation={location || defaultLocation}
          showUserLocation={true}
          bottomOffset={bottomHeight}
          style={{ flex: 1 }}
        />
        {errorMsg && (
          <View className="absolute top-20 self-center bg-danger-surface border border-danger/50 px-4 py-2 rounded-full z-50">
            <Text className="text-danger text-xs font-montserrat-semibold">{errorMsg}</Text>
          </View>
        )}
      </View>

      {/* Top Navigation Overlay */}
      <SafeAreaView className="absolute top-0 w-full" edges={['top']} pointerEvents="box-none">
        
        {/* Banner de suspensión temporal de despacho por cancelaciones */}
        <DispatchSuspensionBanner />

        {/* Banner de renovación de documentación próxima a vencer (15 días) */}
        <ComplianceRenewalBanner />

        {/* Banner preventivo de deuda (80%) o pausa operativa por deuda */}
        {(isDebtBlocked || isDebtWarning) && (
          <DebtWarningBanner
            summary={summary}
            className="w-full px-4 mb-2 z-50"
            onPressRegularize={() => {
              if (isDebtBlocked) {
                openDebtBlockModal();
              } else {
                safePush('/(home)/wallet' as Href);
              }
            }}
          />
        )}

        {/* Warning Banner (efectivo restringido sin banner de deuda activo) */}
        {!isDebtBlocked &&
          !isDebtWarning &&
          summary?.is_cash_restricted &&
          parseFloat(summary.balance || '0') < 0 && (
          <TouchableOpacity 
            activeOpacity={0.9}
            onPress={() => safePush('/(home)/wallet' as Href)}
            className="w-full px-4 mb-2 z-50"
          >
            <MineralSurface
              tone="garnet"
              accent="rhodium"
              className="rounded-2xl p-3.5 flex-row items-center border-danger/45"
            >
              <View className="w-9 h-9 rounded-xl bg-danger/15 items-center justify-center mr-3">
                <Ionicons name="warning" size={20} color={THEME_COLORS.danger} />
              </View>
              <Text className="text-platinum font-montserrat-medium text-xs flex-1 leading-4">
                Modo Restringido: Viajes en efectivo pausados por deuda. Tocá aquí para ir a la Bóveda.
              </Text>
            </MineralSurface>
          </TouchableOpacity>
        )}

        {/* Si hay viaje activo: deja libre el área superior para las indicaciones giro a giro de Google Navigation SDK */}
        {activeTrip && activeTrip.status !== 'completed' ? null : (
          <View className="px-5 py-3 flex-row items-center justify-between" pointerEvents="box-none">
            {/* Left: Circular Logout Button */}
            <TouchableOpacity
              onPress={() => {
                void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                handleLogout();
              }}
              accessibilityRole="button"
              accessibilityLabel="Cerrar sesión"
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              className="w-12 h-12 rounded-full bg-surface items-center justify-center border border-charcoal active:scale-95"
            >
              <Ionicons name="log-out-outline" size={20} color={THEME_COLORS.platinum} />
            </TouchableOpacity>

            {/* Center: Floating SALDO Pill + Quick Actions */}
            {(!activeTrip || activeTrip.status === 'completed') && (() => {
              const displayBalance = synchronizedStats?.balance ?? 0;
              const isNegative = displayBalance < 0;
              const amountToDisplay = isNegative
                ? Math.abs(displayBalance)
                : (displayBalance > 0 ? displayBalance : (synchronizedStats?.earningsToday ?? 0));
              const formattedAmount = isNegative
                ? `-$${Math.round(amountToDisplay).toLocaleString('es-AR')}`
                : `$${Math.round(amountToDisplay).toLocaleString('es-AR')}`;

              return (
                <MineralSurface
                  tone="surface"
                  accent="rhodium"
                  className="flex-row items-center rounded-full px-1.5 py-1.5"
                >
                  {/* Bóveda Financiera */}
                  <TouchableOpacity
                    onPress={() => {
                      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                      safePush('/(home)/wallet' as Href);
                    }}
                    accessibilityRole="button"
                    accessibilityLabel="Ir a la Bóveda"
                    hitSlop={{ top: 8, bottom: 8, left: 6, right: 4 }}
                    className="w-8 h-8 rounded-full bg-field items-center justify-center relative active:scale-95"
                  >
                    <Ionicons name="wallet-outline" size={15} color={THEME_COLORS.gold} />
                    {summary?.pending_payout && (
                      <View className="w-2 h-2 rounded-full bg-gold absolute top-1 right-1 border border-surface" />
                    )}
                  </TouchableOpacity>

                  {/* Central SALDO Trigger */}
                  <TouchableOpacity
                    activeOpacity={0.8}
                    onPress={() => {
                      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                      setIsStatsExpanded(!isStatsExpanded);
                    }}
                    accessibilityRole="button"
                    accessibilityLabel="Desplegar estadísticas de hoy"
                    hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}
                    className="flex-row items-center px-3 py-1"
                  >
                    <Text className="text-ash font-montserrat-semibold text-[11px] uppercase tracking-[1.2px] mr-2">
                      SALDO
                    </Text>
                    <Text
                      style={{ fontVariant: ['tabular-nums'] }}
                      className={`font-display text-[15px] leading-tight ${
                        isNegative ? 'text-danger' : 'text-platinum'
                      }`}
                    >
                      {formattedAmount}
                    </Text>
                  </TouchableOpacity>

                  {/* Reservas Programadas */}
                  <TouchableOpacity
                    onPress={() => {
                      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                      safePush('/(home)/scheduled-trips' as Href);
                    }}
                    accessibilityRole="button"
                    accessibilityLabel="Ver mis reservas programadas"
                    hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}
                    className="w-8 h-8 rounded-full bg-field items-center justify-center active:scale-95 mr-1"
                  >
                    <Ionicons name="calendar-outline" size={15} color={THEME_COLORS.ash} />
                  </TouchableOpacity>

                  {/* Centro de Actividad (Notificaciones) */}
                  <TouchableOpacity
                    onPress={() => {
                      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                      safePush('/(home)/activity' as Href);
                    }}
                    accessibilityRole="button"
                    accessibilityLabel="Ver centro de actividad y notificaciones"
                    hitSlop={{ top: 8, bottom: 8, left: 4, right: 6 }}
                    className="w-8 h-8 rounded-full bg-field items-center justify-center relative active:scale-95"
                  >
                    <Ionicons
                      name="notifications-outline"
                      size={15}
                      color={activityUnreadCount > 0 ? THEME_COLORS.gold : THEME_COLORS.ash}
                    />
                    {activityUnreadCount > 0 && (
                      <View className="w-2 h-2 rounded-full bg-gold absolute top-1 right-1 border border-surface" />
                    )}
                  </TouchableOpacity>
                </MineralSurface>
              );
            })()}

            {/* Right: Circular Gold-Ring Chauffeur Avatar */}
            <TouchableOpacity
              onPress={() => {
                void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                safePush('/(home)/profile' as Href);
              }}
              accessibilityRole="button"
              accessibilityLabel="Ver perfil del conductor"
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              className="relative active:scale-95"
            >
              <MetallicAvatarRing size={48} active={isAvailable}>
                <ProfileAvatarImage
                  avatarUrl={user?.avatar_url}
                  expiresAt={user?.avatar_url_expires_at}
                  initials={user?.first_name?.charAt(0).toUpperCase() || 'C'}
                  initialsClassName="text-gold font-display text-sm"
                  fallbackContainerClassName="w-full h-full items-center justify-center bg-field"
                  onRefreshUrl={refreshAvatarUrl}
                />
              </MetallicAvatarRing>
              {/* Status Online Micro-Badge */}
              <View
                className={`w-3 h-3 rounded-full absolute bottom-0 right-0 border-2 border-obsidian ${
                  isAvailable ? 'bg-success' : 'bg-ash-muted'
                }`}
              />
            </TouchableOpacity>
          </View>

        )}

        {/* Dashboard Carousel */}
        {isStatsExpanded && !activeTrip && (
          <DashboardCarousel 
            stats={synchronizedStats || undefined} 
            onPressProgress={() => setIsProgressModalVisible(true)}
          />
        )}
      </SafeAreaView>

      {activeTrip && activeTrip.status !== 'completed' ? (
        <ActiveTripOverlay trip={activeTrip} onHeightChange={setBottomHeight} />
      ) : (
        /* Bottom Sheet for Connection */
        <ConnectionBottomSheet
          isAvailable={isAvailable}
          onToggleAvailability={toggleAvailability}
          onHeightChange={setBottomHeight}
        />
      )}

      {/* Escudo de funciones de seguridad + botón discreto de cara feliz arriba */}
      <EmergencyFAB
        onPress={() => setIsSecurityModalVisible(true)}
        bottomOffset={bottomHeight}
        isSilentAlertActive={!!myActivePeerAlert}
        silentAlertFollowersCount={myActivePeerAlert?.followersCount ?? 0}
        isSilentAlertBusy={isSilentAlertBusy}
        onTriggerSilentAlert={() => {
          void handleTriggerSilentAlert();
        }}
        onCancelSilentAlert={() => {
          void handleCancelSilentAlert();
        }}
      />

      {/* Alertas de retaguardia entre conductores */}
      <PeerAlertModals />

      {/* Security Functions Modal */}
      <SecurityModal
        visible={isSecurityModalVisible}
        onClose={() => setIsSecurityModalVisible(false)}
        onEmergencySos={
          activeTrip && activeTrip.status !== 'completed'
            ? () => {
                setIsSecurityModalVisible(false);
                setSosOpenTripId(activeTrip.id);
              }
            : undefined
        }
      />

      {/* Modal SOS: 911 + alerta registrada en backend con la ubicación del viaje */}
      {activeTrip && activeTrip.status !== 'completed' && (
        <SosConfirmationModal
          visible={sosOpenTripId === activeTripId}
          tripId={activeTrip.id}
          fallbackLocation={location}
          onClose={() => setSosOpenTripId(null)}
        />
      )}

      {/* Driver Progress & Performance Modal */}
      <DriverProgressModal 
        visible={isProgressModalVisible} 
        stats={synchronizedStats || undefined} 
        onClose={() => setIsProgressModalVisible(false)} 
      />

      {/* Trip Receipt Modal */}
      {activeTrip && (
        <TripReceiptModal
          key={activeTrip.id}
          trip={activeTrip}
          visible={activeTrip.status === 'completed'}
        />
      )}

      {/* Modal de resumen por finalización anticipada en curso */}
      <EarlyCancellationSummaryModal
        summary={earlyCancellationSummary}
        onClose={() => setEarlyCancellationSummary(null)}
      />

      {/* Modal bloqueante por deuda acumulada */}
      <DebtBlockModal
        visible={isDebtBlockModalVisible && !hasActiveTrip}
        onClose={closeDebtBlockModal}
      />
    </View>
  );
}