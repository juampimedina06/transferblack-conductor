import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  RefreshControl,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useQuery } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';

import { transferApi } from '@/core/api/transferApi';
import type { UserProfileResponse } from '@/core/auth/interface/auth.interface';
import { THEME_COLORS } from '@/core/constants/theme';
import { socket } from '@/core/socket/socket';
import { useAuthStore } from '@/presentation/auth/store/useAuthStore';
import { useDriverPreferences } from '@/presentation/driver/hooks/useDriverPreferences';
import { getNavigationAppLabel } from '@/core/navigation/externalNavigation';
import { useDriverSettingsStore } from '@/presentation/settings/store/useDriverSettingsStore';
import {
  useCancelVehicleChangeRequest,
  useDriverVehicles,
} from '@/presentation/vehicle/hooks/useDriverVehicles';
import { showBannerNotification } from '@/presentation/notifications/store/useBannerNotificationStore';
import { useDriverStatusStore } from '@/presentation/driver/store/useDriverStatusStore';
import { getActiveGraceDocuments } from '@/core/driver/utils/documentCompliance.utils';
import { useDriverTripStore } from '@/presentation/trip/store/useDriverTripStore';
import { getDriverMe } from '@/core/driver/actions/driver.actions';
import { ProfileAvatarImage } from '@/presentation/components/profile/ProfileAvatarImage';
import { ProfileSkeleton } from '@/presentation/components/profile/ProfileSkeleton';
import { VehicleCard } from '@/presentation/components/profile/VehicleCard';
import { DriverDocumentsModal } from '@/presentation/components/compliance/DriverDocumentsModal';
import { DeleteAccountModal } from '@/presentation/components/profile/DeleteAccountModal';
import { CircleIconButton } from '@/presentation/components/ui/CircleIconButton';
import { Button } from '@/presentation/components/ui/Button';
import { MetallicAvatarRing } from '@/presentation/components/ui/MetallicAvatarRing';
import { MetallicDivider } from '@/presentation/components/ui/MetallicDivider';
import { MineralSurface } from '@/presentation/components/ui/MineralSurface';
import { StatusPill } from '@/presentation/components/ui/StatusPill';
import { usePushNotifications } from '@/presentation/hooks/usePushNotifications';
import { useProfileAvatar } from '@/presentation/profile/hooks/useProfileAvatar';
import {
  DRIVER_PRIVACY_URL,
  DRIVER_TERMS_URL,
  openLegalUrl,
} from '@/core/legal/constants/legalUrls.constants';

