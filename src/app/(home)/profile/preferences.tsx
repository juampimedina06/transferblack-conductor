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
import { MetallicDivider } from '@/presentation/components/ui/MetallicDivider';
import { MineralSurface } from '@/presentation/components/ui/MineralSurface';
import { SkeletonBox } from '@/presentation/components/ui/SkeletonBox';
import { StatusPill } from '@/presentation/components/ui/StatusPill';

interface PreferenceOptionItem {
  value: PassengerGenderPreference;
  label: string;
  description: string;
}

const PASSENGER_GENDER_OPTIONS: PreferenceOptionItem[] = [
  {
    value: null,
    label: 'Sin preferencia',
    description: 'Recibís viajes de todos los pasajeros disponibles.',
  },
  {
    value: 'FEMENINO',
    label: 'Solo pasajeras mujeres',
    description: 'Únicamente pasajeras que declararon género femenino.',
  },
  {
    value: 'MASCULINO',
    label: 'Solo pasajeros hombres',
    description: 'Únicamente pasajeros que declararon género masculino.',
  },
  {
    value: 'OTRO',
    label: 'Solo pasajeros de género otro',
    description: 'Únicamente pasajeros que declararon género otro.',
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
        contentContainerStyle={{ paddingTop: 14, paddingBottom: 36 }}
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
        {/* Cabecera de sección + estado */}
        <View className="flex-row items-center justify-between mb-3 px-1">
          <Text className="text-ash font-montserrat-semibold text-[11px] uppercase tracking-[1.5px]">
            GÉNERO DE PASAJEROS
          </Text>
          <StatusPill
            label={currentPreference ? 'FILTRO ACTIVO' : 'SIN FILTRO'}
            variant={currentPreference ? 'amber' : 'rhodium'}
            className="px-2.5 py-0.5"
          />
        </View>

        {isLoading && !data ? (
          <MineralSurface tone="surface" accent="rhodium" className="rounded-3xl p-4 gap-4">
            {[0, 1, 2, 3].map((idx) => (
              <SkeletonBox key={idx} className="h-12 w-full rounded-xl" />
            ))}
          </MineralSurface>
        ) : error && !data ? (
          <MineralSurface tone="garnet" accent="rhodium" className="rounded-3xl p-5">
            <View className="flex-row items-center mb-2">
              <Ionicons name="alert-circle" size={18} color={THEME_COLORS.danger} />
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
          <MineralSurface tone="surface" accent="rhodium" className="rounded-3xl overflow-hidden">
            {PASSENGER_GENDER_OPTIONS.map((option, index) => {
              const isSelected = currentPreference === option.value;
              const isLast = index === PASSENGER_GENDER_OPTIONS.length - 1;
              return (
                <View key={option.value ?? 'NONE'}>
                  <TouchableOpacity
                    activeOpacity={0.75}
                    disabled={updateMutation.isPending}
                    onPress={() => handleSelectPreference(option.value)}
                    accessibilityRole="radio"
                    accessibilityState={{
                      selected: isSelected,
                      checked: isSelected,
                      disabled: updateMutation.isPending,
                    }}
                    accessibilityLabel={`${option.label}: ${option.description}`}
                    className="px-5 py-4 flex-row items-center justify-between min-h-[68px]"
                  >
                    <View className="flex-1 pr-4">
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

                    <Ionicons
                      name={isSelected ? 'checkmark-circle' : 'ellipse-outline'}
                      size={22}
                      color={isSelected ? THEME_COLORS.gold : THEME_COLORS.charcoal}
                    />
                  </TouchableOpacity>
                  {!isLast && <MetallicDivider tone="mineral" className="my-0 mx-5" />}
                </View>
              );
            })}
          </MineralSurface>
        )}

        {/* Aclaración editorial limpia (sin tarjeta anidada ni ícono encapsulado) */}
        <View className="mt-5 pl-3.5 border-l-2 border-gold/60">
          <Text className="text-platinum/90 font-montserrat-medium text-xs leading-5">
            Vas a recibir menos viajes. A los pasajeros que no declararon su género no se les
            ofrecerán tus viajes.
          </Text>
          <Text className="text-ash-muted font-montserrat text-xs leading-5 mt-1.5">
            Podés cambiar esta opción en cualquier momento; el servidor aplica el filtro sobre las
            próximas solicitudes.
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
