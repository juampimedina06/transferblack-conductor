import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import * as Haptics from 'expo-haptics';

import { THEME_COLORS } from '@/core/constants/theme';
import {
  DEFAULT_VEHICLE_CATALOG_MODELS,
  VEHICLE_COLOR_OPTIONS,
  findVehicleColorOption,
} from '@/core/vehicle/data/vehicleCatalog';
import type { VehicleCatalogModel } from '@/core/vehicle/interface/vehicleCatalog.interface';
import {
  VEHICLE_CHANGE_DOC_LABELS,
  VEHICLE_CHANGE_DOC_TYPES,
  createVehicleChangeRequestFormSchema,
  type DriverVehicleDocumentItemDto,
  type VehicleChangeDocumentType,
} from '@/core/vehicle/interface/vehicleChange.interface';
import { CircleIconButton } from '@/presentation/components/ui/CircleIconButton';
import { Input } from '@/presentation/components/ui/Input';
import { MetallicDivider } from '@/presentation/components/ui/MetallicDivider';
import { MineralSurface } from '@/presentation/components/ui/MineralSurface';
import { Select, type SelectOption } from '@/presentation/components/ui/Select';
import { StatusPill } from '@/presentation/components/ui/StatusPill';
import { VehicleModelPickerModal } from '@/presentation/components/vehicle/VehicleModelPickerModal';
import { VehiclePreviewImage } from '@/presentation/components/vehicle/VehiclePreviewImage';
import { showBannerNotification } from '@/presentation/notifications/store/useBannerNotificationStore';
import {
  DocumentUploadModal,
  type RenewalDocumentConfirmPayload,
} from '@/presentation/onboarding/components/DocumentUploadModal';
import {
  useCreateVehicleChangeRequest,
  useDriverVehicles,
  useRetryVehicleDocument,
} from '@/presentation/vehicle/hooks/useDriverVehicles';
import { useVehicleCatalog } from '@/presentation/vehicle/hooks/useVehicleCatalog';
import { useVehicleChangeDraftStore } from '@/presentation/vehicle/store/useVehicleChangeDraftStore';

const CURRENT_YEAR = new Date().getFullYear();
const YEAR_OPTIONS: SelectOption[] = Array.from(
  { length: CURRENT_YEAR - 2010 + 1 },
  (_, index) => {
    const y = CURRENT_YEAR - index;
    return { label: String(y), value: y };
  }
);

const SEAT_OPTIONS: SelectOption[] = [
  { label: '4 pasajeros', value: 4 },
  { label: '5 pasajeros', value: 5 },
  { label: '6 pasajeros', value: 6 },
  { label: '7 pasajeros', value: 7 },
];

const VEHICLE_TYPE_OPTIONS: SelectOption[] = [
  { label: 'Sedán Ejecutivo', value: 'Sedán' },
  { label: 'SUV Premium', value: 'SUV' },
  { label: 'Van / Minivan VIP', value: 'Van' },
];

function extractString(obj: Record<string, unknown> | undefined, key: string): string | null {
  const val = obj?.[key];
  return typeof val === 'string' && val.trim().length > 0 ? val.trim() : null;
}

function extractNumber(obj: Record<string, unknown> | undefined, key: string): number | null {
  const val = obj?.[key];
  if (typeof val === 'number' && Number.isFinite(val)) return Math.trunc(val);
  if (typeof val === 'string' && /^\d{4}$/.test(val.trim())) return Number(val.trim());
  return null;
}

function toYyyyMmDd(value?: string | null): string | null {
  if (!value) return null;
  return value.includes('T') ? value.split('T')[0] : value;
}

