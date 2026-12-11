import React from 'react';
import {
  ActivityIndicator,
  RefreshControl,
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
import type { PassengerGenderPreference } from '@/core/driver/interface/driverPreferences.interface';
import {
  useDriverPreferences,
  useUpdateDriverPreferences,
} from '@/presentation/driver/hooks/useDriverPreferences';
import { showBannerNotification } from '@/presentation/notifications/store/useBannerNotificationStore';
import { CircleIconButton } from '@/presentation/components/ui/CircleIconButton';
import { MineralSurface } from '@/presentation/components/ui/MineralSurface';
import { SkeletonBox } from '@/presentation/components/ui/SkeletonBox';
import { StatusPill } from '@/presentation/components/ui/StatusPill';

interface PreferenceOptionItem {
  value: PassengerGenderPreference;
  label: string;
  description: string;
  icon: keyof typeof Ionicons.glyphMap;
}

const PASSENGER_GENDER_OPTIONS: PreferenceOptionItem[] = [
  {
    value: null,
    label: 'Sin preferencia',
    description: 'Recibís viajes de todos los pasajeros disponibles.',
    icon: 'people-outline',
  },
  {
    value: 'FEMENINO',
    label: 'Solo pasajeras mujeres',
    description: 'Recibís únicamente viajes de pasajeras con género femenino.',
    icon: 'female',
  },
  {
    value: 'MASCULINO',
    label: 'Solo pasajeros hombres',
    description: 'Recibís únicamente viajes de pasajeros con género masculino.',
    icon: 'male',
  },
  {
    value: 'OTRO',
    label: 'Solo pasajeros de género otro',
    description: 'Recibís únicamente viajes de pasajeros que declararon género otro.',
    icon: 'person-outline',
  },
];

export default function DriverPreferencesScreen(): React.JSX.Element {
  const {
    data,
    isLoading,
    isRefetching,
    error,
    refetch,
  } = useDriverPreferences();

  const updateMutation = useUpdateDriverPreferences();
  const currentPreference: PassengerGenderPreference = data?.passenger_gender_preference ?? null;

  const handleSelectPreference = (nextValue: PassengerGenderPreference): void => {
    if (updateMutation.isPending || nextValue === currentPreference) {
      return;
    }

    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

    updateMutation.mutate(nextValue, {
      onSuccess: () => {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        showBannerNotification({
          type: 'success',
          title: 'Preferencia actualizada',
          message:
            nextValue === null
              ? 'Ahora recibirás ofertas de todos los pasajeros.'
              : 'El servidor solo te enviará ofertas que cumplan tu preferencia.',
          durationMs: 3200,
        });
      },
      onError: (err: Error) => {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        showBannerNotification({
          type: 'error',
          title: 'No se pudo guardar',
          message: err.message || 'Intentá nuevamente en unos segundos.',
          durationMs: 4200,
        });
      },
    });
  };

  return (
    <SafeAreaView className="flex-1 bg-obsidian" edges={['top', 'bottom']}>
      <StatusBar style="light" />

      {/* Header */}
      <View className="px-5 py-3 flex-row items-center justify-between">
        <View className="flex-row items-center flex-1">
          <CircleIconButton
            icon="arrow-back"
            accessibilityLabel="Volver a mi perfil"
            onPress={() => {
              void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              router.back();
            }}
          />
          <View className="ml-4 flex-1">
            <Text className="text-platinum font-display text-2xl">Preferencias</Text>
            <Text className="text-ash font-montserrat text-xs mt-0.5">
              Seguridad y filtrado de pasajeros
            </Text>
          </View>
        </View>
        {updateMutation.isPending && (
          <ActivityIndicator size="small" color={THEME_COLORS.gold} />
        )}
      </View>

      <ScrollView
        className="flex-1 px-5"
        contentContainerStyle={{ paddingTop: 12, paddingBottom: 36 }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={() => {
              void refetch();
            }}
            tintColor={THEME_COLORS.gold}
            colors={[THEME_COLORS.gold]}
          />
        }
      >
        {/* Aclaración visible sobre menor volumen de viajes */}
        <MineralSurface tone="surface" accent="gold" className="rounded-3xl p-4 mb-5">
          <View className="flex-row items-start">
            <View className="w-10 h-10 rounded-2xl bg-field border border-gold/40 items-center justify-center mr-3 mt-0.5">
              <Ionicons name="shield-checkmark-outline" size={20} color={THEME_COLORS.gold} />
            </View>
            <View className="flex-1">
              <View className="flex-row items-center justify-between mb-1">
                <Text className="text-gold font-montserrat-bold text-xs uppercase tracking-[1px]">
                  Preferencia de seguridad
                </Text>
                <StatusPill
                  label={currentPreference ? 'FILTRO ACTIVO' : 'SIN FILTRO'}
                  variant={currentPreference ? 'amber' : 'emerald'}
                  className="px-2.5 py-0.5"
                />
              </View>
              <Text className="text-platinum/90 font-montserrat text-xs leading-5">
                Vas a recibir menos viajes. A los pasajeros que no declararon su género no se les
                ofrecerán tus viajes.
              </Text>
            </View>
          </View>
        </MineralSurface>

        <Text className="text-ash font-montserrat-semibold text-[11px] uppercase tracking-[1.5px] mb-3 px-1">
          GÉNERO DE PASAJEROS QUE ACEPTÁS
        </Text>

        {isLoading && !data ? (
          <View className="gap-3">
            {[0, 1, 2, 3].map((idx) => (
              <SkeletonBox key={idx} className="h-20 w-full rounded-3xl" />
            ))}
          </View>
        ) : error && !data ? (
          <MineralSurface tone="garnet" accent="rhodium" className="rounded-3xl p-5">
            <View className="flex-row items-center mb-2">
              <Ionicons name="alert-circle" size={20} color={THEME_COLORS.danger} />
              <Text className="text-danger font-montserrat-bold text-sm ml-2">
                No pudimos cargar tus preferencias
              </Text>
            </View>
            <Text className="text-platinum/85 font-montserrat text-xs leading-5 mb-4">
              {error instanceof Error
                ? error.message
                : 'Revisá tu conexión e intentá nuevamente.'}
            </Text>
            <TouchableOpacity
              onPress={() => void refetch()}
              accessibilityRole="button"
              accessibilityLabel="Reintentar carga de preferencias"
              className="self-start px-5 py-2.5 rounded-full bg-danger/15 border border-danger/40"
            >
              <Text className="text-danger font-montserrat-semibold text-xs">Reintentar</Text>
            </TouchableOpacity>
          </MineralSurface>
        ) : (
          <View className="gap-3">
            {PASSENGER_GENDER_OPTIONS.map((option) => {
              const isSelected = currentPreference === option.value;
              return (
                <TouchableOpacity
                  key={option.value ?? 'NONE'}
                  activeOpacity={0.85}
                  disabled={updateMutation.isPending}
                  onPress={() => handleSelectPreference(option.value)}
                  accessibilityRole="radio"
                  accessibilityState={{
                    selected: isSelected,
                    checked: isSelected,
                    disabled: updateMutation.isPending,
                  }}
                  accessibilityLabel={`${option.label}: ${option.description}`}
                >
                  <MineralSurface
                    tone={isSelected ? 'benefit' : 'surface'}
                    accent={isSelected ? 'gold' : 'rhodium'}
                    className={`rounded-3xl p-4 flex-row items-center justify-between ${
                      isSelected ? 'border-gold/70' : ''
                    }`}
                  >
                    <View className="flex-row items-center flex-1 mr-3">
                      <View
                        className={`w-11 h-11 rounded-2xl items-center justify-center mr-3.5 border ${
                          isSelected
                            ? 'bg-warning-surface border-gold/60'
                            : 'bg-field border-charcoal'
                        }`}
                      >
                        <Ionicons
                          name={option.icon}
                          size={20}
                          color={isSelected ? THEME_COLORS.gold : THEME_COLORS.ash}
                        />
                      </View>
                      <View className="flex-1">
                        <Text
                          className={`font-montserrat-bold text-[15px] ${
                            isSelected ? 'text-gold' : 'text-platinum'
                          }`}
                        >
                          {option.label}
                        </Text>
                        <Text className="text-ash font-montserrat text-xs mt-0.5 leading-4">
                          {option.description}
                        </Text>
                      </View>
                    </View>

                    <View
                      className={`w-6 h-6 rounded-full border-2 items-center justify-center ${
                        isSelected ? 'border-gold bg-gold/15' : 'border-charcoal bg-field'
                      }`}
                    >
                      {isSelected && <View className="w-2.5 h-2.5 rounded-full bg-gold" />}
                    </View>
                  </MineralSurface>
                </TouchableOpacity>
              );
            })}
          </View>
        )}

        <Text className="text-ash-muted font-montserrat text-xs leading-5 mt-5 px-1">
          Podés cambiar esta preferencia en cualquier momento. El filtro se aplica de inmediato en
          el servidor sobre las próximas solicitudes de viaje.
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}