export default function DriverProfileScreen() {
  const user = useAuthStore((state) => state.user);
  const logout = useAuthStore((state) => state.logout);
  const updateUser = useAuthStore((state) => state.updateUser);
  const complianceStatus = useDriverStatusStore((state) => state.compliance.status);
  const driverDocuments = useDriverStatusStore((state) => state.documents);
  const hasActiveGraceDocs = getActiveGraceDocuments(driverDocuments).length > 0;
  const activeTrip = useDriverTripStore((state) => state.activeTrip);
  const setIsAvailable = useDriverTripStore((state) => state.setIsAvailable);

  const [isLoggingOut, setIsLoggingOut] = useState<boolean>(false);
  const [isDocsModalVisible, setIsDocsModalVisible] = useState<boolean>(false);
  const [isDeleteModalVisible, setIsDeleteModalVisible] = useState<boolean>(false);

  const {
    isUploading,
    isDeleting,
    pickAndUploadAvatar,
    removeAvatar,
    refreshAvatarUrl,
    cancelUpload,
  } = useProfileAvatar();

  const { isRegistered: isPushRegistered } = usePushNotifications({ enableListeners: false });

  const {
    data: driverData,
    isLoading,
    isRefetching,
    error,
    refetch,
  } = useQuery({
    queryKey: ['driver', 'me'],
    queryFn: getDriverMe,
    staleTime: 1000 * 60 * 3,
  });

  const { data: driverVehicles, refetch: refetchVehicles } = useDriverVehicles(
    Boolean(user?.id)
  );
  const driverProfile = driverData?.driverProfile;
  const vehicle = driverData?.vehicle ?? null;

  const ratingAverage = driverProfile?.ratingAverage
    ? driverProfile.ratingAverage.toFixed(1)
    : '5.0';
  const ratingCount = driverProfile?.ratingCount ?? 0;

  const fullName =
    `${user?.first_name || ''} ${user?.last_name || ''}`.trim() || 'Conductor Ejecutivo';
  const avatarUrl = user?.avatar_url;
  const driverEmail = user?.email || '';
  const isAvatarBusy = isUploading || isDeleting;

  const handleRefresh = async (): Promise<void> => {
    await Promise.all([
      refetch(),
      refetchVehicles(),
      transferApi
        .get<UserProfileResponse>('/users/me')
        .then((res) => updateUser(res.data))
        .catch(() => undefined),
    ]);
  };

  const handleAvatarPress = (): void => {
    if (isAvatarBusy) {
      return;
    }

    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

    const options: {
      text: string;
      style?: 'default' | 'cancel' | 'destructive';
      onPress?: () => void;
    }[] = [
      {
        text: 'Tomar foto',
        onPress: () => void pickAndUploadAvatar('camera'),
      },
      {
        text: 'Elegir de la galería',
        onPress: () => void pickAndUploadAvatar('library'),
      },
    ];

    if (avatarUrl) {
      options.push({
        text: 'Eliminar foto actual',
        style: 'destructive',
        onPress: () => {
          Alert.alert(
            'Eliminar foto de perfil',
            '¿Estás seguro de que querés quitar tu foto de perfil?',
            [
              { text: 'Cancelar', style: 'cancel' },
              {
                text: 'Eliminar',
                style: 'destructive',
                onPress: () => void removeAvatar(),
              },
            ],
          );
        },
      });
    }

    options.push({ text: 'Cancelar', style: 'cancel' });

    Alert.alert(
      'Foto de perfil',
      'Elegí cómo querés actualizar tu foto de perfil.',
      options,
    );
  };

  const performLogout = async (): Promise<void> => {
    try {
      setIsLoggingOut(true);

      setIsAvailable(false);
      if (socket.connected) {
        socket.disconnect();
      }

      const currentTrip = useDriverTripStore.getState().activeTrip;
      const isTripLive =
        !!currentTrip &&
        currentTrip.status !== 'completed' &&
        currentTrip.status !== 'cancelled';

      if (!isTripLive) {
        useDriverTripStore.getState().setActiveTrip(null);
      }

      await logout();

      router.replace('/auth/login' as any);
    } catch (err) {
      console.error('Error durante el cierre de sesión:', err);
      router.replace('/auth/login' as any);
    } finally {
      setIsLoggingOut(false);
    }
  };

  const handleLogoutPress = (): void => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    const isTripLive =
      !!activeTrip &&
      activeTrip.status !== 'completed' &&
      activeTrip.status !== 'cancelled';

    if (isTripLive) {
      Alert.alert(
        'Tenés un viaje en curso',
        'Si cerrás sesión, el viaje seguirá asignado en el servidor y continuará activo cuando vuelvas a ingresar.',
        [
          { text: 'Cancelar', style: 'cancel' },
          {
            text: 'Cerrar sesión de todos modos',
            style: 'destructive',
            onPress: performLogout,
          },
        ]
      );
      return;
    }

    Alert.alert(
      'Cerrar sesión',
      '¿Estás seguro de que querés desconectarte y cerrar tu sesión?',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Cerrar sesión',
          style: 'destructive',
          onPress: performLogout,
        },
      ]
    );
  };

  const handleDocumentsPress = (): void => {
    setIsDocsModalVisible(true);
  };

  const handleSupportPress = (): void => {
    Alert.alert(
      'Soporte TransferBlack',
      'Centro de atención a conductores disponible 24/7.\n\nLínea exclusiva: +54 9 351 000-0000\nCorreo: soporte@transferblack.com',
      [{ text: 'Aceptar' }]
    );
  };

  const handleSettingsPress = (): void => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    router.push('/(home)/profile/settings' as any);
  };

  const { data: driverPreferences } = useDriverPreferences(Boolean(user?.id));
  const cancelVehicleChangeMutation = useCancelVehicleChangeRequest();

  const handleChangeVehiclePress = (): void => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    router.push('/(home)/profile/change-vehicle' as any);
  };

  const handleRetryRejectedVehiclePress = (): void => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    router.push('/(home)/profile/change-vehicle?mode=retry' as any);
  };

  const handleCancelPendingVehiclePress = (): void => {
    cancelVehicleChangeMutation.mutate(undefined, {
      onSuccess: () => {
        showBannerNotification({
          type: 'info',
          title: 'Solicitud cancelada',
          message: 'Tu vehículo actual continúa activo sin cambios.',
        });
      },
      onError: (err) => {
        showBannerNotification({
          type: 'error',
          title: 'No se pudo cancelar',
          message: err.message,
        });
      },
    });
  };
  const activeGenderPref = driverPreferences?.passenger_gender_preference ?? null;
  const genderPrefBadgeLabel =
    activeGenderPref === 'FEMENINO'
      ? 'SOLO MUJERES'
      : activeGenderPref === 'MASCULINO'
        ? 'SOLO HOMBRES'
        : activeGenderPref === 'OTRO'
          ? 'SOLO OTRO'
          : 'SIN FILTRO';

  const handleBenefitsPress = (): void => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    router.push('/(home)/profile/benefits' as any);
  };

  const navigationApp = useDriverSettingsStore((s) => s.navigationApp);
  const mapVisualType = useDriverSettingsStore((s) => s.mapVisualType);
  const navigationBadgeLabel =
    navigationApp === 'in_app'
      ? 'INTEGRADO'
      : getNavigationAppLabel(navigationApp).toUpperCase();
  const mapVisualSummaryLabel =
    mapVisualType === 'satellite'
      ? 'Satélite'
      : mapVisualType === 'hybrid'
        ? 'Híbrido'
        : 'Estándar';

  const handleNavigationSettingsPress = (): void => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    router.push('/(home)/profile/navigation' as any);
  };

  const handlePreferencesPress = (): void => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    router.push('/(home)/profile/preferences' as any);
  };

  const documentStatusLabel =
    complianceStatus === 'suspended_documents'
      ? 'Vencido'
      : hasActiveGraceDocs
        ? 'Prórroga'
        : complianceStatus === 'expiring_soon'
          ? 'Por vencer'
          : 'Al día';

  const documentCardStyle: {
    tone: 'garnet' | 'amber' | 'emerald';
    border: string;
    label: string;
  } =
    complianceStatus === 'suspended_documents'
      ? {
          tone: 'garnet',
          border: 'border-danger/40',
          label: 'text-danger',
        }
      : hasActiveGraceDocs || complianceStatus === 'expiring_soon'
        ? {
            tone: 'amber',
            border: 'border-warning/40',
            label: 'text-warning',
          }
        : {
            tone: 'emerald',
            border: 'border-success/35',
            label: 'text-success',
          };

  const formattedRating = ratingAverage.replace('.', ',');

  return (
    <View className="flex-1 bg-obsidian">
      <StatusBar style="light" />

      <SafeAreaView className="flex-1" edges={['top', 'bottom']}>
        {/* Header */}
        <View className="flex-row items-center px-5 py-3">
          <CircleIconButton
            icon="arrow-back"
            accessibilityLabel="Volver a la pantalla principal"
            onPress={() => {
              void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              router.back();
            }}
          />

          <Text className="text-platinum font-display text-2xl ml-4">
            Perfil
          </Text>
        </View>

        {/* Content */}
        {isLoading ? (
          <ProfileSkeleton />
        ) : error ? (
          <View className="flex-1 items-center justify-center px-6">
            <MineralSurface
              tone="surface"
              accent="rhodium"
              className="rounded-3xl p-6 items-center w-full max-w-[340px]"
            >
              <View className="w-12 h-12 rounded-2xl bg-danger-surface border border-danger/35 items-center justify-center">
                <Ionicons name="alert-circle-outline" size={26} color={THEME_COLORS.danger} />
              </View>
              <Text className="text-platinum font-display text-lg mt-4 mb-1.5 text-center">
                No se pudo cargar el perfil
              </Text>
              <Text className="text-ash font-montserrat text-xs text-center mb-5 leading-5">
                Revisá tu conexión a internet e intentá nuevamente.
              </Text>
              <Button
                label="Reintentar"
                onPress={() => {
                  void refetch();
                }}
              />
            </MineralSurface>
          </View>
        ) : (
          <ScrollView
            className="flex-1"
            contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 12, paddingBottom: 36 }}
            showsVerticalScrollIndicator={false}
            refreshControl={
              <RefreshControl
                refreshing={isRefetching}
                onRefresh={() => {
                  void handleRefresh();
                }}
                tintColor={THEME_COLORS.gold}
                colors={[THEME_COLORS.gold]}
              />
            }
          >
            {/* Identidad horizontal con avatar dorado */}
            <View className="flex-row items-center pt-1 pb-5">
              <TouchableOpacity
                activeOpacity={0.85}
                onPress={handleAvatarPress}
                disabled={isAvatarBusy}
                accessibilityRole="button"
                accessibilityLabel="Cambiar foto de perfil"
                className="relative mr-4"
              >
                <MetallicAvatarRing size={84} active>
                  <View className="w-full h-full items-center justify-center relative">
                    <ProfileAvatarImage
                      avatarUrl={avatarUrl}
                      expiresAt={user?.avatar_url_expires_at}
                      initials={fullName.slice(0, 2).toUpperCase()}
                      initialsClassName="text-gold font-display text-2xl"
                      onRefreshUrl={refreshAvatarUrl}
                    />
                    {isAvatarBusy && (
                      <View className="absolute inset-0 bg-black/70 items-center justify-center">
                        <ActivityIndicator size="small" color={THEME_COLORS.gold} />
                      </View>
                    )}
                  </View>
                </MetallicAvatarRing>

                <View className="absolute -bottom-0.5 -right-0.5 bg-gold border-2 border-obsidian w-8 h-8 rounded-full items-center justify-center">
                  <Ionicons name="camera-outline" size={15} color={THEME_COLORS.obsidian} />
                </View>
              </TouchableOpacity>

              <View className="flex-1">
                <Text className="text-gold font-montserrat-bold text-[11px] uppercase tracking-[1.5px]">
                  CONDUCTOR · BLACK
                </Text>
                <Text
                  className="text-platinum font-montserrat-bold text-xl mt-0.5"
                  numberOfLines={1}
                >
                  {fullName}
                </Text>
                {driverEmail ? (
                  <Text
                    className="text-ash font-montserrat text-sm mt-0.5"
                    numberOfLines={1}
                  >
                    {driverEmail}
                  </Text>
                ) : null}

                {isUploading && (
                  <TouchableOpacity
                    activeOpacity={0.75}
                    onPress={cancelUpload}
                    accessibilityRole="button"
                    accessibilityLabel="Cancelar subida de foto"
                    className="self-start mt-2 px-3 py-1 rounded-full bg-field border border-charcoal"
                  >
                    <Text className="text-platinum font-montserrat-medium text-xs">
                      Subiendo foto... Cancelar
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>

            {/* Línea divisoria dorada con degradé */}
            <MetallicDivider tone="gold" className="mb-5" />

            {/* Grilla 2 columnas: Calificación y Documentos */}
            <View className="flex-row gap-3 mb-4">
              <MineralSurface
                tone="benefit"
                accent="gold"
                className="flex-1 rounded-3xl p-4 justify-between min-h-[136px]"
              >
                <Text className="text-ash font-montserrat-semibold text-[11px] uppercase tracking-[1.2px]">
                  CALIFICACIÓN
                </Text>

                <View className="flex-row items-center my-2">
                  <Text
                    className="text-gold font-display text-[32px] leading-10"
                    style={{ fontVariant: ['tabular-nums'] }}
                  >
                    {formattedRating}
                  </Text>
                  <Ionicons
                    name="star"
                    size={20}
                    color={THEME_COLORS.gold}
                    style={{ marginLeft: 8 }}
                  />
                </View>

                <Text
                  className="text-ash font-montserrat text-xs"
                  style={{ fontVariant: ['tabular-nums'] }}
                >
                  {ratingCount} {ratingCount === 1 ? 'evaluación' : 'evaluaciones'}
                </Text>
              </MineralSurface>

              <TouchableOpacity
                activeOpacity={0.8}
                onPress={() => {
                  void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  handleDocumentsPress();
                }}
                accessibilityRole="button"
                accessibilityLabel={`Documentos: ${documentStatusLabel}`}
                className="flex-1"
              >
                <MineralSurface
                  tone={documentCardStyle.tone}
                  accent="rhodium"
                  className={`flex-1 rounded-3xl p-4 justify-between min-h-[136px] ${documentCardStyle.border}`}
                >
                  <View className="flex-row items-center justify-between">
                    <Text className="text-ash font-montserrat-semibold text-[11px] uppercase tracking-[1.2px]">
                      DOCUMENTOS
                    </Text>
                    <Ionicons name="chevron-forward" size={16} color={THEME_COLORS.platinum} />
                  </View>

                  <Text className={`font-montserrat-bold text-xl my-1 ${documentCardStyle.label}`}>
                    {documentStatusLabel}
                  </Text>

                  <Text className="text-ash font-montserrat text-xs leading-4">
                    Licencia, seguro y habilitaciones
                  </Text>
                </MineralSurface>
              </TouchableOpacity>
            </View>

            {/* Tarjeta Vehículo Activo */}
            <View className="mb-4">
              <VehicleCard
                vehicle={driverVehicles?.activeVehicle ?? vehicle}
                pendingVehicle={driverVehicles?.pendingVehicle ?? null}
                rejectedVehicle={driverVehicles?.rejectedVehicle ?? null}
                isCancellingPending={cancelVehicleChangeMutation.isPending}
                onChangeVehiclePress={handleChangeVehiclePress}
                onCancelPendingPress={handleCancelPendingVehiclePress}
                onRetryRejectedPress={handleRetryRejectedVehiclePress}
              />
            </View>

            {/* Tarjeta Navegación y mapa */}
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={handleNavigationSettingsPress}
              accessibilityRole="button"
              accessibilityLabel="Configurar app de navegación y estilo del mapa"
              className="mb-3"
            >
              <MineralSurface
                tone="surface"
                accent={navigationApp !== 'in_app' ? 'gold' : 'rhodium'}
                className="rounded-3xl p-4"
              >
                <View className="flex-row items-center justify-between mb-2">
                  <Ionicons
                    name="navigate-outline"
                    size={20}
                    color={navigationApp !== 'in_app' ? THEME_COLORS.gold : THEME_COLORS.ash}
                  />
                  <StatusPill
                    label={navigationBadgeLabel}
                    variant={navigationApp !== 'in_app' ? 'amber' : 'rhodium'}
                    className="px-2.5 py-0.5"
                  />
                </View>
                <Text className="text-platinum font-montserrat-bold text-[15px]">
                  Navegación y mapa
                </Text>
                <Text className="text-ash font-montserrat text-xs mt-0.5 leading-4">
                  {getNavigationAppLabel(navigationApp)} · Vista {mapVisualSummaryLabel}
                </Text>
              </MineralSurface>
            </TouchableOpacity>

            {/* Tarjeta Preferencias de seguridad y género de pasajeros */}
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={handlePreferencesPress}
              accessibilityRole="button"
              accessibilityLabel="Configurar preferencias de género de pasajeros"
              className="mb-3"
            >
              <MineralSurface
                tone="surface"
                accent={activeGenderPref ? 'gold' : 'rhodium'}
                className="rounded-3xl p-4"
              >
                <View className="flex-row items-center justify-between mb-2">
                  <Ionicons
                    name="shield-checkmark-outline"
                    size={20}
                    color={activeGenderPref ? THEME_COLORS.gold : THEME_COLORS.ash}
                  />
                  <StatusPill
                    label={genderPrefBadgeLabel}
                    variant={activeGenderPref ? 'amber' : 'rhodium'}
                    className="px-2.5 py-0.5"
                  />
                </View>
                <Text className="text-platinum font-montserrat-bold text-[15px]">
                  Preferencias de viaje
                </Text>
                <Text className="text-ash font-montserrat text-xs mt-0.5 leading-4">
                  Elegí por seguridad con qué género de pasajeros viajar
                </Text>
              </MineralSurface>
            </TouchableOpacity>

            {/* Tarjeta Club de Beneficios para Conductores */}
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={handleBenefitsPress}
              accessibilityRole="button"
              accessibilityLabel="Explorar beneficios y descuentos para conductores"
              className="mb-4"
            >
              <MineralSurface
                tone="benefit"
                accent="gold"
                className="rounded-3xl p-4"
              >
                <View className="flex-row items-center justify-between mb-2">
                  <Ionicons name="gift-outline" size={20} color={THEME_COLORS.gold} />
                  <StatusPill label="CLUB" variant="electrum" className="px-2.5 py-0.5" />
                </View>
                <Text className="text-platinum font-montserrat-bold text-[15px]">
                  Beneficios y descuentos
                </Text>
                <Text className="text-ash font-montserrat text-xs mt-0.5 leading-4">
                  Cupones exclusivos con código y QR en comercios adheridos
                </Text>
              </MineralSurface>
            </TouchableOpacity>

            {/* Grilla 2 columnas: Alertas y ajustes + Soporte */}
            <View className="flex-row gap-3 mb-7">
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={handleSettingsPress}
                accessibilityRole="button"
                accessibilityLabel="Alertas y ajustes"
                className="flex-1"
              >
                <MineralSurface
                  tone="surface"
                  accent="rhodium"
                  className="flex-1 rounded-3xl p-4 justify-between min-h-[144px]"
                >
                  <View className="flex-row items-center justify-between">
                    <Ionicons name="notifications-outline" size={20} color={THEME_COLORS.ash} />
                    <StatusPill
                      label={isPushRegistered ? 'ACTIVAS' : 'AJUSTAR'}
                      variant={isPushRegistered ? 'emerald' : 'amber'}
                      className="px-2.5 py-0.5"
                    />
                  </View>

                  <View className="mt-4">
                    <Text className="text-platinum font-montserrat-bold text-[15px]">
                      Alertas y ajustes
                    </Text>
                    <Text className="text-ash font-montserrat text-xs mt-1 leading-4">
                      Sonido, vibración y navegación
                    </Text>
                  </View>
                </MineralSurface>
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.8}
                onPress={() => {
                  void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  handleSupportPress();
                }}
                accessibilityRole="button"
                accessibilityLabel="Soporte 24/7"
                className="flex-1"
              >
                <MineralSurface
                  tone="surface"
                  accent="rhodium"
                  className="flex-1 rounded-3xl p-4 justify-between min-h-[144px]"
                >
                  <View className="flex-row items-center justify-between">
                    <Ionicons name="headset-outline" size={20} color={THEME_COLORS.ash} />
                    <StatusPill
                      label="24/7"
                      variant="rhodium"
                      className="px-2.5 py-0.5"
                    />
                  </View>

                  <View className="mt-4">
                    <Text className="text-platinum font-montserrat-bold text-[15px]">
                      Soporte
                    </Text>
                    <Text className="text-ash font-montserrat text-xs mt-1 leading-4">
                      Atención para conductores
                    </Text>
                  </View>
                </MineralSurface>
              </TouchableOpacity>
            </View>

            {/* Botón Cerrar sesión + enlaces legales */}
            <View>
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={handleLogoutPress}
                disabled={isLoggingOut}
                accessibilityRole="button"
                accessibilityLabel="Cerrar sesión"
                className={`w-full min-h-[56px] rounded-full bg-danger-surface border border-danger/35 flex-row items-center justify-center ${
                  isLoggingOut ? 'opacity-60' : ''
                }`}
              >
                {isLoggingOut ? (
                  <ActivityIndicator size="small" color={THEME_COLORS.danger} />
                ) : null}
                <Text className={`text-danger font-montserrat-bold text-base ${isLoggingOut ? 'ml-2' : ''}`}>
                  {isLoggingOut ? 'Cerrando sesión...' : 'Cerrar sesión'}
                </Text>
              </TouchableOpacity>

              <Text className="text-ash font-montserrat text-xs text-center mt-3 leading-4">
                Antes de salir te desconectamos: no recibís más viajes.
              </Text>

              <View className="flex-row items-center justify-center gap-6 mt-5">
                <TouchableOpacity
                  activeOpacity={0.75}
                  onPress={() => {
                    void openLegalUrl(DRIVER_PRIVACY_URL);
                  }}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  accessibilityRole="link"
                  accessibilityLabel="Política de privacidad"
                >
                  <Text className="text-ash font-montserrat-medium text-xs">
                    Privacidad
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  activeOpacity={0.75}
                  onPress={() => {
                    void openLegalUrl(DRIVER_TERMS_URL);
                  }}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  accessibilityRole="link"
                  accessibilityLabel="Términos y condiciones"
                >
                  <Text className="text-ash font-montserrat-medium text-xs">
                    Términos y condiciones
                  </Text>
                </TouchableOpacity>
              </View>

              <TouchableOpacity
                activeOpacity={0.7}
                onPress={() => setIsDeleteModalVisible(true)}
                disabled={isLoggingOut}
                accessibilityRole="button"
                accessibilityLabel="Eliminar cuenta"
                className="w-full py-3 mt-3 items-center justify-center"
              >
                <Text className="text-ash-muted font-montserrat text-xs">
                  Eliminar cuenta
                </Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        )}
      </SafeAreaView>

      <DriverDocumentsModal
        visible={isDocsModalVisible}
        onClose={() => setIsDocsModalVisible(false)}
      />

      <DeleteAccountModal
        visible={isDeleteModalVisible}
        onClose={() => setIsDeleteModalVisible(false)}
      />
    </View>
  );
}
