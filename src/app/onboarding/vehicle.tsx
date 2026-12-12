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
import { router } from 'expo-router';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import {
  vehicleSchema,
  documentMetadataSchema,
} from '../../presentation/onboarding/schemas/onboarding.schema';
import {
  DocumentType,
  useOnboardingStore,
} from '../../presentation/onboarding/store/useOnboardingStore';
import { useDraftDocuments } from '../../presentation/onboarding/hooks/useOnboardingMutations';
import { DocumentItem } from '../../presentation/onboarding/components/DocumentItem';
import { GeminiSparkIcon } from '../../presentation/components/ui/GeminiSparkIcon';
import { AmbientGlow } from '../../presentation/components/ui/AmbientGlow';
import { CircleIconButton } from '../../presentation/components/ui/CircleIconButton';
import { Input } from '../../presentation/components/ui/Input';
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
} from '../../core/vehicle/data/vehicleCatalog';
import { VehicleCatalogModel } from '../../core/vehicle/interface/vehicleCatalog.interface';
import { THEME_COLORS } from '../../core/constants/theme';

const SEAT_OPTIONS: SelectOption[] = [
  { label: '4 pasajeros (Estándar)', value: 4 },
  { label: '5 pasajeros', value: 5 },
  { label: '6 pasajeros (SUV / Van)', value: 6 },
  { label: '7 pasajeros (Van Ejecutiva)', value: 7 },
];

const VEHICLE_TYPE_OPTIONS: SelectOption[] = [
  { label: 'Sedán Ejecutivo', value: 'Sedán' },
  { label: 'SUV Premium', value: 'SUV' },
  { label: 'Van / Minivan VIP', value: 'Van' },
];

const ELEVATED_SURFACE_SHADOW = {
  shadowColor: '#000000',
  shadowOffset: { width: 0, height: 10 },
  shadowOpacity: 0.45,
  shadowRadius: 18,
  elevation: 9,
} as const;

const TACTILE_PILL_SHADOW = {
  shadowColor: '#000000',
  shadowOffset: { width: 0, height: 4 },
  shadowOpacity: 0.35,
  shadowRadius: 8,
  elevation: 4,
} as const;

