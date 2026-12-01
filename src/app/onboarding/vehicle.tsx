import React from 'react';
import { View, Text, ScrollView, KeyboardAvoidingView, Platform, RefreshControl } from 'react-native';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { router } from 'expo-router';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { vehicleSchema, VehicleFormData, documentMetadataSchema } from '../../presentation/onboarding/schemas/onboarding.schema';
import { z } from 'zod';
import { DocumentType, useOnboardingStore } from '../../presentation/onboarding/store/useOnboardingStore';
import { useDraftDocuments } from '../../presentation/onboarding/hooks/useOnboardingMutations';
import { DocumentItem } from '../../presentation/onboarding/components/DocumentItem';
import { AmbientGlow } from '../../presentation/components/ui/AmbientGlow';
import { CircleIconButton } from '../../presentation/components/ui/CircleIconButton';
import { Input } from '../../presentation/components/ui/Input';
import { Button } from '../../presentation/components/ui/Button';
import { Select, SelectOption } from '../../presentation/components/ui/Select';
import { showBannerNotification } from '../../presentation/notifications/store/useBannerNotificationStore';
import { THEME_COLORS } from '../../core/constants/theme';

const YEAR_OPTIONS: SelectOption[] = Array.from(
  { length: new Date().getFullYear() + 1 - 2011 + 1 },
  (_, i) => {
    const yr = new Date().getFullYear() + 1 - i;
    return { label: String(yr), value: yr };
  }
);

const COLOR_OPTIONS: SelectOption[] = [
  { label: 'Negro Obsidian', value: 'Negro' },
  { label: 'Gris Plata', value: 'Gris Plata' },
  { label: 'Gris Oscuro / Plomo', value: 'Gris Oscuro' },
  { label: 'Blanco Perla / Puro', value: 'Blanco' },
  { label: 'Azul Noche / Marino', value: 'Azul Marino' },
  { label: 'Otro Color', value: 'Otro' },
];

const SEAT_OPTIONS: SelectOption[] = [
  { label: '4 Asientos Pasajeros', value: 4 },
  { label: '5 Asientos Pasajeros', value: 5 },
  { label: '6 Asientos (SUV / Van)', value: 6 },
  { label: '7 Asientos (Van)', value: 7 },
  { label: '8 Asientos (Van VIP)', value: 8 },
];

const VEHICLE_TYPE_OPTIONS: SelectOption[] = [
  { label: 'Sedán Ejecutivo', value: 'Sedán' },
  { label: 'SUV Premium', value: 'SUV' },
  { label: 'Van VIP / Ejecutiva', value: 'Van' },
  { label: 'Monovolumen', value: 'Monovolumen' },
  { label: 'Blindado Especial', value: 'Blindado' },
];

