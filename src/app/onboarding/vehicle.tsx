import React, { useMemo, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  RefreshControl,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { router } from 'expo-router';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { z } from 'zod';
import {
  vehicleSchema,
  VehicleFormData,
  documentMetadataSchema,
} from '../../presentation/onboarding/schemas/onboarding.schema';
import {
  DocumentType,
  useOnboardingStore,
} from '../../presentation/onboarding/store/useOnboardingStore';
import { useDraftDocuments } from '../../presentation/onboarding/hooks/useOnboardingMutations';
import { DocumentItem } from '../../presentation/onboarding/components/DocumentItem';
import { AmbientGlow } from '../../presentation/components/ui/AmbientGlow';
import { CircleIconButton } from '../../presentation/components/ui/CircleIconButton';
import { Input } from '../../presentation/components/ui/Input';
import { Button } from '../../presentation/components/ui/Button';
import { MineralSurface } from '../../presentation/components/ui/MineralSurface';
import { Select, SelectOption } from '../../presentation/components/ui/Select';
import { VehicleModelPickerModal } from '../../presentation/components/vehicle/VehicleModelPickerModal';
import { VehiclePreviewImage } from '../../presentation/components/vehicle/VehiclePreviewImage';
import { showBannerNotification } from '../../presentation/notifications/store/useBannerNotificationStore';
import { useVehicleCatalog } from '../../presentation/vehicle/hooks/useVehicleCatalog';
import {
  DEFAULT_VEHICLE_CATALOG_MODELS,
  VEHICLE_COLOR_OPTIONS,
  findCatalogModel,
  findVehicleColorOption,
  formatArgentinePlate,
} from '../../core/vehicle/data/vehicleCatalog';
import type { VehicleCatalogModel } from '../../core/vehicle/interface/vehicleCatalog.interface';
import { THEME_COLORS } from '../../core/constants/theme';

const YEAR_OPTIONS: SelectOption[] = Array.from(
  { length: new Date().getFullYear() + 1 - 2011 + 1 },
  (_, i) => {
    const yr = new Date().getFullYear() + 1 - i;
    return { label: String(yr), value: yr };
  }
);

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
  const { vehicleData, isHydrated, setVehicleData, setCurrentStep, documents } =
    useOnboardingStore();
  const { isFetching: isFetchingDrafts, refetch: refetchDrafts } = useDraftDocuments();
  const { data: catalogData } = useVehicleCatalog();

  const catalogModels = catalogData?.models ?? DEFAULT_VEHICLE_CATALOG_MODELS;
  const colorOptions = catalogData?.colors ?? VEHICLE_COLOR_OPTIONS;
  const cdnBaseUrl = catalogData?.cdnBaseUrl ?? null;

  const [isModelPickerVisible, setIsModelPickerVisible] = useState(false);
  const [isManualModelEntry, setIsManualModelEntry] = useState(false);
  const lastAppliedTitleFileRef = React.useRef<string | null>(null);
  const lastAppliedItvFileRef = React.useRef<string | null>(null);

  const brandRef = React.useRef<any>(null);
  const modelRef = React.useRef<any>(null);
  const engineRef = React.useRef<any>(null);

  const {
    control,
    handleSubmit,
    reset,
    setValue,
    getValues,
    formState: { errors, isDirty },
  } = useForm<z.input<typeof vehicleSchema>, any, VehicleFormData>({
    resolver: zodResolver(vehicleSchema),
    mode: 'onTouched',
    defaultValues:
      vehicleData ||
      ({
        plate: '',
        brand: '',
        model: '',
        year: undefined,
        color: 'Negro',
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

  // Autocompleta patente, año, chasis (VIN), motor (y marca/modelo si estaban vacíos) al analizar Título o ITV con IA
  const vehicleTitleDoc = documents.vehicle_title;
  const itvDoc = documents.itv;

  React.useEffect(() => {
    const analysis = vehicleTitleDoc?.aiAnalysis;
    const filePath = vehicleTitleDoc?.filePath;
    if (
      !filePath ||
      !analysis ||
      analysis.status !== 'analyzed' ||
      lastAppliedTitleFileRef.current === filePath
    ) {
      return;
    }

    lastAppliedTitleFileRef.current = filePath;
    const extracted = analysis.extractedData;
    const raw = (extracted.raw ?? {}) as Record<string, unknown>;
    const currentValues = getValues();

    const rawPlate =
      extracted.plateNumber || (typeof raw.plate === 'string' ? raw.plate : null);
    if (rawPlate && rawPlate.trim().length > 0) {
      setValue('plate', formatArgentinePlate(rawPlate), {
        shouldValidate: true,
        shouldDirty: true,
      });
    }

    const rawYear = typeof raw.year === 'number' ? raw.year : Number(raw.year);
    if (
      Number.isInteger(rawYear) &&
      YEAR_OPTIONS.some((opt) => opt.value === rawYear)
    ) {
      setValue('year', rawYear, { shouldValidate: true, shouldDirty: true });
    }

    const rawChassis =
      extracted.chassisNumber ||
      (typeof raw.chassisNumber === 'string' ? raw.chassisNumber : null);
    if (rawChassis && rawChassis.trim().length > 0) {
      setValue('chassisNumber', rawChassis.trim().toUpperCase(), {
        shouldValidate: true,
        shouldDirty: true,
      });
    }

    const rawEngine =
      extracted.engineNumber ||
      (typeof raw.engineNumber === 'string' ? raw.engineNumber : null);
    if (rawEngine && rawEngine.trim().length > 0) {
      setValue('engineNumber', rawEngine.trim().toUpperCase(), {
        shouldValidate: true,
        shouldDirty: true,
      });
    }

    const rawBrand = typeof raw.brand === 'string' ? raw.brand.trim() : '';
    const rawModel = typeof raw.model === 'string' ? raw.model.trim() : '';
    if ((!currentValues.brand || !currentValues.model) && rawBrand && rawModel) {
      const catalogMatch = findCatalogModel(rawBrand, rawModel, catalogModels);
      if (catalogMatch) {
        setValue('brand', catalogMatch.brand, { shouldValidate: true, shouldDirty: true });
        setValue('model', catalogMatch.model, { shouldValidate: true, shouldDirty: true });
        setValue('vehicleType', catalogMatch.vehicleType, {
          shouldValidate: true,
          shouldDirty: true,
        });
        setValue('seatCount', catalogMatch.defaultSeats, {
          shouldValidate: true,
          shouldDirty: true,
        });
        setValue('catalogSlug', catalogMatch.slug, { shouldDirty: true });
      }
    }
  }, [vehicleTitleDoc?.filePath, vehicleTitleDoc?.aiAnalysis, catalogModels, getValues, setValue]);

  React.useEffect(() => {
    const analysis = itvDoc?.aiAnalysis;
    const filePath = itvDoc?.filePath;
    if (
      !filePath ||
      !analysis ||
      analysis.status !== 'analyzed' ||
      lastAppliedItvFileRef.current === filePath
    ) {
      return;
    }

    lastAppliedItvFileRef.current = filePath;
    const extracted = analysis.extractedData;
    const raw = (extracted.raw ?? {}) as Record<string, unknown>;
    const currentPlate = getValues('plate');
    const rawPlate =
      extracted.plateNumber || (typeof raw.plate === 'string' ? raw.plate : null);

    if (!currentPlate && rawPlate && rawPlate.trim().length > 0) {
      setValue('plate', formatArgentinePlate(rawPlate), {
        shouldValidate: true,
        shouldDirty: true,
      });
    }
  }, [itvDoc?.filePath, itvDoc?.aiAnalysis, getValues, setValue]);

  const aiAutoFilledVehicle =
    vehicleTitleDoc?.aiAnalysis?.status === 'analyzed' ||
    itvDoc?.aiAnalysis?.status === 'analyzed';

  const watchedBrand = useWatch({ control, name: 'brand' });
  const watchedModel = useWatch({ control, name: 'model' });
  const watchedColor = useWatch({ control, name: 'color' });
  const watchedVehicleType = useWatch({ control, name: 'vehicleType' });
  const watchedYear = useWatch({ control, name: 'year' });
  const watchedSeatCount = useWatch({ control, name: 'seatCount' });
  const watchedPlate = useWatch({ control, name: 'plate' });

  const matchedCatalogModel = useMemo(
    () => findCatalogModel(watchedBrand, watchedModel, catalogModels),
    [watchedBrand, watchedModel, catalogModels]
  );

  const handleSelectCatalogModel = (selected: VehicleCatalogModel): void => {
    setIsManualModelEntry(false);
    setValue('brand', selected.brand, { shouldValidate: true, shouldDirty: true });
    setValue('model', selected.model, { shouldValidate: true, shouldDirty: true });
    setValue('vehicleType', selected.vehicleType, { shouldValidate: true, shouldDirty: true });
    setValue('seatCount', selected.defaultSeats, { shouldValidate: true, shouldDirty: true });
    setValue('catalogSlug', selected.slug, { shouldDirty: true });
  };

  const handleEnableManualEntry = (): void => {
    setIsManualModelEntry(true);
    setValue('catalogSlug', null, { shouldDirty: true });
    setTimeout(() => {
      brandRef.current?.focus();
    }, 150);
  };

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

  const hasSelectedVehicle = Boolean(watchedBrand?.trim() && watchedModel?.trim());
  const previewSubtitle = [
    watchedYear ? String(watchedYear) : null,
    watchedColor || null,
    watchedVehicleType || null,
    watchedSeatCount ? `${watchedSeatCount} plazas` : null,
  ]
    .filter(Boolean)
    .join(' · ');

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
          <View className="mb-6">
            <View className="flex-row gap-2 h-1 w-full mb-2.5">
              <View className="flex-1 bg-gold rounded-full" />
              <View className="flex-1 bg-gold rounded-full" />
              <View className="flex-1 bg-charcoal rounded-full" />
            </View>
            <View className="flex-row items-center justify-between">
              <Text className="text-ash font-montserrat text-xs">Datos personales</Text>
              <Text className="text-gold font-montserrat-semibold text-xs">
                Vehículo · Unidad
              </Text>
            </View>
          </View>

          {/* Header Title */}
          <View className="mb-5">
            <Text className="text-3xl font-display text-platinum mb-2">
              Datos del vehículo
            </Text>
            <Text className="text-ash font-montserrat text-sm leading-5">
              Elegí tu modelo y color para autocompletar los datos de tu unidad.
            </Text>
          </View>

          {/* Vista previa en vivo del vehículo (Modelo × Color desde S3/CDN) */}
          <MineralSurface tone="surface" accent="gold" className="rounded-3xl p-4 mb-6">
            <View className="flex-row items-center justify-between mb-3">
              <View className="flex-1 mr-3">
                <Text
                  className="text-platinum font-montserrat-bold text-base"
                  numberOfLines={1}
                >
                  {hasSelectedVehicle
                    ? `${watchedBrand} ${watchedModel}`
                    : 'Seleccioná tu vehículo'}
                </Text>
                <Text className="text-ash font-montserrat text-xs mt-0.5" numberOfLines={1}>
                  {previewSubtitle || 'Se completará automáticamente al elegir modelo'}
                </Text>
              </View>
              <View className="px-3 py-1.5 rounded-xl bg-field border border-ash/30">
                <Text
                  className="text-platinum font-montserrat-bold text-xs tracking-[1.6px] uppercase"
                  style={{ fontVariant: ['tabular-nums'] }}
                >
                  {watchedPlate?.trim() || 'AB 123 CD'}
                </Text>
              </View>
            </View>

            <VehiclePreviewImage
              brand={watchedBrand}
              model={watchedModel}
              color={watchedColor}
              vehicleType={watchedVehicleType}
              catalogSlug={matchedCatalogModel?.slug ?? null}
              catalog={catalogModels}
              cdnBaseUrl={cdnBaseUrl}
              height={132}
            />
          </MineralSurface>

          {/* Sección 1: Modelo desde catálogo rápido */}
          <Text className="text-xs font-montserrat-semibold text-ash uppercase tracking-widest mb-3">
            MODELO Y COLOR
          </Text>

          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => {
              void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              setIsModelPickerVisible(true);
            }}
            accessibilityRole="button"
            accessibilityLabel="Elegir marca y modelo del catálogo"
            className={`w-full rounded-2xl border px-4 py-3.5 mb-3 flex-row items-center justify-between ${
              errors.brand || errors.model
                ? 'bg-danger-surface border-danger'
                : 'bg-field border-charcoal'
            }`}
          >
            <View className="flex-row items-center flex-1 mr-3">
              <View className="w-10 h-10 rounded-xl bg-surface border border-charcoal items-center justify-center mr-3">
                <Ionicons name="car-sport-outline" size={20} color={THEME_COLORS.gold} />
              </View>
              <View className="flex-1">
                <Text className="text-ash font-montserrat-semibold text-[10px] uppercase tracking-[1px]">
                  Marca y modelo
                </Text>
                <Text
                  className={`font-montserrat-bold text-sm mt-0.5 ${
                    hasSelectedVehicle ? 'text-platinum' : 'text-ash-muted'
                  }`}
                  numberOfLines={1}
                >
                  {hasSelectedVehicle
                    ? `${watchedBrand} ${watchedModel}`
                    : 'Tocá para buscar (ej: Corolla, SW4, Clase C)'}
                </Text>
              </View>
            </View>
            <View className="flex-row items-center">
              <Text className="text-gold font-montserrat-semibold text-xs mr-1">
                {hasSelectedVehicle ? 'Cambiar' : 'Elegir'}
              </Text>
              <Ionicons name="chevron-forward" size={16} color={THEME_COLORS.gold} />
            </View>
          </TouchableOpacity>

          {(errors.brand?.message || errors.model?.message) && !isManualModelEntry && (
            <Text className="text-danger font-montserrat text-xs mb-3 ml-1">
              Seleccioná la marca y el modelo de tu vehículo.
            </Text>
          )}

          {/* Campos manuales solo si el chofer eligió "Mi modelo no está en la lista" */}
          {isManualModelEntry && (
            <View className="flex-row gap-3 mb-1">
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
          )}

          {/* Selector visual de Color (8 swatches incluyendo Amarillo y Otro) */}
          <Controller
            control={control}
            name="color"
            render={({ field: { onChange, value } }) => (
              <View className="mb-5 mt-1">
                <Text className="text-ash font-montserrat-semibold text-xs mb-2.5 ml-1">
                  Color de la carrocería
                </Text>
                <View className="flex-row flex-wrap gap-2">
                  {colorOptions.map((option) => {
                    const isSelected =
                      Boolean(value) && findVehicleColorOption(value).slug === option.slug;
                    return (
                      <TouchableOpacity
                        key={option.slug}
                        activeOpacity={0.85}
                        onPress={() => {
                          void Haptics.selectionAsync();
                          onChange(option.value);
                        }}
                        accessibilityRole="button"
                        accessibilityState={{ selected: isSelected }}
                        accessibilityLabel={`Color ${option.label}`}
                        className={`flex-row items-center px-3 py-2 rounded-full border ${
                          isSelected
                            ? 'bg-warning-surface border-gold'
                            : 'bg-field border-charcoal'
                        }`}
                      >
                        <View
                          className="w-4 h-4 rounded-full mr-2 border"
                          style={{
                            backgroundColor: option.hex,
                            borderColor: option.borderHex ?? 'rgba(255,255,255,0.28)',
                          }}
                        />
                        <Text
                          className={`text-xs ${
                            isSelected
                              ? 'text-gold font-montserrat-bold'
                              : 'text-platinum font-montserrat-medium'
                          }`}
                        >
                          {option.shortLabel}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
                {errors.color?.message && (
                  <Text className="text-danger font-montserrat text-xs mt-1.5 ml-1">
                    {errors.color.message}
                  </Text>
                )}
              </View>
            )}
          />

          {/* Sección 2: Documentos del Vehículo (primero para autocompletar patente, año, chasis y motor con IA) */}
          <View className="mt-1 mb-3">
            <View className="flex-row items-center justify-between mb-1.5">
              <Text className="text-xs font-montserrat-semibold text-ash uppercase tracking-widest">
                DOCUMENTACIÓN DEL VEHÍCULO
              </Text>
              <View className="flex-row items-center px-2.5 py-0.5 rounded-full bg-gold/15 border border-gold/35">
                <Ionicons name="sparkles" size={11} color={THEME_COLORS.gold} />
                <Text className="text-gold font-montserrat-bold text-[10px] uppercase tracking-wider ml-1">
                  Autocompleta con IA
                </Text>
              </View>
            </View>
            <Text className="text-ash font-montserrat text-xs leading-5">
              Subí el Título o Cédula primero para completar automáticamente la patente, el año, el chasis (VIN) y el número de motor.
            </Text>
          </View>

          <DocumentItem
            type="vehicle_title"
            stepIndex={1}
            totalSteps={2}
            isNextSuggested={documents.vehicle_title.uploadStatus !== 'uploaded'}
          />

          <DocumentItem type="itv" stepIndex={2} totalSteps={2} />

          {/* Sección 3: Identificación y Capacidad */}
          <Text className="text-xs font-montserrat-semibold text-ash uppercase tracking-widest mt-4 mb-3">
            IDENTIFICACIÓN Y CAPACIDAD
          </Text>

          {aiAutoFilledVehicle && (
            <View className="flex-row items-center bg-success/10 border border-success/30 rounded-2xl px-3.5 py-2.5 mb-4">
              <Ionicons name="sparkles" size={15} color={THEME_COLORS.success} />
              <Text className="text-success font-montserrat-semibold text-xs ml-2 flex-1 leading-4">
                Datos completados automáticamente desde tu documento — verificá que sean correctos (podés editarlos).
              </Text>
            </View>
          )}

          <View className="flex-row gap-3">
            <View className="flex-1">
              <Controller
                control={control}
                name="plate"
                render={({ field: { onChange, onBlur, value } }) => (
                  <Input
                    label="Patente / dominio"
                    placeholder="AB 123 CD"
                    autoCapitalize="characters"
                    returnKeyType="next"
                    onBlur={onBlur}
                    onChangeText={(text) => onChange(formatArgentinePlate(text))}
                    value={value}
                    error={errors.plate?.message}
                  />
                )}
              />
            </View>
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

          {/* Sección 3: Datos Técnicos */}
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

      <VehicleModelPickerModal
        visible={isModelPickerVisible}
        models={catalogModels}
        selectedSlug={matchedCatalogModel?.slug ?? null}
        onSelectModel={handleSelectCatalogModel}
        onSelectManual={handleEnableManualEntry}
        onClose={() => setIsModelPickerVisible(false)}
      />
    </SafeAreaView>
  );
}
