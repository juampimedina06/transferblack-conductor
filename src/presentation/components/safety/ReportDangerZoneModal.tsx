import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useQueryClient } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';

import { THEME_COLORS } from '@/core/constants/theme';
import { createDangerReport } from '@/core/safety/redZones/redZones.actions';
import {
  DANGER_CATEGORY_META,
  DANGER_REPORT_CATEGORIES,
  createDangerReportFormSchema,
  type DangerReportCategory,
} from '@/core/safety/redZones/redZones.interface';
import { useLocationStore } from '@/presentation/maps/store/useLocationStore';
import { RED_ZONES_QUERY_KEY } from '@/presentation/safety/hooks/useRedZonesFeed';
import {
  useRecentReportableTripsStore,
  type RecentReportableTrip,
} from '@/presentation/safety/store/useRecentReportableTripsStore';

export interface ReportableTripInput {
  id: string;
  publicCode?: string | null;
  pickup?: {
    address?: string | null;
    latitude?: number | null;
    longitude?: number | null;
  } | null;
  dropoff?: {
    address?: string | null;
    latitude?: number | null;
    longitude?: number | null;
  } | null;
}

interface ReportDangerZoneModalProps {
  visible: boolean;
  trip?: ReportableTripInput | null;
  onClose: () => void;
  onSuccess?: () => void;
}

type LocationPreset = 'pickup' | 'dropoff' | 'current';

const RADIUS_OPTIONS = [150, 300, 450, 600] as const;

const CATEGORY_ICONS: Record<DangerReportCategory, keyof typeof Ionicons.glyphMap> = {
  robbery_assault: 'alert-circle-outline',
  unsafe_area: 'warning-outline',
  road_block: 'ban-outline',
  suspicious_activity: 'eye-outline',
  other: 'flag-outline',
};