export default function ChangeVehicleScreen(): React.JSX.Element {
  const { mode } = useLocalSearchParams<{ mode?: string }>();
  const isRetryModeParam = mode === 'retry';

  const { data: driverVehicles } = useDriverVehicles(true);
  const { data: remoteCatalog } = useVehicleCatalog();
  const createChangeMutation = useCreateVehicleChangeRequest();
  const retryDocMutation = useRetryVehicleDocument();

  const step = useVehicleChangeDraftStore((s) => s.step);
  const draftVehicle = useVehicleChangeDraftStore((s) => s.vehicle);
  const draftDocs = useVehicleChangeDraftStore((s) => s.documents);
  const setStep = useVehicleChangeDraftStore((s) => s.setStep);
  const patchVehicle = useVehicleChangeDraftStore((s) => s.patchVehicle);
  const setDocument = useVehicleChangeDraftStore((s) => s.setDocument);
  const resetDraft = useVehicleChangeDraftStore((s) => s.resetDraft);

  const [isModelPickerVisible, setIsModelPickerVisible] = useState(false);
  const [isManualModelEntry, setIsManualModelEntry] = useState(false);
  const [activeDocModalType, setActiveDocModalType] =
    useState<VehicleChangeDocumentType | null>(null);
  const [retryDocTarget, setRetryDocTarget] =
    useState<DriverVehicleDocumentItemDto | null>(null);
  const [flaggedDocErrors, setFlaggedDocErrors] = useState<
    Partial<Record<VehicleChangeDocumentType, string>>
  >({});
  const [formError, setFormError] = useState<string | null>(null);

  const catalogModels = remoteCatalog?.models ?? DEFAULT_VEHICLE_CATALOG_MODELS;
  const colorOptions = remoteCatalog?.colors ?? VEHICLE_COLOR_OPTIONS;
  const cdnBaseUrl = remoteCatalog?.cdnBaseUrl ?? null;

  const rejectedVehicle = driverVehicles?.rejectedVehicle ?? null;
  const isRetryView = Boolean(isRetryModeParam && rejectedVehicle);

  const selectedColorMeta = useMemo(
    () => findVehicleColorOption(draftVehicle.color),
    [draftVehicle.color]
  );

  const canContinueStep1 = Boolean(
    draftVehicle.brand.trim() &&
      draftVehicle.model.trim() &&
      draftVehicle.color.trim() &&
      draftVehicle.vehicleType.trim()
  );

  const uploadedDocsCount = VEHICLE_CHANGE_DOC_TYPES.filter((t) =>
    Boolean(draftDocs[t]?.filePath)
  ).length;

  const handleSelectCatalogModel = (selected: VehicleCatalogModel): void => {
    setIsManualModelEntry(false);
    patchVehicle({
      brand: selected.brand,
      model: selected.model,
      vehicleType: selected.vehicleType,
      seatCount: selected.defaultSeats,
      catalogSlug: selected.slug,
    });
  };

  const handleConfirmDraftDocument = async (
    payload: RenewalDocumentConfirmPayload
  ): Promise<void> => {
    if (!activeDocModalType) return;

    const extracted = payload.aiAnalysis?.extractedData;
    const rawAi = extracted?.raw ?? undefined;
    if (activeDocModalType === 'vehicle_title' && extracted) {
      const aiPlate = extracted.plateNumber || extractString(rawAi, 'plate');
      const aiYear = extractNumber(rawAi, 'year');
      const aiChassis = extracted.chassisNumber || extractString(rawAi, 'chassisNumber');
      const aiEngine = extracted.engineNumber || extractString(rawAi, 'engineNumber');

      patchVehicle({
        ...(aiPlate && !draftVehicle.plate ? { plate: aiPlate.toUpperCase() } : {}),
        ...(aiYear && !draftVehicle.year ? { year: aiYear } : {}),
        ...(aiChassis && !draftVehicle.chassisNumber
          ? { chassisNumber: aiChassis.toUpperCase() }
          : {}),
        ...(aiEngine && !draftVehicle.engineNumber
          ? { engineNumber: aiEngine.toUpperCase() }
          : {}),
      });
    }

    setDocument(activeDocModalType, {
      filePath: payload.filePath,
      fileUrl: payload.fileUrl ?? null,
      localUri: payload.localUri ?? null,
      mimeType: payload.mimeType ?? null,
      documentNumber:
        payload.documentNumber?.trim() ||
        draftVehicle.plate.trim().toUpperCase() ||
        'S/N',
      issuedAt: payload.issuedAt ?? null,
      expiresAt: payload.expiresAt ?? null,
    });
    setFlaggedDocErrors((prev) => {
      if (!prev[activeDocModalType]) return prev;
      const next = { ...prev };
      delete next[activeDocModalType];
      return next;
    });
    setFormError(null);
  };

  const handleConfirmRetryDocument = async (
    payload: RenewalDocumentConfirmPayload
  ): Promise<void> => {
    if (!rejectedVehicle || !retryDocTarget) return;

    await retryDocMutation.mutateAsync({
      vehicleId: rejectedVehicle.id,
      input: {
        documentId: retryDocTarget.id,
        documentType: retryDocTarget.documentType as VehicleChangeDocumentType,
        filePath: payload.filePath,
        ...(payload.documentNumber ? { documentNumber: payload.documentNumber } : {}),
        ...(payload.issuedAt ? { issuedAt: payload.issuedAt } : {}),
        ...(payload.expiresAt ? { expiresAt: payload.expiresAt } : {}),
      },
    });

    showBannerNotification({
      type: 'success',
      title: 'Documento reenviado',
      message: 'Operaciones revisará tu actualización a la brevedad.',
    });
    setRetryDocTarget(null);
  };

  const handleSubmitChangeRequest = async (): Promise<void> => {
    if (createChangeMutation.isPending) return;
    setFormError(null);

    const missingDocs = VEHICLE_CHANGE_DOC_TYPES.filter(
      (docType) => !draftDocs[docType]?.filePath
    ).map((docType) => VEHICLE_CHANGE_DOC_LABELS[docType].title);

    if (missingDocs.length > 0) {
      setFormError(`Falta subir: ${missingDocs.join(', ')}.`);
      return;
    }

    const requestPayload = {
      vehicle: {
        plate: draftVehicle.plate.trim().toUpperCase().replace(/\s+/g, ''),
        brand: draftVehicle.brand.trim(),
        model: draftVehicle.model.trim(),
        year: draftVehicle.year ?? 0,
        color: draftVehicle.color.trim(),
        seatCount: draftVehicle.seatCount || 4,
        vehicleType: draftVehicle.vehicleType.trim() || 'Sedán',
        chassisNumber: draftVehicle.chassisNumber.trim().toUpperCase(),
        engineNumber: draftVehicle.engineNumber.trim().toUpperCase(),
        catalogSlug: draftVehicle.catalogSlug ?? null,
      },
      documents: VEHICLE_CHANGE_DOC_TYPES.map((docType) => {
        const doc = draftDocs[docType]!;
        return {
          documentType: docType,
          filePath: doc.filePath,
          documentNumber:
            doc.documentNumber.trim() ||
            draftVehicle.plate.trim().toUpperCase() ||
            'S/N',
          issuedAt: doc.issuedAt ?? null,
          expiresAt: doc.expiresAt ?? null,
        };
      }),
    };

    const parsed = createVehicleChangeRequestFormSchema.safeParse(requestPayload);
    if (!parsed.success) {
      setFormError(
        parsed.error.issues[0]?.message || 'Revisá los campos del vehículo.'
      );
      return;
    }

    try {
      await createChangeMutation.mutateAsync(parsed.data);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      resetDraft();
      showBannerNotification({
        type: 'success',
        title: 'Solicitud enviada',
        message:
          'Seguís trabajando con tu auto actual hasta que Operaciones apruebe el cambio.',
      });
      router.back();
    } catch (err: unknown) {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      const errMsg =
        err instanceof Error
          ? err.message
          : 'No se pudo enviar la solicitud. Intentá nuevamente.';
      setFormError(errMsg);

      // Si el backend rechaza por un documento puntual (archivo vencido/usado o inválido), pedirlo de nuevo
      const lower = errMsg.toLowerCase();
      const matchedDocType = VEHICLE_CHANGE_DOC_TYPES.find((docType) => {
        const storedPath = draftDocs[docType]?.filePath?.toLowerCase();
        return (
          lower.includes(docType) ||
          (storedPath ? lower.includes(storedPath) : false) ||
          (docType === 'itv' && (lower.includes('itv') || lower.includes('rto'))) ||
          (docType === 'insurance_policy' && (lower.includes('seguro') || lower.includes('póliza') || lower.includes('poliza'))) ||
          (docType === 'vehicle_title' && (lower.includes('título') || lower.includes('titulo') || lower.includes('cédula') || lower.includes('cedula')))
        );
      });

      if (matchedDocType) {
        setDocument(matchedDocType, null);
        setFlaggedDocErrors((prev) => ({
          ...prev,
          [matchedDocType]: 'Este documento no es válido o expiró. Volvé a subirlo.',
        }));
      } else if (lower.includes('archivo') || lower.includes('file')) {
        const nextFlags: Partial<Record<VehicleChangeDocumentType, string>> = {};
        for (const docType of VEHICLE_CHANGE_DOC_TYPES) {
          nextFlags[docType] = 'Verificá y volvé a subir este documento si fue observado.';
        }
        setFlaggedDocErrors(nextFlags);
      }
    }
  };

  // ============================================================================
  // VISTA MODO REINTENTO (CORREGIR DOCUMENTO OBSERVADO)
  // ============================================================================
  if (isRetryView && rejectedVehicle) {
    return (
      <View className="flex-1 bg-obsidian">
        <StatusBar style="light" />
        <SafeAreaView className="flex-1" edges={['top', 'bottom']}>
          <View className="flex-row items-center px-5 pt-2 pb-4">
            <CircleIconButton
              icon="arrow-back"
              accessibilityLabel="Volver al perfil"
              onPress={() => {
                void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                router.back();
              }}
            />
            <View className="ml-3.5 flex-1">
              <Text className="text-platinum font-display text-xl">
                Corregir solicitud
              </Text>
              <Text className="text-ash font-montserrat text-xs mt-0.5">
                {rejectedVehicle.brand} {rejectedVehicle.model} · {rejectedVehicle.plate}
              </Text>
            </View>
          </View>

          <ScrollView
            className="flex-1"
            contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 40 }}
            showsVerticalScrollIndicator={false}
          >
            {rejectedVehicle.rejectionReason ? (
              <View className="rounded-2xl bg-danger/15 border border-danger/40 p-4 mb-5">
                <Text className="text-danger font-montserrat-bold text-xs uppercase tracking-wider mb-1">
                  Motivo de observación
                </Text>
                <Text className="text-platinum font-montserrat text-xs leading-5">
                  {rejectedVehicle.rejectionReason}
                </Text>
              </View>
            ) : null}

            <Text className="text-ash font-montserrat-semibold text-[11px] uppercase tracking-[1.4px] mb-3 px-1">
              DOCUMENTACIÓN DEL NUEVO AUTO
            </Text>

            <MineralSurface tone="surface" accent="rhodium" className="rounded-3xl mb-6">
              {VEHICLE_CHANGE_DOC_TYPES.map((docType, index) => {
                const docItem = rejectedVehicle.documents.find(
                  (d) => d.documentType === docType
                );
                const meta = VEHICLE_CHANGE_DOC_LABELS[docType];
                const isRejected = docItem?.status === 'rejected';
                const isApproved = docItem?.status === 'approved';
                const isLast = index === VEHICLE_CHANGE_DOC_TYPES.length - 1;

                return (
                  <View key={docType}>
                    <TouchableOpacity
                      onPress={() => {
                        if (!docItem) return;
                        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                        setRetryDocTarget(docItem);
                      }}
                      disabled={!docItem || isApproved}
                      activeOpacity={0.75}
                      className="flex-row items-center justify-between px-4 py-4"
                    >
                      <View className="flex-1 mr-3">
                        <Text className="text-platinum font-montserrat-bold text-sm">
                          {meta.title}
                        </Text>
                        <Text
                          className={`font-montserrat text-xs mt-0.5 leading-4 ${
                            isRejected ? 'text-danger' : 'text-ash'
                          }`}
                        >
                          {docItem?.rejectionReason ||
                            (isApproved
                              ? 'Aprobado'
                              : isRejected
                                ? 'Tocá para volver a subir este documento'
                                : 'En revisión')}
                        </Text>
                      </View>
                      <StatusPill
                        label={
                          isApproved ? 'APROBADO' : isRejected ? 'CORREGIR' : 'PENDIENTE'
                        }
                        variant={
                          isApproved ? 'emerald' : isRejected ? 'garnet' : 'amber'
                        }
                        className="px-2.5 py-0.5"
                      />
                    </TouchableOpacity>
                    {!isLast && <MetallicDivider tone="mineral" className="my-0" />}
                  </View>
                );
              })}
            </MineralSurface>
          </ScrollView>

          {retryDocTarget ? (
            <DocumentUploadModal
              visible={Boolean(retryDocTarget)}
              type={retryDocTarget.documentType as VehicleChangeDocumentType}
              stepIndex={0}
              totalSteps={1}
              mode="renewal"
              expectedPlate={rejectedVehicle.plate}
              initialRenewalMetadata={{
                documentNumber: retryDocTarget.documentNumber,
                issuedAt: toYyyyMmDd(retryDocTarget.issuedAt),
                expiresAt: toYyyyMmDd(retryDocTarget.expiresAt),
                rejectionReason: retryDocTarget.rejectionReason,
              }}
              onRenewalConfirm={handleConfirmRetryDocument}
              onClose={() => setRetryDocTarget(null)}
            />
          ) : null}
        </SafeAreaView>
      </View>
    );
  }

  // ============================================================================
  // VISTA NUEVA SOLICITUD EN 2 PASOS
  // ============================================================================
  return (
    <View className="flex-1 bg-obsidian">
      <StatusBar style="light" />
      <SafeAreaView className="flex-1" edges={['top', 'bottom']}>
        <View className="flex-row items-center px-5 pt-2 pb-4">
          <CircleIconButton
            icon="arrow-back"
            accessibilityLabel="Volver"
            onPress={() => {
              void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              if (step === 2) {
                setStep(1);
              } else {
                router.back();
              }
            }}
          />
          <View className="ml-3.5 flex-1">
            <Text className="text-gold font-montserrat-bold text-[10px] uppercase tracking-[1.4px]">
              PASO {step} DE 2
            </Text>
            <Text className="text-platinum font-display text-xl mt-0.5">
              {step === 1 ? 'Elegí tu nuevo vehículo' : 'Papeles del nuevo auto'}
            </Text>
          </View>
        </View>

        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          className="flex-1"
        >
          <ScrollView
            className="flex-1"
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 40 }}
            showsVerticalScrollIndicator={false}
          >
            {/* Aviso tranquilizador */}
            <View className="rounded-2xl bg-field border border-charcoal px-4 py-3 mb-5 flex-row items-center gap-3">
              <Ionicons name="shield-checkmark-outline" size={18} color={THEME_COLORS.gold} />
              <Text className="text-ash font-montserrat text-xs flex-1 leading-4">
                Tu vehículo actual seguirá activo mientras Operaciones revisa tu nueva unidad.
              </Text>
            </View>

            {step === 1 ? (
              <>
                {/* Preview del auto */}
                <MineralSurface tone="surface" accent="rhodium" className="rounded-3xl p-4 mb-5">
                  <View className="flex-row items-center justify-between mb-3">
                    <View className="flex-1 mr-3">
                      <Text className="text-platinum font-montserrat-bold text-base" numberOfLines={1}>
                        {draftVehicle.brand && draftVehicle.model
                          ? `${draftVehicle.brand} ${draftVehicle.model}`
                          : 'Seleccioná marca y modelo'}
                      </Text>
                      <Text className="text-ash font-montserrat text-xs mt-0.5">
                        {draftVehicle.color} · {draftVehicle.vehicleType} · {draftVehicle.seatCount}{' '}
                        plazas
                      </Text>
                    </View>
                    <TouchableOpacity
                      onPress={() => {
                        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                        setIsModelPickerVisible(true);
                      }}
                      activeOpacity={0.8}
                      className="px-3.5 py-2 rounded-full bg-field border border-gold/40"
                    >
                      <Text className="text-gold font-montserrat-bold text-xs">
                        {draftVehicle.model ? 'Cambiar' : 'Elegir'}
                      </Text>
                    </TouchableOpacity>
                  </View>

                  <VehiclePreviewImage
                    brand={draftVehicle.brand}
                    model={draftVehicle.model}
                    color={draftVehicle.color}
                    vehicleType={draftVehicle.vehicleType}
                    catalogSlug={draftVehicle.catalogSlug}
                    catalog={catalogModels}
                    cdnBaseUrl={cdnBaseUrl}
                    height={132}
                  />
                </MineralSurface>

                {isManualModelEntry && (
                  <View className="gap-3 mb-5">
                    <Input
                      label="Marca"
                      placeholder="Ej: Toyota"
                      value={draftVehicle.brand}
                      onChangeText={(text) => patchVehicle({ brand: text })}
                    />
                    <Input
                      label="Modelo"
                      placeholder="Ej: Corolla"
                      value={draftVehicle.model}
                      onChangeText={(text) => patchVehicle({ model: text })}
                    />
                    <Select
                      label="Categoría"
                      options={VEHICLE_TYPE_OPTIONS}
                      value={draftVehicle.vehicleType}
                      onSelect={(val) =>
                        patchVehicle({ vehicleType: String(val) })
                      }
                    />
                    <Select
                      label="Plazas"
                      options={SEAT_OPTIONS}
                      value={draftVehicle.seatCount}
                      onSelect={(val) =>
                        patchVehicle({ seatCount: Number(val) })
                      }
                    />
                  </View>
                )}

                {/* Selector de color */}
                <Text className="text-ash font-montserrat-semibold text-[11px] uppercase tracking-[1.4px] mb-3 px-1">
                  COLOR DE CARROCERÍA
                </Text>
                <View className="flex-row flex-wrap gap-2 mb-7">
                  {colorOptions.map((opt) => {
                    const colorRecord = opt as {
                      slug: string;
                      hex: string;
                      name?: string;
                      label?: string;
                    };
                    const colorName = colorRecord.name ?? colorRecord.label ?? colorRecord.slug;
                    const colorHex = colorRecord.hex;
                    const selected =
                      selectedColorMeta?.slug === colorRecord.slug ||
                      draftVehicle.color.toLowerCase() === colorName.toLowerCase();

                    return (
                      <TouchableOpacity
                        key={opt.slug}
                        onPress={() => {
                          void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                          patchVehicle({ color: colorName });
                        }}
                        activeOpacity={0.8}
                        className={`flex-row items-center px-3.5 py-2.5 rounded-full border ${
                          selected
                            ? 'bg-warning-surface border-gold'
                            : 'bg-field border-charcoal'
                        }`}
                      >
                        <View
                          className="w-3.5 h-3.5 rounded-full mr-2 border border-white/25"
                          style={{ backgroundColor: colorHex }}
                        />
                        <Text
                          className={`font-montserrat-semibold text-xs ${
                            selected ? 'text-gold' : 'text-platinum'
                          }`}
                        >
                          {colorName}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                <TouchableOpacity
                  onPress={() => {
                    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    setStep(2);
                  }}
                  disabled={!canContinueStep1}
                  activeOpacity={0.85}
                  accessibilityRole="button"
                  accessibilityLabel="Continuar a documentación del vehículo"
                  className={`w-full h-14 rounded-full items-center justify-center ${
                    canContinueStep1 ? 'bg-gold' : 'bg-charcoal'
                  }`}
                >
                  <Text
                    className={`font-montserrat-bold text-sm ${
                      canContinueStep1 ? 'text-obsidian' : 'text-ash'
                    }`}
                  >
                    {canContinueStep1
                      ? 'Continuar a documentación'
                      : 'Elegí marca y modelo para continuar'}
                  </Text>
                </TouchableOpacity>
              </>
            ) : (
              <>
                {/* Paso 2: 3 Documentos obligatorios */}
                <Text className="text-ash font-montserrat-semibold text-[11px] uppercase tracking-[1.4px] mb-3 px-1">
                  DOCUMENTOS DEL NUEVO AUTO ({uploadedDocsCount}/3)
                </Text>

                <MineralSurface tone="surface" accent="rhodium" className="rounded-3xl mb-6">
                  {VEHICLE_CHANGE_DOC_TYPES.map((docType, index) => {
                    const meta = VEHICLE_CHANGE_DOC_LABELS[docType];
                    const uploaded = Boolean(draftDocs[docType]?.filePath);
                    const docFlagError = flaggedDocErrors[docType];
                    const isLast = index === VEHICLE_CHANGE_DOC_TYPES.length - 1;

                    return (
                      <View key={docType}>
                        <TouchableOpacity
                          onPress={() => {
                            void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                            setActiveDocModalType(docType);
                          }}
                          activeOpacity={0.75}
                          className="flex-row items-center justify-between px-4 py-4 min-h-[64px]"
                        >
                          <View className="flex-1 mr-3">
                            <Text className="text-platinum font-montserrat-bold text-sm">
                              {meta.title}
                            </Text>
                            <Text
                              className={`font-montserrat text-xs mt-0.5 leading-4 ${
                                docFlagError ? 'text-danger' : 'text-ash'
                              }`}
                            >
                              {docFlagError
                                ? docFlagError
                                : uploaded
                                  ? `Cargado · N° ${draftDocs[docType]?.documentNumber || 'OK'}`
                                  : meta.subtitle}
                            </Text>
                          </View>

                          <StatusPill
                            label={
                              docFlagError ? 'RE-SUBIR' : uploaded ? 'LISTO' : 'SUBIR'
                            }
                            variant={
                              docFlagError ? 'garnet' : uploaded ? 'emerald' : 'amber'
                            }
                            className="px-3 py-1"
                          />
                        </TouchableOpacity>
                        {!isLast && <MetallicDivider tone="mineral" className="my-0" />}
                      </View>
                    );
                  })}
                </MineralSurface>

                {/* Datos técnicos (se autocompletan al escanear el Título con IA) */}
                <Text className="text-ash font-montserrat-semibold text-[11px] uppercase tracking-[1.4px] mb-3 px-1">
                  DATOS TÉCNICOS DE LA UNIDAD
                </Text>
                <View className="gap-3.5 mb-5">
                  <Input
                    label="Patente"
                    placeholder="Ej: AB123CD"
                    autoCapitalize="characters"
                    value={draftVehicle.plate}
                    onChangeText={(text) =>
                      patchVehicle({ plate: text.toUpperCase() })
                    }
                  />
                  <Select
                    label="Año del vehículo"
                    placeholder="Seleccioná el año"
                    options={YEAR_OPTIONS}
                    value={draftVehicle.year ?? undefined}
                    onSelect={(val) => patchVehicle({ year: Number(val) })}
                  />
                  <Input
                    label="Número de chasis"
                    placeholder="17 caracteres del título/cédula"
                    autoCapitalize="characters"
                    value={draftVehicle.chassisNumber}
                    onChangeText={(text) =>
                      patchVehicle({ chassisNumber: text.toUpperCase() })
                    }
                  />
                  <Input
                    label="Número de motor"
                    placeholder="Código de motor del título/cédula"
                    autoCapitalize="characters"
                    value={draftVehicle.engineNumber}
                    onChangeText={(text) =>
                      patchVehicle({ engineNumber: text.toUpperCase() })
                    }
                  />
                </View>

                {formError ? (
                  <View className="rounded-2xl bg-danger/15 border border-danger/40 px-4 py-3 mb-4 flex-row items-center gap-2">
                    <Ionicons name="alert-circle" size={16} color="#EF4444" />
                    <Text className="text-danger font-montserrat-medium text-xs flex-1">
                      {formError}
                    </Text>
                  </View>
                ) : null}

                <TouchableOpacity
                  onPress={() => {
                    void handleSubmitChangeRequest();
                  }}
                  disabled={createChangeMutation.isPending}
                  activeOpacity={0.85}
                  accessibilityRole="button"
                  accessibilityLabel="Enviar solicitud de cambio de vehículo"
                  className={`w-full h-14 rounded-full items-center justify-center flex-row gap-2 ${
                    createChangeMutation.isPending ? 'bg-charcoal' : 'bg-gold'
                  }`}
                >
                  {createChangeMutation.isPending ? (
                    <ActivityIndicator size="small" color={THEME_COLORS.gold} />
                  ) : (
                    <Text className="text-obsidian font-montserrat-bold text-sm">
                      Enviar solicitud de cambio
                    </Text>
                  )}
                </TouchableOpacity>
              </>
            )}
          </ScrollView>
        </KeyboardAvoidingView>

        <VehicleModelPickerModal
          visible={isModelPickerVisible}
          models={catalogModels}
          selectedSlug={draftVehicle.catalogSlug}
          onSelectModel={handleSelectCatalogModel}
          onSelectManual={() => setIsManualModelEntry(true)}
          onClose={() => setIsModelPickerVisible(false)}
        />

        {activeDocModalType ? (
          <DocumentUploadModal
            key={activeDocModalType}
            visible={Boolean(activeDocModalType)}
            type={activeDocModalType}
            stepIndex={VEHICLE_CHANGE_DOC_TYPES.indexOf(activeDocModalType)}
            totalSteps={VEHICLE_CHANGE_DOC_TYPES.length}
            mode="renewal"
            expectedPlate={draftVehicle.plate || null}
            initialRenewalFile={
              draftDocs[activeDocModalType]
                ? {
                    filePath: draftDocs[activeDocModalType]?.filePath,
                    fileUrl: draftDocs[activeDocModalType]?.fileUrl,
                    localUri: draftDocs[activeDocModalType]?.localUri,
                    mimeType: draftDocs[activeDocModalType]?.mimeType,
                  }
                : undefined
            }
            initialRenewalMetadata={
              draftDocs[activeDocModalType]
                ? {
                    documentNumber: draftDocs[activeDocModalType]?.documentNumber,
                    issuedAt: draftDocs[activeDocModalType]?.issuedAt,
                    expiresAt: draftDocs[activeDocModalType]?.expiresAt,
                    rejectionReason: flaggedDocErrors[activeDocModalType] ?? null,
                  }
                : undefined
            }
            onRenewalConfirm={handleConfirmDraftDocument}
            onClose={() => setActiveDocModalType(null)}
          />
        ) : null}
      </SafeAreaView>
    </View>
  );
}
