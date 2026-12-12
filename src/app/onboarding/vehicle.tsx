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
import { Button } from '../../presentation/components/ui/Button';
import { CircleIconButton } from '../../presentation/components/ui/CircleIconButton';
import { Input } from '../../presentation/components/ui/Input';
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

  const selectedColorOption = useMemo(() => findVehicleColorOption(color), [color]);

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

      const requiresDates = type !== 'vehicle_title';
      const hasDates =
        !requiresDates || (Boolean(state.metadata?.issuedAt) && Boolean(state.metadata?.expiresAt));
      if (!hasDates) {
        missing.push(`${label} (fechas de vigencia)`);
        continue;
      }

      if (!state.metadata?.documentNumber || state.metadata.documentNumber.trim() === '') {
        missing.push(`${label} (número de documento)`);
        continue;
      }

      const parsed = documentMetadataSchema.safeParse(state.metadata ?? {});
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
    vehicleType || null,
    seatCount ? `${seatCount} plazas` : null,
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
            flexGrow: 1,
            paddingTop: 12,
            paddingBottom: 24,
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
          {/* Top Row consistente con Paso 1 y Paso 3 */}
          <View className="flex-row items-center justify-between mb-5">
            <CircleIconButton
              onPress={handleBack}
              accessibilityLabel="Volver al paso anterior"
            />
            <Text className="text-ash font-montserrat-semibold text-xs tracking-widest uppercase">
              PASO 2 DE 3
            </Text>
          </View>

          {/* Barra dorada de progreso consistente con todo el onboarding */}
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

          {/* Header Title consistente con Paso 1 y Paso 3 */}
          <View className="mb-5">
            <Text className="text-3xl font-display text-platinum mb-1.5">
              Tu vehículo
            </Text>
            <Text className="text-ash font-montserrat text-sm leading-5">
              Elegí tu modelo, color y subí la documentación de la unidad.
            </Text>
          </View>

          {/* Configurador del vehículo con MineralSurface (bisel metálico + gradiente mineral) */}
          <MineralSurface
            tone="surface"
            accent="gold"
            className="rounded-[28px] p-4 mb-5"
          >
            {/* Header del modelo + acción Cambiar */}
            <View className="flex-row items-center justify-between mb-3.5">
              <View className="flex-1 mr-3">
                <Text
                  className="text-platinum font-display text-[21px] leading-6 tracking-tight"
                  numberOfLines={1}
                >
                  {hasSelectedVehicle ? `${brand} ${model}` : 'Elegí tu vehículo'}
                </Text>
                <Text className="text-ash font-montserrat text-xs mt-1" numberOfLines={1}>
                  {previewSubtitle || 'Tocá Elegir para buscar tu modelo en el catálogo'}
                </Text>
              </View>
              <TouchableOpacity
                activeOpacity={0.85}
                onPress={() => {
                  void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  setIsModelPickerVisible(true);
                }}
                accessibilityRole="button"
                accessibilityLabel="Elegir o cambiar marca y modelo del vehículo"
                className="px-4 py-2 rounded-full bg-field border border-gold/35"
              >
                <Text className="text-gold font-montserrat-semibold text-xs">
                  {hasSelectedVehicle ? 'Cambiar' : 'Elegir'}
                </Text>
              </TouchableOpacity>
            </View>

            {/* Escenario de vista previa */}
            <View className="rounded-[20px] bg-obsidian/90 border border-charcoal overflow-hidden mb-4">
              <VehiclePreviewImage
                brand={brand}
                model={model}
                color={color}
                vehicleType={vehicleType}
                catalogSlug={matchedCatalogModel?.slug ?? null}
                catalog={catalogModels}
                cdnBaseUrl={cdnBaseUrl}
                height={158}
              />
            </View>

            {/* Selector automotriz de color: 1 fila simétrica de 8 swatches metálicos (cero huecos) */}
            <View className="mb-4">
              <View className="flex-row items-center justify-between mb-2.5">
                <Text className="text-[10px] font-montserrat-semibold text-ash uppercase tracking-[1.4px]">
                  COLOR DE CARROCERÍA
                </Text>
                <Text className="text-gold font-montserrat-semibold text-xs">
                  {selectedColorOption.label}
                </Text>
              </View>

              <View className="flex-row items-center justify-between px-0.5">
                {colorOptions.map((option) => {
                  const isSelected = selectedColorOption.slug === option.slug;
                  return (
                    <TouchableOpacity
                      key={option.slug}
                      activeOpacity={0.85}
                      onPress={() => {
                        void Haptics.selectionAsync();
                        patchVehicleData({ color: option.value });
                      }}
                      hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}
                      accessibilityRole="button"
                      accessibilityState={{ selected: isSelected }}
                      accessibilityLabel={`Color ${option.label}`}
                      className={`w-9 h-9 rounded-full items-center justify-center ${
                        isSelected ? 'border-2 border-gold' : 'border border-transparent'
                      }`}
                    >
                      <View
                        className="w-7 h-7 rounded-full border overflow-hidden"
                        style={{
                          backgroundColor: option.hex,
                          borderColor: option.borderHex ?? 'rgba(255,255,255,0.28)',
                        }}
                      >
                        <View
                          style={{
                            position: 'absolute',
                            top: 2,
                            left: 4,
                            width: 10,
                            height: 5,
                            borderRadius: 99,
                            backgroundColor: 'rgba(255,255,255,0.28)',
                          }}
                        />
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            {/* Tira simétrica de 3 datos clave (Patente · Año · Chasis) sincronizados desde el Título */}
            <View className="flex-row border-t border-charcoal/80 pt-3">
              <View className="flex-1 pr-2 border-r border-charcoal/70">
                <Text className="text-ash font-montserrat-semibold text-[10px] uppercase tracking-[1px]">
                  Patente
                </Text>
                <Text
                  className={`font-montserrat-bold text-xs mt-0.5 ${
                    plate.trim() ? 'text-platinum' : 'text-ash/60'
                  }`}
                  style={{ fontVariant: ['tabular-nums'] }}
                  numberOfLines={1}
                >
                  {plate.trim() || 'Desde título'}
                </Text>
              </View>

              <View className="flex-1 px-3 border-r border-charcoal/70">
                <Text className="text-ash font-montserrat-semibold text-[10px] uppercase tracking-[1px]">
                  Año
                </Text>
                <Text
                  className={`font-montserrat-bold text-xs mt-0.5 ${
                    year && year >= 2011 ? 'text-platinum' : 'text-ash/60'
                  }`}
                  style={{ fontVariant: ['tabular-nums'] }}
                  numberOfLines={1}
                >
                  {year && year >= 2011 ? String(year) : 'Desde título'}
                </Text>
              </View>

              <View className="flex-1 pl-3">
                <Text className="text-ash font-montserrat-semibold text-[10px] uppercase tracking-[1px]">
                  Chasis / Motor
                </Text>
                <Text
                  className={`font-montserrat-bold text-xs mt-0.5 ${
                    vehicleData?.chassisNumber && vehicleData?.engineNumber
                      ? 'text-success'
                      : 'text-ash/60'
                  }`}
                  numberOfLines={1}
                >
                  {vehicleData?.chassisNumber && vehicleData?.engineNumber
                    ? 'Completos'
                    : 'Desde título'}
                </Text>
              </View>
            </View>
          </MineralSurface>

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

          {/* Documentación del Vehículo con MineralSurface */}
          <View className="flex-row items-center justify-between mb-3">
            <Text className="text-[11px] font-montserrat-semibold text-ash uppercase tracking-[1.3px] flex-1 pr-2">
              DOCUMENTACIÓN DEL VEHÍCULO
            </Text>
            <View className="flex-row items-center px-2.5 py-1 rounded-full bg-[#151A2E] border border-[#4285F4]/45">
              <GeminiSparkIcon size={13} tone="gemini" />
              <Text className="text-[#8AB4F8] font-montserrat-bold text-[11px] ml-1.5">
                Lectura con IA
              </Text>
            </View>
          </View>

          <MineralSurface
            tone="surface"
            accent="rhodium"
            className="rounded-[24px] mb-2"
          >
            <DocumentItem
              type="vehicle_title"
              stepIndex={1}
              totalSteps={2}
              isNextSuggested={documents.vehicle_title.uploadStatus !== 'uploaded'}
            />
            <DocumentItem type="itv" stepIndex={2} totalSteps={2} isLast />
          </MineralSurface>
        </ScrollView>

        {/* Sticky Footer consistente con Paso 1 y Paso 3 */}
        <View
          className="px-5 pt-3 border-t border-charcoal/70 bg-obsidian"
          style={{ paddingBottom: Math.max(insets.bottom, 16) }}
        >
          <Button
            label="Continuar"
            variant="primary"
            onPress={handleContinue}
            accessibilityLabel="Continuar al paso de documentación"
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