export const ReportDangerZoneModal: React.FC<ReportDangerZoneModalProps> = ({
  visible,
  trip: propTrip,
  onClose,
  onSuccess,
}) => {
  const queryClient = useQueryClient();
  const lastKnownLocation = useLocationStore((s) => s.lastKnownLocation);
  const recentTrips = useRecentReportableTripsStore((s) => s.trips);
  const markTripReported = useRecentReportableTripsStore((s) => s.markTripReported);

  const [referenceNowMs] = useState(() => Date.now());

  const eligibleTrips = useMemo(() => {
    const cutoff = referenceNowMs - 48 * 60 * 60 * 1000;
    return recentTrips.filter((t) => {
      const ts = new Date(t.closedAt).getTime();
      return Number.isFinite(ts) && ts >= cutoff && !t.reported;
    });
  }, [recentTrips, referenceNowMs]);

  const [selectedRecentTripId, setSelectedRecentTripId] = useState<string | null>(null);
  const [step, setStep] = useState<1 | 2 | 'done'>(1);
  const [locationPreset, setLocationPreset] = useState<LocationPreset>('dropoff');
  const [radiusMeters, setRadiusMeters] = useState<number>(300);
  const [category, setCategory] = useState<DangerReportCategory | null>(null);
  const [comment, setComment] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [submittedDurationLabel, setSubmittedDurationLabel] = useState<string>('7 días');

  const activeTrip: ReportableTripInput | RecentReportableTrip | null = useMemo(() => {
    if (propTrip?.id) return propTrip;
    if (selectedRecentTripId) {
      return eligibleTrips.find((t) => t.id === selectedRecentTripId) ?? eligibleTrips[0] ?? null;
    }
    return eligibleTrips[0] ?? null;
  }, [eligibleTrips, propTrip, selectedRecentTripId]);

  const hasPickupCoords =
    activeTrip?.pickup?.latitude != null && activeTrip?.pickup?.longitude != null;
  const hasDropoffCoords =
    activeTrip?.dropoff?.latitude != null && activeTrip?.dropoff?.longitude != null;
  const hasCurrentCoords =
    lastKnownLocation?.latitude != null && lastKnownLocation?.longitude != null;

  const resolvedCoords = useMemo(() => {
    if (locationPreset === 'pickup' && hasPickupCoords && activeTrip?.pickup) {
      return {
        lat: activeTrip.pickup.latitude as number,
        lng: activeTrip.pickup.longitude as number,
        label: activeTrip.pickup.address || 'Origen del viaje',
      };
    }
    if (locationPreset === 'dropoff' && hasDropoffCoords && activeTrip?.dropoff) {
      return {
        lat: activeTrip.dropoff.latitude as number,
        lng: activeTrip.dropoff.longitude as number,
        label: activeTrip.dropoff.address || 'Destino del viaje',
      };
    }
    if (hasCurrentCoords && lastKnownLocation) {
      return {
        lat: lastKnownLocation.latitude,
        lng: lastKnownLocation.longitude,
        label: 'Tu ubicación actual',
      };
    }
    if (hasPickupCoords && activeTrip?.pickup) {
      return {
        lat: activeTrip.pickup.latitude as number,
        lng: activeTrip.pickup.longitude as number,
        label: activeTrip.pickup.address || 'Origen del viaje',
      };
    }
    return null;
  }, [
    activeTrip,
    hasCurrentCoords,
    hasDropoffCoords,
    hasPickupCoords,
    lastKnownLocation,
    locationPreset,
  ]);

  const resetAndClose = () => {
    setStep(1);
    setCategory(null);
    setComment('');
    setRadiusMeters(300);
    setLocationPreset('dropoff');
    setErrorMessage(null);
    setIsSubmitting(false);
    onClose();
  };

  const handleSubmit = async () => {
    if (isSubmitting) return;
    setErrorMessage(null);

    if (!activeTrip?.id) {
      setErrorMessage('Necesitás un viaje reciente (últimas 48 h) para enviar un reporte.');
      return;
    }
    if (!resolvedCoords) {
      setErrorMessage('No pudimos determinar la ubicación del incidente.');
      return;
    }
    if (!category) {
      setErrorMessage('Elegí una categoría para describir el incidente.');
      return;
    }

    const validation = createDangerReportFormSchema.safeParse({
      tripId: activeTrip.id,
      category,
      lat: resolvedCoords.lat,
      lng: resolvedCoords.lng,
      radiusMeters,
      comment: comment.trim() || undefined,
    });

    if (!validation.success) {
      setErrorMessage(
        validation.error.issues[0]?.message || 'Revisá los datos ingresados.'
      );
      return;
    }

    setIsSubmitting(true);
    try {
      await createDangerReport(validation.data);
      markTripReported(activeTrip.id);
      void queryClient.invalidateQueries({ queryKey: RED_ZONES_QUERY_KEY });
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setSubmittedDurationLabel(DANGER_CATEGORY_META[category].durationLabel);
      setStep('done');
      onSuccess?.();
    } catch (err: unknown) {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'No se pudo enviar el reporte. Intentá nuevamente.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={resetAndClose}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        className="flex-1 justify-end bg-black/65"
      >
        <Pressable
          className="flex-1"
          onPress={isSubmitting ? undefined : resetAndClose}
          accessibilityRole="button"
          accessibilityLabel="Cerrar reporte de zona peligrosa"
        />

        <View className="bg-[#16151B] rounded-t-[28px] border-t border-white/10 max-h-[88%]">
          <View className="w-10 h-1 rounded-full bg-white/20 self-center mt-3 mb-2" />

          <ScrollView
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 32, paddingTop: 6 }}
          >
            {step === 'done' ? (
              <View className="items-center py-6">
                <View className="w-14 h-14 rounded-full bg-warning/15 border border-warning/40 items-center justify-center mb-4">
                  <Ionicons name="shield-checkmark" size={28} color={THEME_COLORS.warning} />
                </View>
                <Text className="text-platinum font-display text-xl text-center mb-2">
                  Alerta publicada
                </Text>
                <Text className="text-ash font-montserrat text-sm text-center leading-5 mb-6 px-2">
                  Gracias por cuidar a la comunidad. Tu reporte ya quedó registrado para
                  alertar a los demás conductores en la zona durante aproximadamente{' '}
                  <Text className="text-platinum font-montserrat-bold">
                    {submittedDurationLabel}
                  </Text>
                  .
                </Text>
                <TouchableOpacity
                  onPress={resetAndClose}
                  activeOpacity={0.85}
                  accessibilityRole="button"
                  accessibilityLabel="Listo"
                  className="w-full h-13 py-3.5 rounded-full bg-gold items-center justify-center"
                >
                  <Text className="text-obsidian font-montserrat-bold text-sm">
                    Entendido
                  </Text>
                </TouchableOpacity>
              </View>
            ) : (
              <>
                {/* Header */}
                <View className="flex-row items-center justify-between mb-4">
                  <View className="flex-1 mr-3">
                    <Text className="text-warning font-montserrat-bold text-[10px] uppercase tracking-[1.2px]">
                      PASO {step} DE 2 · SEGURIDAD COMUNITARIA
                    </Text>
                    <Text className="text-platinum font-display text-xl mt-0.5">
                      Reportar zona peligrosa
                    </Text>
                  </View>

                  <TouchableOpacity
                    onPress={resetAndClose}
                    disabled={isSubmitting}
                    hitSlop={10}
                    accessibilityRole="button"
                    accessibilityLabel="Cerrar"
                    className="w-9 h-9 rounded-full bg-field border border-charcoal items-center justify-center"
                  >
                    <Ionicons name="close" size={18} color={THEME_COLORS.platinum} />
                  </TouchableOpacity>
                </View>

                {!activeTrip ? (
                  <View className="py-6 items-center">
                    <Text className="text-ash font-montserrat text-sm text-center leading-5 mb-5">
                      Solo podés reportar una zona peligrosa vinculada a un viaje en curso o
                      finalizado en las últimas 48 horas.
                    </Text>
                    <TouchableOpacity
                      onPress={resetAndClose}
                      className="w-full h-12 rounded-full bg-field border border-charcoal items-center justify-center"
                    >
                      <Text className="text-platinum font-montserrat-bold text-sm">
                        Cerrar
                      </Text>
                    </TouchableOpacity>
                  </View>
                ) : step === 1 ? (
                  <>
                    {/* Selector de viaje reciente si vino desde el mapa sin trip fijo */}
                    {!propTrip && eligibleTrips.length > 1 && (
                      <View className="mb-4">
                        <Text className="text-ash font-montserrat-semibold text-[11px] uppercase tracking-[1.2px] mb-2">
                          VIAJE RECIENTE (ÚLTIMAS 48 H)
                        </Text>
                        <View className="gap-2">
                          {eligibleTrips.slice(0, 3).map((item) => {
                            const isSelected = activeTrip.id === item.id;
                            return (
                              <TouchableOpacity
                                key={item.id}
                                onPress={() => {
                                  void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                                  setSelectedRecentTripId(item.id);
                                }}
                                activeOpacity={0.8}
                                className={`px-3.5 py-2.5 rounded-2xl border flex-row items-center justify-between ${
                                  isSelected
                                    ? 'bg-warning-surface border-gold'
                                    : 'bg-field border-charcoal'
                                }`}
                              >
                                <Text
                                  numberOfLines={1}
                                  className="text-platinum font-montserrat-semibold text-xs flex-1 mr-2"
                                >
                                  #{item.publicCode} ·{' '}
                                  {item.dropoff?.address || item.pickup?.address || 'Viaje reciente'}
                                </Text>
                                <Ionicons
                                  name={isSelected ? 'radio-button-on' : 'radio-button-off'}
                                  size={18}
                                  color={isSelected ? THEME_COLORS.gold : THEME_COLORS.ash}
                                />
                              </TouchableOpacity>
                            );
                          })}
                        </View>
                      </View>
                    )}

                    {/* 1. Ubicación del incidente */}
                    <Text className="text-ash font-montserrat-semibold text-[11px] uppercase tracking-[1.2px] mb-2.5">
                      ¿DÓNDE OCURRIÓ EL INCIDENTE?
                    </Text>

                    <View className="gap-2.5 mb-5">
                      {hasPickupCoords && (
                        <TouchableOpacity
                          onPress={() => {
                            void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                            setLocationPreset('pickup');
                          }}
                          activeOpacity={0.8}
                          accessibilityRole="radio"
                          accessibilityState={{ checked: locationPreset === 'pickup' }}
                          className={`px-4 py-3 rounded-2xl border flex-row items-center justify-between ${
                            locationPreset === 'pickup'
                              ? 'bg-warning-surface border-gold'
                              : 'bg-field border-charcoal'
                          }`}
                        >
                          <View className="flex-1 mr-3">
                            <Text className="text-platinum font-montserrat-bold text-sm">
                              Origen del viaje
                            </Text>
                            <Text
                              numberOfLines={1}
                              className="text-ash font-montserrat text-xs mt-0.5"
                            >
                              {activeTrip.pickup?.address || 'Punto de retiro'}
                            </Text>
                          </View>
                          <Ionicons
                            name={
                              locationPreset === 'pickup'
                                ? 'radio-button-on'
                                : 'radio-button-off'
                            }
                            size={20}
                            color={
                              locationPreset === 'pickup'
                                ? THEME_COLORS.gold
                                : THEME_COLORS.ash
                            }
                          />
                        </TouchableOpacity>
                      )}

                      {hasDropoffCoords && (
                        <TouchableOpacity
                          onPress={() => {
                            void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                            setLocationPreset('dropoff');
                          }}
                          activeOpacity={0.8}
                          accessibilityRole="radio"
                          accessibilityState={{ checked: locationPreset === 'dropoff' }}
                          className={`px-4 py-3 rounded-2xl border flex-row items-center justify-between ${
                            locationPreset === 'dropoff'
                              ? 'bg-warning-surface border-gold'
                              : 'bg-field border-charcoal'
                          }`}
                        >
                          <View className="flex-1 mr-3">
                            <Text className="text-platinum font-montserrat-bold text-sm">
                              Destino del viaje
                            </Text>
                            <Text
                              numberOfLines={1}
                              className="text-ash font-montserrat text-xs mt-0.5"
                            >
                              {activeTrip.dropoff?.address || 'Punto de destino'}
                            </Text>
                          </View>
                          <Ionicons
                            name={
                              locationPreset === 'dropoff'
                                ? 'radio-button-on'
                                : 'radio-button-off'
                            }
                            size={20}
                            color={
                              locationPreset === 'dropoff'
                                ? THEME_COLORS.gold
                                : THEME_COLORS.ash
                            }
                          />
                        </TouchableOpacity>
                      )}

                      {hasCurrentCoords && (
                        <TouchableOpacity
                          onPress={() => {
                            void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                            setLocationPreset('current');
                          }}
                          activeOpacity={0.8}
                          accessibilityRole="radio"
                          accessibilityState={{ checked: locationPreset === 'current' }}
                          className={`px-4 py-3 rounded-2xl border flex-row items-center justify-between ${
                            locationPreset === 'current'
                              ? 'bg-warning-surface border-gold'
                              : 'bg-field border-charcoal'
                          }`}
                        >
                          <View className="flex-1 mr-3">
                            <Text className="text-platinum font-montserrat-bold text-sm">
                              Mi ubicación actual
                            </Text>
                            <Text className="text-ash font-montserrat text-xs mt-0.5">
                              Usar coordenadas GPS actuales
                            </Text>
                          </View>
                          <Ionicons
                            name={
                              locationPreset === 'current'
                                ? 'radio-button-on'
                                : 'radio-button-off'
                            }
                            size={20}
                            color={
                              locationPreset === 'current'
                                ? THEME_COLORS.gold
                                : THEME_COLORS.ash
                            }
                          />
                        </TouchableOpacity>
                      )}
                    </View>

                    {/* Radio estimado */}
                    <Text className="text-ash font-montserrat-semibold text-[11px] uppercase tracking-[1.2px] mb-2.5">
                      RADIO DE ALERTA ({radiusMeters} M)
                    </Text>
                    <View className="flex-row gap-2 mb-6">
                      {RADIUS_OPTIONS.map((r) => {
                        const selected = radiusMeters === r;
                        return (
                          <TouchableOpacity
                            key={r}
                            onPress={() => {
                              void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                              setRadiusMeters(r);
                            }}
                            activeOpacity={0.8}
                            className={`flex-1 h-11 rounded-full items-center justify-center border ${
                              selected
                                ? 'bg-warning-surface border-gold'
                                : 'bg-field border-charcoal'
                            }`}
                          >
                            <Text
                              className={`font-montserrat-semibold text-xs ${
                                selected ? 'text-gold' : 'text-platinum'
                              }`}
                            >
                              {r} m
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>

                    <TouchableOpacity
                      onPress={() => {
                        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                        setErrorMessage(null);
                        setStep(2);
                      }}
                      disabled={!resolvedCoords}
                      activeOpacity={0.85}
                      accessibilityRole="button"
                      accessibilityLabel="Continuar al paso 2"
                      className={`w-full h-13 py-3.5 rounded-full items-center justify-center ${
                        resolvedCoords ? 'bg-gold' : 'bg-charcoal'
                      }`}
                    >
                      <Text
                        className={`font-montserrat-bold text-sm ${
                          resolvedCoords ? 'text-obsidian' : 'text-ash'
                        }`}
                      >
                        Continuar
                      </Text>
                    </TouchableOpacity>
                  </>
                ) : (
                  <>
                    {/* Paso 2: Categoría + comentario */}
                    <Text className="text-ash font-montserrat-semibold text-[11px] uppercase tracking-[1.2px] mb-2.5">
                      TIPO DE INCIDENTE
                    </Text>

                    <View className="gap-2 mb-4">
                      {DANGER_REPORT_CATEGORIES.map((cat) => {
                        const meta = DANGER_CATEGORY_META[cat];
                        const selected = category === cat;
                        return (
                          <TouchableOpacity
                            key={cat}
                            onPress={() => {
                              void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                              setCategory(cat);
                              setErrorMessage(null);
                            }}
                            activeOpacity={0.8}
                            accessibilityRole="radio"
                            accessibilityState={{ checked: selected }}
                            className={`px-4 py-3 rounded-2xl border flex-row items-center justify-between ${
                              selected
                                ? 'bg-danger/15 border-danger'
                                : 'bg-field border-charcoal'
                            }`}
                          >
                            <View className="flex-row items-center flex-1 mr-3">
                              <Ionicons
                                name={CATEGORY_ICONS[cat]}
                                size={18}
                                color={selected ? '#EF4444' : THEME_COLORS.ash}
                              />
                              <View className="ml-3 flex-1">
                                <Text
                                  className={`font-montserrat-bold text-sm ${
                                    selected ? 'text-platinum' : 'text-platinum/90'
                                  }`}
                                >
                                  {meta.label}
                                </Text>
                                <Text className="text-ash font-montserrat text-[11px]">
                                  Vigencia estimada: {meta.durationLabel}
                                </Text>
                              </View>
                            </View>
                            <Ionicons
                              name={selected ? 'radio-button-on' : 'radio-button-off'}
                              size={19}
                              color={selected ? '#EF4444' : THEME_COLORS.ash}
                            />
                          </TouchableOpacity>
                        );
                      })}
                    </View>

                    <Text className="text-ash font-montserrat-semibold text-[11px] uppercase tracking-[1.2px] mb-2">
                      COMENTARIO BREVE (OPCIONAL)
                    </Text>
                    <TextInput
                      value={comment}
                      onChangeText={setComment}
                      maxLength={300}
                      multiline
                      numberOfLines={3}
                      placeholder="Ej: Semáforo oscuro, intento de robo en la esquina..."
                      placeholderTextColor={THEME_COLORS.ash}
                      textAlignVertical="top"
                      className="min-h-[78px] rounded-2xl bg-field border border-charcoal px-4 py-3 text-platinum font-montserrat text-sm mb-1.5"
                    />
                    <Text className="text-ash/70 font-montserrat text-[11px] text-right mb-3">
                      {comment.length}/300
                    </Text>

                    {errorMessage ? (
                      <View className="rounded-2xl bg-danger/15 border border-danger/40 px-3.5 py-2.5 mb-4 flex-row items-center gap-2">
                        <Ionicons name="alert-circle" size={16} color="#EF4444" />
                        <Text className="text-danger font-montserrat-medium text-xs flex-1">
                          {errorMessage}
                        </Text>
                      </View>
                    ) : null}

                    <View className="flex-row gap-3">
                      <TouchableOpacity
                        onPress={() => {
                          setErrorMessage(null);
                          setStep(1);
                        }}
                        disabled={isSubmitting}
                        activeOpacity={0.8}
                        className="h-13 px-5 py-3.5 rounded-full bg-field border border-charcoal items-center justify-center"
                      >
                        <Text className="text-platinum font-montserrat-semibold text-sm">
                          Atrás
                        </Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        onPress={() => {
                          void handleSubmit();
                        }}
                        disabled={isSubmitting || !category}
                        activeOpacity={0.85}
                        accessibilityRole="button"
                        accessibilityLabel="Enviar reporte de zona peligrosa"
                        className={`flex-1 h-13 py-3.5 rounded-full items-center justify-center flex-row gap-2 ${
                          category && !isSubmitting ? 'bg-danger' : 'bg-charcoal'
                        }`}
                      >
                        {isSubmitting ? (
                          <ActivityIndicator size="small" color="#FFFFFF" />
                        ) : (
                          <Text
                            className={`font-montserrat-bold text-sm ${
                              category ? 'text-white' : 'text-ash'
                            }`}
                          >
                            Publicar alerta
                          </Text>
                        )}
                      </TouchableOpacity>
                    </View>
                  </>
                )}
              </>
            )}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};