export default function VehicleScreen() {
  const insets = useSafeAreaInsets();
  const { vehicleData, isHydrated, setVehicleData, setCurrentStep, documents } = useOnboardingStore();
  const { isFetching: isFetchingDrafts, refetch: refetchDrafts } = useDraftDocuments();

  const brandRef = React.useRef<any>(null);
  const modelRef = React.useRef<any>(null);
  const engineRef = React.useRef<any>(null);

  const { control, handleSubmit, reset, formState: { errors, isDirty } } = useForm<z.input<typeof vehicleSchema>, any, VehicleFormData>({
    resolver: zodResolver(vehicleSchema),
    mode: 'onTouched',
    defaultValues: vehicleData || ({
      plate: '',
      brand: '',
      model: '',
      year: undefined,
      color: '',
      seatCount: undefined,
      vehicleType: '',
      chassisNumber: '',
      engineNumber: '',
    } as unknown as z.input<typeof vehicleSchema>),
  });

  React.useEffect(() => {
    if (isHydrated && vehicleData && !isDirty) {
      reset(vehicleData);
    }
  }, [isHydrated, vehicleData, isDirty, reset]);

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/onboarding/profile' as any);
    }
  };

  const getMissingVehicleDocuments = (): string[] => {
    const missing: string[] = [];
    const vehicleDocTypes: { type: DocumentType; label: string }[] = [
      { type: 'vehicle_title', label: 'Título del Vehículo' },
      { type: 'itv', label: 'ITV / RTO' },
    ];

    for (const { type, label } of vehicleDocTypes) {
      const state = documents[type];
      if (!state || state.uploadStatus !== 'uploaded' || !state.filePath) {
        missing.push(label);
        continue;
      }

      const hasDates = !!state.metadata?.issuedAt && !!state.metadata?.expiresAt;
      if (!hasDates) {
        missing.push(`${label} (fechas de vigencia)`);
        continue;
      }

      if (!state.metadata?.documentNumber || state.metadata.documentNumber.trim() === '') {
        missing.push(`${label} (número de documento/trámite)`);
        continue;
      }

      const parsed = documentMetadataSchema.safeParse(state.metadata);
      if (!parsed.success) {
        missing.push(`${label} (revisá los datos ingresados)`);
      }
    }

    return missing;
  };

  const onSubmit = (data: VehicleFormData) => {
    const missingDocs = getMissingVehicleDocuments();
    if (missingDocs.length > 0) {
      showBannerNotification({
        type: 'warning',
        title: 'Faltan documentos del vehículo',
        message: `Completá: ${missingDocs.join(', ')}.`,
        durationMs: 5000,
      });
      return;
    }

    setVehicleData(data);
    setCurrentStep(3);
    router.push('/onboarding/documents' as any);
  };

  return (
    <SafeAreaView edges={['top']} className="flex-1 bg-obsidian relative overflow-hidden">
      <AmbientGlow position="top" height={320} opacity={0.1} />

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        className="flex-1"
      >
        <ScrollView
          className="flex-1 px-5"
          contentContainerStyle={{
            paddingTop: 12,
            paddingBottom: 28,
          }}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          refreshControl={
            <RefreshControl
              refreshing={isFetchingDrafts}
              onRefresh={() => {
                void refetchDrafts();
              }}
              tintColor={THEME_COLORS.gold}
              colors={[THEME_COLORS.gold]}
            />
          }
        >
          {/* Top Row: Back + Step indicator */}
          <View className="flex-row items-center justify-between mb-5">
            <CircleIconButton
              onPress={handleBack}
              accessibilityLabel="Volver al paso anterior"
            />
            <Text className="text-ash font-montserrat-semibold text-xs tracking-widest uppercase">
              PASO 2 DE 3
            </Text>
          </View>

          {/* Progress Stepper */}
          <View className="mb-7">
            <View className="flex-row gap-2 h-1 w-full mb-2.5">
              <View className="flex-1 bg-gold rounded-full" />
              <View className="flex-1 bg-gold rounded-full" />
              <View className="flex-1 bg-charcoal rounded-full" />
            </View>
            <View className="flex-row items-center justify-between">
              <Text className="text-ash font-montserrat text-xs">
                Datos personales
              </Text>
              <Text className="text-gold font-montserrat-semibold text-xs">
                Vehículo · Unidad
              </Text>
            </View>
          </View>

          {/* Header Title */}
          <View className="mb-7">
            <Text className="text-3xl font-display text-platinum mb-2.5">
              Datos del vehículo
            </Text>
            <Text className="text-ash font-montserrat text-base leading-6">
              Registrá la unidad con la que vas a brindar el servicio de traslado exclusivo.
            </Text>
          </View>

          {/* Sección: Datos Principales */}
          <Text className="text-xs font-montserrat-semibold text-ash uppercase tracking-widest mb-4">
            IDENTIFICACIÓN BÁSICA
          </Text>

          <Controller
            control={control}
            name="plate"
            render={({ field: { onChange, onBlur, value } }) => (
              <Input
                label="Patente / dominio"
                placeholder="AB 123 CD"
                autoCapitalize="characters"
                returnKeyType="next"
                onSubmitEditing={() => brandRef.current?.focus()}
                onBlur={onBlur}
                onChangeText={onChange}
                value={value}
                error={errors.plate?.message}
              />
            )}
          />

          <View className="flex-row gap-3">
            <View className="flex-1">
              <Controller
                control={control}
                name="brand"
                render={({ field: { onChange, onBlur, value } }) => (
                  <Input
                    ref={brandRef}
                    label="Marca"
                    placeholder="Mercedes-Benz"
                    autoCapitalize="words"
                    returnKeyType="next"
                    onSubmitEditing={() => modelRef.current?.focus()}
                    onBlur={onBlur}
                    onChangeText={onChange}
                    value={value}
                    error={errors.brand?.message}
                  />
                )}
              />
            </View>
            <View className="flex-1">
              <Controller
                control={control}
                name="model"
                render={({ field: { onChange, onBlur, value } }) => (
                  <Input
                    ref={modelRef}
                    label="Modelo"
                    placeholder="Clase C"
                    autoCapitalize="words"
                    returnKeyType="done"
                    onBlur={onBlur}
                    onChangeText={onChange}
                    value={value}
                    error={errors.model?.message}
                  />
                )}
              />
            </View>
          </View>

          <View className="flex-row gap-3">
            <View className="flex-1">
              <Controller
                control={control}
                name="year"
                render={({ field: { onChange, value } }) => (
                  <Select
                    label="Año"
                    placeholder="Seleccionar"
                    title="Año de fabricación"
                    options={YEAR_OPTIONS}
                    value={value as number | undefined}
                    onSelect={onChange}
                    error={errors.year?.message}
                  />
                )}
              />
            </View>
            <View className="flex-1">
              <Controller
                control={control}
                name="color"
                render={({ field: { onChange, value } }) => (
                  <Select
                    label="Color"
                    placeholder="Seleccionar"
                    title="Color de la carrocería"
                    options={COLOR_OPTIONS}
                    value={value}
                    onSelect={onChange}
                    error={errors.color?.message}
                  />
                )}
              />
            </View>
          </View>

          <View className="flex-row gap-3">
            <View className="flex-1">
              <Controller
                control={control}
                name="seatCount"
                render={({ field: { onChange, value } }) => (
                  <Select
                    label="Asientos"
                    placeholder="Seleccionar"
                    title="Capacidad de pasajeros"
                    options={SEAT_OPTIONS}
                    value={value as number | undefined}
                    onSelect={onChange}
                    error={errors.seatCount?.message}
                  />
                )}
              />
            </View>
            <View className="flex-1">
              <Controller
                control={control}
                name="vehicleType"
                render={({ field: { onChange, value } }) => (
                  <Select
                    label="Categoría"
                    placeholder="Seleccionar"
                    title="Categoría del vehículo"
                    options={VEHICLE_TYPE_OPTIONS}
                    value={value}
                    onSelect={onChange}
                    error={errors.vehicleType?.message}
                  />
                )}
              />
            </View>
          </View>

          {/* Sección: Datos Técnicos */}
          <Text className="text-xs font-montserrat-semibold text-ash uppercase tracking-widest mt-3 mb-4">
            INFORMACIÓN TÉCNICA
          </Text>

          <Controller
            control={control}
            name="chassisNumber"
            render={({ field: { onChange, onBlur, value } }) => (
              <Input
                label="Número de chasis (VIN)"
                placeholder="17 caracteres alfanuméricos"
                autoCapitalize="characters"
                returnKeyType="next"
                onSubmitEditing={() => engineRef.current?.focus()}
                onBlur={onBlur}
                onChangeText={onChange}
                value={value}
                error={errors.chassisNumber?.message}
              />
            )}
          />

          <Controller
            control={control}
            name="engineNumber"
            render={({ field: { onChange, onBlur, value } }) => (
              <Input
                ref={engineRef}
                label="Número de motor"
                placeholder="Número grabado en el motor"
                autoCapitalize="characters"
                returnKeyType="done"
                onSubmitEditing={() => {
                  void handleSubmit(onSubmit)();
                }}
                onBlur={onBlur}
                onChangeText={onChange}
                value={value}
                error={errors.engineNumber?.message}
              />
            )}
          />

          {/* Sección: Documentos del Vehículo */}
          <View className="mt-4 mb-3">
            <Text className="text-xs font-montserrat-semibold text-ash uppercase tracking-widest mb-1.5">
              DOCUMENTACIÓN DEL VEHÍCULO
            </Text>
            <Text className="text-ash font-montserrat text-xs leading-5">
              Subí el título de propiedad y la constancia de ITV/RTO obligatorios de tu unidad.
            </Text>
          </View>

          <DocumentItem
            type="vehicle_title"
            stepIndex={1}
            totalSteps={2}
          />

          <DocumentItem
            type="itv"
            stepIndex={2}
            totalSteps={2}
          />
        </ScrollView>

        {/* Sticky Action Footer */}
        <View
          className="px-5 pt-3 border-t border-charcoal/70 bg-obsidian"
          style={{ paddingBottom: Math.max(insets.bottom, 16) }}
        >
          <Button
            label="Continuar"
            variant="primary"
            onPress={() => {
              void handleSubmit(onSubmit)();
            }}
          />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}