export default function VehicleScreen() {
  const insets = useSafeAreaInsets();
  const { vehicleData, documents, patchVehicleData, setCurrentStep } = useOnboardingStore();
  const { isFetching: isFetchingDrafts, refetch: refetchDrafts } = useDraftDocuments();
  const { data: remoteCatalog } = useVehicleCatalog();

  const catalogModels = remoteCatalog?.models ?? DEFAULT_VEHICLE_CATALOG_MODELS;
  const colorOptions = remoteCatalog?.colors ?? VEHICLE_COLOR_OPTIONS;
  const cdnBaseUrl = remoteCatalog?.cdnBaseUrl ?? null;

  const [isModelPickerVisible, setIsModelPickerVisible] = useState(false);
  const [isManualModelEntry, setIsManualModelEntry] = useState(false);

  const brand = vehicleData?.brand ?? '';
  const model = vehicleData?.model ?? '';
  const color = vehicleData?.color || 'Negro';
  const vehicleType = vehicleData?.vehicleType ?? '';
  const seatCount = vehicleData?.seatCount;
  const year = vehicleData?.year;
  const plate = vehicleData?.plate ?? '';

  const matchedCatalogModel = useMemo(
    () => findCatalogModel(brand, model, catalogModels),
    [brand, model, catalogModels]
  );

  const handleSelectCatalogModel = (selected: VehicleCatalogModel): void => {
    setIsManualModelEntry(false);
    patchVehicleData({
      brand: selected.brand,
      model: selected.model,
      vehicleType: selected.vehicleType,
      seatCount: selected.defaultSeats,
      catalogSlug: selected.slug,
      color,
    });
  };

  const handleEnableManualEntry = (): void => {
    setIsManualModelEntry(true);
    patchVehicleData({ catalogSlug: null, color });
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
      { type: 'vehicle_title', label: 'Título de propiedad' },
      { type: 'itv', label: 'ITV / RTO' },
    ];

    for (const { type, label } of vehicleDocTypes) {
      const state = documents[type];
      if (!state || state.uploadStatus !== 'uploaded' || !state.filePath) {
        missing.push(label);
        continue;
      }

      const hasDates = Boolean(state.metadata?.issuedAt) && Boolean(state.metadata?.expiresAt);
      if (!hasDates) {
        missing.push(`${label} (fechas de vigencia)`);
        continue;
      }

      if (!state.metadata?.documentNumber || state.metadata.documentNumber.trim() === '') {
        missing.push(`${label} (número de documento)`);
        continue;
      }

      const parsed = documentMetadataSchema.safeParse(state.metadata);
      if (!parsed.success) {
        missing.push(`${label} (revisá las fechas)`);
      }
    }

    return missing;
  };

  const handleContinue = () => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

    if (!brand.trim() || !model.trim()) {
      showBannerNotification({
        type: 'warning',
        title: 'Elegí tu vehículo',
        message: 'Seleccioná la marca y modelo de tu auto para continuar.',
      });
      return;
    }

    const missingDocs = getMissingVehicleDocuments();
    if (missingDocs.length > 0) {
      showBannerNotification({
        type: 'warning',
        title: 'Falta documentación del vehículo',
        message: `Completá: ${missingDocs.join(', ')}.`,
        durationMs: 5000,
      });
      return;
    }

    const latestVehicle = useOnboardingStore.getState().vehicleData;
    const parsedVehicle = vehicleSchema.safeParse({
      ...latestVehicle,
      color,
    });

    if (!parsedVehicle.success) {
      showBannerNotification({
        type: 'warning',
        title: 'Completá los datos del Título',
        message:
          'Abrí "Título de propiedad" para verificar patente, año, número de chasis y motor.',
        durationMs: 5500,
      });
      return;
    }

    patchVehicleData(parsedVehicle.data);
    setCurrentStep(3);
    router.push('/onboarding/documents' as any);
  };

  const hasSelectedVehicle = Boolean(brand.trim() && model.trim());
  const previewSubtitle = [
    color || null,
    vehicleType || null,
    seatCount ? `${seatCount} plazas` : null,
    year && year >= 2011 ? String(year) : null,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <SafeAreaView edges={['top']} className="flex-1 bg-[#08080A] relative overflow-hidden">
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
          {/* Top Row compacto: Back + Mi vehículo + Patente */}
          <View className="flex-row items-center justify-between mb-5 mt-1">
            <View className="flex-row items-center flex-1 mr-3">
              <CircleIconButton
                onPress={handleBack}
                accessibilityLabel="Volver al paso anterior"
              />
              <Text className="text-platinum font-display text-[22px] ml-3.5 tracking-tight">
                Mi vehículo
              </Text>
            </View>
            <View
              style={TACTILE_PILL_SHADOW}
              className="px-3.5 py-1.5 rounded-xl bg-[#191714] border border-gold/45"
            >
              <Text
                className={`font-montserrat-bold text-xs tracking-[1.6px] uppercase ${
                  plate.trim() ? 'text-gold' : 'text-gold/60'
                }`}
                style={{ fontVariant: ['tabular-nums'] }}
              >
                {plate.trim() || 'AB 123 CD'}
              </Text>
            </View>
          </View>

          {/* Hero elevado del vehículo con pozo interior para la foto */}
          <View
            style={ELEVATED_SURFACE_SHADOW}
            className="rounded-[26px] bg-[#16151C] border border-gold/30 p-4 mb-6"
          >
            <View className="flex-row items-center justify-between mb-3.5">
              <View className="flex-1 mr-3">
                <Text
                  className="text-platinum font-display text-[20px] leading-6"
                  numberOfLines={1}
                >
                  {hasSelectedVehicle ? `${brand} ${model}` : 'Elegí tu vehículo'}
                </Text>
                <Text className="text-ash font-montserrat text-xs mt-1" numberOfLines={1}>
                  {previewSubtitle || 'Tocá Elegir para buscar tu modelo'}
                </Text>
              </View>
              <TouchableOpacity
                activeOpacity={0.85}
                onPress={() => {
                  void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  setIsModelPickerVisible(true);
                }}
                style={TACTILE_PILL_SHADOW}
                accessibilityRole="button"
                accessibilityLabel="Elegir o cambiar marca y modelo del vehículo"
                className="px-4 py-2 rounded-full bg-[#252430] border border-white/15"
              >
                <Text className="text-platinum font-montserrat-semibold text-xs">
                  {hasSelectedVehicle ? 'Cambiar' : 'Elegir'}
                </Text>
              </TouchableOpacity>
            </View>

            <View className="rounded-[18px] bg-[#0B0A10] border border-white/10 overflow-hidden">
              <VehiclePreviewImage
                brand={brand}
                model={model}
                color={color}
                vehicleType={vehicleType}
                catalogSlug={matchedCatalogModel?.slug ?? null}
                catalog={catalogModels}
                cdnBaseUrl={cdnBaseUrl}
                height={156}
              />
            </View>
          </View>

          {/* Campos manuales solo si eligió "Mi modelo no está en la lista" */}
          {isManualModelEntry && (
            <View className="mb-4">
              <View className="flex-row gap-3">
                <View className="flex-1">
                  <Input
                    label="Marca"
                    placeholder="Mercedes-Benz"
                    autoCapitalize="words"
                    value={brand}
                    onChangeText={(val) => patchVehicleData({ brand: val })}
                  />
                </View>
                <View className="flex-1">
                  <Input
                    label="Modelo"
                    placeholder="Clase C"
                    autoCapitalize="words"
                    value={model}
                    onChangeText={(val) => patchVehicleData({ model: val })}
                  />
                </View>
              </View>
              <View className="flex-row gap-3">
                <View className="flex-1">
                  <Select
                    label="Asientos"
                    placeholder="Elegir"
                    title="Capacidad de pasajeros"
                    options={SEAT_OPTIONS}
                    value={seatCount}
                    onSelect={(val) => patchVehicleData({ seatCount: Number(val) })}
                  />
                </View>
                <View className="flex-1">
                  <Select
                    label="Categoría"
                    placeholder="Elegir"
                    title="Categoría del vehículo"
                    options={VEHICLE_TYPE_OPTIONS}
                    value={vehicleType}
                    onSelect={(val) => patchVehicleData({ vehicleType: String(val) })}
                  />
                </View>
              </View>
            </View>
          )}

          {/* Color de carrocería con pills táctiles */}
          <View className="mb-6">
            <Text className="text-[11px] font-montserrat-semibold text-ash uppercase tracking-[1.3px] mb-3">
              COLOR DE CARROCERÍA
            </Text>
            <View className="flex-row flex-wrap gap-2.5">
              {colorOptions.map((option) => {
                const isSelected =
                  Boolean(color) && findVehicleColorOption(color).slug === option.slug;
                return (
                  <TouchableOpacity
                    key={option.slug}
                    activeOpacity={0.85}
                    onPress={() => {
                      void Haptics.selectionAsync();
                      patchVehicleData({ color: option.value });
                    }}
                    style={TACTILE_PILL_SHADOW}
                    accessibilityRole="button"
                    accessibilityState={{ selected: isSelected }}
                    accessibilityLabel={`Color ${option.label}`}
                    className={`flex-row items-center px-3.5 py-2.5 rounded-full border ${
                      isSelected
                        ? 'bg-[#1D1B25] border-gold/80'
                        : 'bg-[#17161F] border-white/10'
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
          </View>

          {/* Documentación del Vehículo (Título autocompleta patente, año, chasis y motor) */}
          <View className="flex-row items-center justify-between mb-3">
            <Text className="text-[11px] font-montserrat-semibold text-ash uppercase tracking-[1.3px] flex-1 pr-2">
              DOCUMENTACIÓN DEL VEHÍCULO
            </Text>
            <View
              style={TACTILE_PILL_SHADOW}
              className="flex-row items-center px-3 py-1 rounded-full bg-[#1F1C14] border border-gold/45"
            >
              <GeminiSparkIcon size={13} tone="gold" />
              <Text className="text-gold font-montserrat-bold text-[11px] ml-1.5">
                Autocompleta con IA
              </Text>
            </View>
          </View>

          <View
            style={ELEVATED_SURFACE_SHADOW}
            className="rounded-[24px] bg-[#16151C] border border-white/10 overflow-hidden mb-4"
          >
            <DocumentItem
              type="vehicle_title"
              stepIndex={1}
              totalSteps={2}
              isNextSuggested={documents.vehicle_title.uploadStatus !== 'uploaded'}
            />
            <DocumentItem type="itv" stepIndex={2} totalSteps={2} isLast />
          </View>
        </ScrollView>

        {/* Sticky Footer */}
        <View
          className="px-5 pt-3 border-t border-white/10 bg-[#08080A]"
          style={{ paddingBottom: Math.max(insets.bottom, 16) }}
        >
          <TouchableOpacity
            onPress={handleContinue}
            activeOpacity={0.9}
            style={{
              shadowColor: THEME_COLORS.gold,
              shadowOffset: { width: 0, height: 6 },
              shadowOpacity: 0.28,
              shadowRadius: 14,
              elevation: 8,
            }}
            className="w-full h-14 rounded-full bg-[#DFBE73] items-center justify-center"
            accessibilityRole="button"
            accessibilityLabel="Continuar al paso de documentación"
          >
            <Text className="text-[#08080A] font-montserrat-bold text-[15px]">
              Continuar
            </Text>
          </TouchableOpacity>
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
