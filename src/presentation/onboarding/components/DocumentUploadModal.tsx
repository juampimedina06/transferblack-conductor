import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { THEME_COLORS } from '../../../core/constants/theme';
import { Button } from '../../components/ui/Button';
import { CircleIconButton } from '../../components/ui/CircleIconButton';
import { DatePickerInput } from '../../components/ui/DatePickerInput';
import { GeminiScanningCard } from '../../components/ui/GeminiScanningCard';
import { GeminiSparkIcon } from '../../components/ui/GeminiSparkIcon';
import { MetallicDivider } from '../../components/ui/MetallicDivider';
import { Select, SelectOption } from '../../components/ui/Select';
import { TopNotificationBanner } from '../../components/ui/TopNotificationBanner';
import {
  showBannerNotification,
  showMicroToast,
} from '../../notifications/store/useBannerNotificationStore';
import {
  DOCUMENT_HELP_DATA,
  DocumentScannerModal,
} from '../../components/ui/DocumentScannerModal';
import { DocumentType, useOnboardingStore } from '../store/useOnboardingStore';
import { useOnboardingMutations } from '../hooks/useOnboardingMutations';
import { useAiDocumentConsent } from '../hooks/useAiDocumentConsent';
import { OnboardingService } from '../services/onboarding.service';
import { documentMetadataSchema } from '../schemas/onboarding.schema';
import {
  DOCUMENT_CATALOG,
  resolveDocumentPreviewUri,
} from '../constants/documentCatalog';
import {
  DocumentAiAnalysis,
  DocumentRetakeRequiredResponse,
  extractAiDates,
  isRetakeRequiredResponse,
  QUALITY_ISSUE_LABELS,
} from '../types/documentAi.types';
import { AiDocumentConsentModal } from './AiDocumentConsentModal';
import { AiAssistantToggleCard } from './AiAssistantToggleCard';

const MAX_DOCUMENT_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

const CURRENT_YEAR = new Date().getFullYear();
const VEHICLE_YEAR_OPTIONS: SelectOption[] = Array.from(
  { length: CURRENT_YEAR - 2011 + 1 },
  (_, index) => {
    const year = CURRENT_YEAR - index;
    return { label: String(year), value: year };
  }
);

const formatArgentinePlate = (raw: string): string => {
  const clean = raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 7);
  if (/^[A-Z]{2}\d/.test(clean)) {
    const p1 = clean.slice(0, 2);
    const p2 = clean.slice(2, 5);
    const p3 = clean.slice(5, 7);
    return [p1, p2, p3].filter(Boolean).join(' ');
  }
  if (/^[A-Z]{3}\d/.test(clean)) {
    return `${clean.slice(0, 3)} ${clean.slice(3, 6)}`.trim();
  }
  return clean;
};

const ELEVATED_CARD_SHADOW = {
  shadowColor: '#000000',
  shadowOffset: { width: 0, height: 8 },
  shadowOpacity: 0.42,
  shadowRadius: 16,
  elevation: 8,
} as const;

const PILL_BUTTON_SHADOW = {
  shadowColor: '#000000',
  shadowOffset: { width: 0, height: 4 },
  shadowOpacity: 0.35,
  shadowRadius: 8,
  elevation: 4,
} as const;

type PendingSourceAction = 'camera' | 'gallery' | 'pdf';

export interface RenewalDocumentConfirmPayload {
  filePath: string;
  fileUrl?: string | null;
  localUri?: string | null;
  mimeType?: string | null;
  documentNumber: string | null;
  issuedAt?: string | null;
  expiresAt?: string | null;
  aiAnalysis?: DocumentAiAnalysis | null;
}

const BLOCKING_AI_DISCREPANCY_CODES = new Set([
  'ITV_NOT_APPROVED',
  'DOCUMENT_EXPIRED',
  'PLATE_MISMATCH',
  'MISSING_CATEGORY_D1',
  'NO_PASSENGER_TRANSPORT_COVERAGE',
]);

interface DocumentUploadModalProps {
  visible: boolean;
  type: DocumentType;
  stepIndex: number;
  totalSteps: number;
  onClose: () => void;
  mode?: 'onboarding' | 'renewal';
  expectedPlate?: string | null;
  initialRenewalFile?: {
    localUri?: string | null;
    filePath?: string | null;
    fileUrl?: string | null;
    mimeType?: string | null;
  };
  initialRenewalMetadata?: {
    documentNumber?: string | null;
    issuedAt?: string | null;
    expiresAt?: string | null;
    rejectionReason?: string | null;
  };
  onRenewalConfirm?: (payload: RenewalDocumentConfirmPayload) => Promise<void>;
}

interface RenewalFileState {
  localUri: string | null;
  filePath: string | null;
  fileUrl: string | null;
  mimeType: string | null;
  aiAnalysis: DocumentAiAnalysis | null;
}

export const DocumentUploadModal: React.FC<DocumentUploadModalProps> = ({
  visible,
  type,
  stepIndex,
  totalSteps,
  onClose,
  mode = 'onboarding',
  expectedPlate,
  initialRenewalFile,
  initialRenewalMetadata,
  onRenewalConfirm,
}) => {
  const insets = useSafeAreaInsets();
  const isRenewal = mode === 'renewal';

  const onboardingDocState = useOnboardingStore((state) => state.documents[type]);
  const onboardingVehicleData = useOnboardingStore((state) => state.vehicleData);
  const onboardingPlate = onboardingVehicleData?.plate ?? null;
  const setDocumentState = useOnboardingStore((state) => state.setDocumentState);
  const patchVehicleData = useOnboardingStore((state) => state.patchVehicleData);
  const { uploadDocument, deleteDocument } = useOnboardingMutations();
  const isVehicleTitleOnboarding = !isRenewal && type === 'vehicle_title';
  const {
    decision: aiConsentDecision,
    isSaving: isSavingAiConsent,
    acceptAiConsent,
    declineAiConsent,
  } = useAiDocumentConsent();
  const isAiEnabled = aiConsentDecision === 'accepted';

  const catalog = DOCUMENT_CATALOG[type];
  const helpInfo = DOCUMENT_HELP_DATA[type];

  const [docNumber, setDocNumber] = useState(
    isRenewal
      ? (initialRenewalMetadata?.documentNumber ?? '')
      : (onboardingDocState.metadata?.documentNumber ?? '')
  );
  const [issuedAt, setIssuedAt] = useState(
    isRenewal
      ? (initialRenewalMetadata?.issuedAt ?? '')
      : (onboardingDocState.metadata?.issuedAt ?? '')
  );
  const [expiresAt, setExpiresAt] = useState(
    isRenewal
      ? (initialRenewalMetadata?.expiresAt ?? '')
      : (onboardingDocState.metadata?.expiresAt ?? '')
  );
  const [vehiclePlate, setVehiclePlate] = useState(onboardingVehicleData?.plate ?? '');
  const [vehicleYear, setVehicleYear] = useState<number | undefined>(
    onboardingVehicleData?.year && onboardingVehicleData.year >= 2011
      ? onboardingVehicleData.year
      : undefined
  );
  const [vehicleChassis, setVehicleChassis] = useState(onboardingVehicleData?.chassisNumber ?? '');
  const [vehicleEngine, setVehicleEngine] = useState(onboardingVehicleData?.engineNumber ?? '');
  const [lastSyncedMeta, setLastSyncedMeta] = useState({
    documentNumber: onboardingDocState.metadata?.documentNumber ?? '',
    issuedAt: onboardingDocState.metadata?.issuedAt ?? '',
    expiresAt: onboardingDocState.metadata?.expiresAt ?? '',
  });

  // Estado local cuando el modal corre en modo renovación
  const [renewalFile, setRenewalFile] = useState<RenewalFileState>({
    localUri: initialRenewalFile?.localUri ?? null,
    filePath: initialRenewalFile?.filePath ?? null,
    fileUrl: initialRenewalFile?.fileUrl ?? null,
    mimeType: initialRenewalFile?.mimeType ?? null,
    aiAnalysis: null,
  });
  const [isRenewalAnalyzing, setIsRenewalAnalyzing] = useState(false);
  const [isRenewalSubmitting, setIsRenewalSubmitting] = useState(false);

  const [isScannerOpen, setIsScannerOpen] = useState(false);
  const [isViewerOpen, setIsViewerOpen] = useState(false);
  const [showWhereToGet, setShowWhereToGet] = useState(false);
  const [uploadErrorText, setUploadErrorText] = useState<string | null>(null);
  const [retakeInfo, setRetakeInfo] = useState<DocumentRetakeRequiredResponse | null>(null);
  const [wasAutoFilledByAi, setWasAutoFilledByAi] = useState(false);
  const [isAiConsentOpen, setIsAiConsentOpen] = useState(false);

  // Sincroniza campos en modo onboarding al rehidratar borradores o tras autocompletado IA
  if (!isRenewal) {
    const storeDocNum = onboardingDocState.metadata?.documentNumber ?? '';
    const storeIssued = onboardingDocState.metadata?.issuedAt ?? '';
    const storeExpires = onboardingDocState.metadata?.expiresAt ?? '';
    if (
      lastSyncedMeta.documentNumber !== storeDocNum ||
      lastSyncedMeta.issuedAt !== storeIssued ||
      lastSyncedMeta.expiresAt !== storeExpires
    ) {
      setLastSyncedMeta({
        documentNumber: storeDocNum,
        issuedAt: storeIssued,
        expiresAt: storeExpires,
      });
      setDocNumber(storeDocNum);
      setIssuedAt(storeIssued);
      setExpiresAt(storeExpires);
    }
  }

  const activeAiAnalysis: DocumentAiAnalysis | null = isRenewal
    ? renewalFile.aiAnalysis
    : (onboardingDocState.aiAnalysis ?? null);

  const isUploaded = isRenewal
    ? Boolean(renewalFile.filePath)
    : onboardingDocState.uploadStatus === 'uploaded' && Boolean(onboardingDocState.filePath);

  const isAnalyzingOrUploading = isRenewal
    ? isRenewalAnalyzing
    : onboardingDocState.uploadStatus === 'uploading' || uploadDocument.isPending;

  const hasUploadError = isRenewal
    ? Boolean(uploadErrorText)
    : onboardingDocState.uploadStatus === 'error';

  const previewUri = isRenewal
    ? resolveDocumentPreviewUri(renewalFile.localUri, renewalFile.fileUrl, renewalFile.filePath)
    : resolveDocumentPreviewUri(
        onboardingDocState.localUri,
        onboardingDocState.fileUrl,
        onboardingDocState.filePath
      );

  const activeMimeType = isRenewal ? renewalFile.mimeType : onboardingDocState.mimeType;
  const isPdf =
    activeMimeType === 'application/pdf' ||
    Boolean(previewUri?.toLowerCase().endsWith('.pdf'));
  const isImage = !isPdf && Boolean(previewUri);

  const parsedMeta = documentMetadataSchema.safeParse({
    documentNumber: docNumber || null,
    issuedAt: issuedAt || null,
    expiresAt: expiresAt || null,
  });
  const dateRangeError =
    (issuedAt || expiresAt) && !parsedMeta.success
      ? parsedMeta.error.issues[0]?.message ?? 'Revisá las fechas ingresadas'
      : null;

  const isMissingNumber = catalog.requiresDocumentNumber && docNumber.trim().length === 0;
  const isMissingIssuedAt = catalog.requiresDates && !issuedAt;
  const isMissingExpiresAt = catalog.requiresDates && !expiresAt;
  const isMissingVehiclePlate = isVehicleTitleOnboarding && vehiclePlate.trim().length === 0;
  const isMissingVehicleYear = isVehicleTitleOnboarding && !vehicleYear;
  const isMissingVehicleChassis = isVehicleTitleOnboarding && vehicleChassis.trim().length === 0;
  const isMissingVehicleEngine = isVehicleTitleOnboarding && vehicleEngine.trim().length === 0;
  const blockingDiscrepancies = (activeAiAnalysis?.discrepancies ?? []).filter((d) =>
    BLOCKING_AI_DISCREPANCY_CODES.has(d.code)
  );
  const isBlockedByDiscrepancy = blockingDiscrepancies.length > 0;
  const isBlockedByRetake = (Boolean(retakeInfo) && !isUploaded) || isBlockedByDiscrepancy;
  const isReadyToSave =
    isUploaded &&
    !isAnalyzingOrUploading &&
    !isRenewalSubmitting &&
    !isBlockedByRetake &&
    !isMissingIssuedAt &&
    !isMissingExpiresAt &&
    !isMissingNumber &&
    !isMissingVehiclePlate &&
    !isMissingVehicleYear &&
    !isMissingVehicleChassis &&
    !isMissingVehicleEngine &&
    !dateRangeError;

  const getMissingReason = (): string | null => {
    if (isAnalyzingOrUploading) {
      return isAiEnabled
        ? 'Analizando el documento con IA...'
        : 'Esperá a que termine la subida del archivo...';
    }
    if (retakeInfo) {
      return 'Volvé a tomar la foto o elegí un archivo legible para continuar.';
    }
    if (isBlockedByDiscrepancy) {
      return 'El documento no cumple los requisitos. Subí uno válido y vigente para continuar.';
    }
    if (!isUploaded) return 'Subí una foto o PDF para continuar.';
    if (isMissingVehiclePlate) return 'Ingresá la patente del vehículo.';
    if (isMissingVehicleYear) return 'Seleccioná el año del vehículo.';
    if (isMissingVehicleChassis) return 'Ingresá el número de chasis (VIN).';
    if (isMissingVehicleEngine) return 'Ingresá el número de motor.';
    if (isMissingIssuedAt) return 'Ingresá la fecha de emisión que figura en el documento.';
    if (isMissingExpiresAt) return 'Ingresá la fecha de vencimiento del documento.';
    if (dateRangeError) return dateRangeError;
    if (isMissingNumber) return `Ingresá el ${catalog.docNumberLabel.toLowerCase()}.`;
    return null;
  };

  const persistMetadata = (next: {
    documentNumber: string;
    issuedAt: string;
    expiresAt: string;
  }) => {
    if (isRenewal) return;
    setDocumentState(type, {
      metadata: {
        documentNumber: next.documentNumber.trim() || null,
        issuedAt: next.issuedAt || null,
        expiresAt: next.expiresAt || null,
      },
    });
  };

  const applyAiExtractedFields = (analysis?: DocumentAiAnalysis | null) => {
    if (!analysis || analysis.status !== 'analyzed') {
      setWasAutoFilledByAi(false);
      return;
    }

    const extracted = analysis.extractedData;
    const raw = (extracted.raw ?? {}) as Record<string, unknown>;
    const aiDates = extractAiDates(extracted, type);
    const nextDocNumber = extracted.documentNumber?.trim() || docNumber;
    const nextIssuedAt = aiDates.issuedAt || issuedAt;
    const nextExpiresAt = aiDates.expiresAt || expiresAt;
    let didFillAny = Boolean(
      extracted.documentNumber || aiDates.issuedAt || aiDates.expiresAt
    );

    if (isVehicleTitleOnboarding) {
      const detectedPlate =
        extracted.plateNumber || (typeof raw.plate === 'string' ? raw.plate : null);
      const detectedYear = typeof raw.year === 'number' ? raw.year : Number(raw.year);
      const detectedChassis =
        extracted.chassisNumber ||
        (typeof raw.chassisNumber === 'string' ? raw.chassisNumber : null);
      const detectedEngine =
        extracted.engineNumber ||
        (typeof raw.engineNumber === 'string' ? raw.engineNumber : null);

      const vehiclePatch: {
        plate?: string;
        year?: number;
        chassisNumber?: string;
        engineNumber?: string;
      } = {};

      if (detectedPlate?.trim()) {
        const formatted = formatArgentinePlate(detectedPlate);
        setVehiclePlate(formatted);
        vehiclePatch.plate = formatted;
        didFillAny = true;
      }
      if (
        Number.isInteger(detectedYear) &&
        VEHICLE_YEAR_OPTIONS.some((opt) => opt.value === detectedYear)
      ) {
        setVehicleYear(detectedYear);
        vehiclePatch.year = detectedYear;
        didFillAny = true;
      }
      if (detectedChassis?.trim()) {
        const normalizedChassis = detectedChassis.trim().toUpperCase();
        setVehicleChassis(normalizedChassis);
        vehiclePatch.chassisNumber = normalizedChassis;
        didFillAny = true;
      }
      if (detectedEngine?.trim()) {
        const normalizedEngine = detectedEngine.trim().toUpperCase();
        setVehicleEngine(normalizedEngine);
        vehiclePatch.engineNumber = normalizedEngine;
        didFillAny = true;
      }
      if (Object.keys(vehiclePatch).length > 0) {
        patchVehicleData(vehiclePatch);
      }
    }

    if (didFillAny) {
      setDocNumber(nextDocNumber);
      setIssuedAt(nextIssuedAt);
      setExpiresAt(nextExpiresAt);
      setWasAutoFilledByAi(true);
      if (!isRenewal) {
        setLastSyncedMeta({
          documentNumber: nextDocNumber,
          issuedAt: nextIssuedAt,
          expiresAt: nextExpiresAt,
        });
      }
    } else {
      setWasAutoFilledByAi(false);
    }
  };

  const triggerSourceAction = (action: PendingSourceAction) => {
    if (action === 'camera') {
      setIsScannerOpen(true);
    } else if (action === 'gallery') {
      void handlePickFromGallery();
    } else if (action === 'pdf') {
      void handlePickPdf();
    }
  };

  const handleUpload = async (uri: string, mimeType: string, overrideUseAi?: boolean) => {
    setUploadErrorText(null);
    setRetakeInfo(null);
    const useAi = overrideUseAi ?? isAiEnabled;
    const resolvedExpectedPlate = expectedPlate ?? onboardingPlate ?? null;

    if (isRenewal) {
      setIsRenewalAnalyzing(true);
      setRenewalFile((prev) => ({
        ...prev,
        localUri: uri,
        mimeType,
      }));

      try {
        const res = await OnboardingService.analyzeAndUploadDocument(uri, mimeType, type, {
          issuedAt: issuedAt || null,
          expiresAt: expiresAt || null,
          expectedPlate: resolvedExpectedPlate,
          useAi,
        });

        if (isRetakeRequiredResponse(res)) {
          void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
          setRetakeInfo(res);
          setWasAutoFilledByAi(false);
          setRenewalFile((prev) => ({
            ...prev,
            filePath: null,
            fileUrl: null,
            aiAnalysis: res.aiAnalysis ?? null,
          }));
          return;
        }

        setRenewalFile({
          localUri: uri,
          filePath: res.filePath,
          fileUrl: res.fileUrl ?? null,
          mimeType: res.mimeType || mimeType,
          aiAnalysis: res.aiAnalysis ?? null,
        });
        applyAiExtractedFields(res.aiAnalysis);

        showBannerNotification({
          type: res.aiAnalysis?.discrepancies?.length ? 'warning' : 'success',
          title:
            res.aiAnalysis?.status === 'analyzed'
              ? 'Documento analizado'
              : 'Documento subido',
          message:
            res.aiAnalysis?.status === 'analyzed'
              ? 'Verificá los datos detectados antes de enviar.'
              : `${catalog.label} se cargó correctamente.`,
        });
      } catch {
        setUploadErrorText(
          'No se pudo subir el archivo. Revisá tu conexión e intentá nuevamente.'
        );
        showBannerNotification({
          type: 'error',
          title: 'No se pudo subir',
          message: 'Revisá tu conexión e intentá nuevamente.',
        });
      } finally {
        setIsRenewalAnalyzing(false);
      }
      return;
    }

    setDocumentState(type, {
      localUri: uri,
      mimeType,
      metadata: {
        documentNumber: docNumber.trim() || null,
        issuedAt: issuedAt || null,
        expiresAt: expiresAt || null,
      },
    });

    uploadDocument.mutate(
      {
        fileUri: uri,
        mimeType,
        type,
        issuedAt: issuedAt || null,
        expiresAt: expiresAt || null,
        expectedPlate: resolvedExpectedPlate,
        useAi,
      },
      {
        onSuccess: (res) => {
          if (isRetakeRequiredResponse(res)) {
            void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
            setRetakeInfo(res);
            setWasAutoFilledByAi(false);
            return;
          }

          setUploadErrorText(null);
          setRetakeInfo(null);
          applyAiExtractedFields(res.aiAnalysis);

          showBannerNotification({
            type: res.aiAnalysis?.discrepancies?.length ? 'warning' : 'success',
            title:
              res.aiAnalysis?.status === 'analyzed'
                ? 'Documento analizado'
                : 'Documento subido',
            message:
              res.aiAnalysis?.status === 'analyzed'
                ? 'Revisá los datos completados automáticamente.'
                : `${catalog.label} se cargó correctamente.`,
          });
        },
        onError: () => {
          setUploadErrorText(
            'No se pudo subir el archivo. Revisá tu conexión e intentá nuevamente.'
          );
          showBannerNotification({
            type: 'error',
            title: 'No se pudo subir',
            message: 'Revisá tu conexión e intentá nuevamente.',
          });
        },
      }
    );
  };

  const handleRetryUpload = () => {
    const uriToRetry = isRenewal ? renewalFile.localUri : onboardingDocState.localUri;
    const mimeToRetry =
      (isRenewal ? renewalFile.mimeType : onboardingDocState.mimeType) || 'image/jpeg';

    if (!uriToRetry) {
      triggerSourceAction('camera');
      return;
    }
    void handleUpload(uriToRetry, mimeToRetry);
  };

  const handlePickFromGallery = async () => {
    try {
      const { status, canAskAgain } = await ImagePicker.getMediaLibraryPermissionsAsync();

      if (status !== 'granted') {
        if (!canAskAgain) {
          Alert.alert(
            'Permiso de galería requerido',
            `Para elegir la foto de tu ${catalog.label.toLowerCase()}, habilitá el acceso a fotos desde los Ajustes del sistema.`,
            [
              { text: 'Cancelar', style: 'cancel' },
              { text: 'Abrir Ajustes', onPress: () => Linking.openSettings() },
            ]
          );
          return;
        }

        const permissionResult = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!permissionResult.granted) {
          Alert.alert(
            'Permiso de galería denegado',
            'Sin acceso a la galería no podemos elegir la imagen. Podés habilitarlo en Ajustes o usar la cámara.',
            [
              { text: 'Entendido', style: 'cancel' },
              { text: 'Abrir Ajustes', onPress: () => Linking.openSettings() },
            ]
          );
          return;
        }
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        allowsEditing: false,
        quality: 0.9,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const asset = result.assets[0];
        if (typeof asset.fileSize === 'number' && asset.fileSize > MAX_DOCUMENT_SIZE_BYTES) {
          const msg =
            'El archivo supera el tamaño máximo permitido de 10 MB. Seleccioná una imagen más liviana.';
          setUploadErrorText(msg);
          showBannerNotification({
            type: 'error',
            title: 'Archivo demasiado grande',
            message: msg,
          });
          return;
        }
        void handleUpload(asset.uri, asset.mimeType || 'image/jpeg');
      }
    } catch {
      showBannerNotification({
        type: 'error',
        title: 'No se pudo abrir la galería',
        message: 'Ocurrió un problema al seleccionar la imagen. Intentá nuevamente.',
      });
    }
  };

  const handlePickPdf = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: 'application/pdf',
        copyToCacheDirectory: true,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const asset = result.assets[0];
        if (typeof asset.size === 'number' && asset.size > MAX_DOCUMENT_SIZE_BYTES) {
          const msg =
            'El archivo PDF supera el tamaño máximo permitido de 10 MB. Seleccioná un archivo más liviano.';
          setUploadErrorText(msg);
          showBannerNotification({
            type: 'error',
            title: 'Archivo demasiado grande',
            message: msg,
          });
          return;
        }
        void handleUpload(asset.uri, asset.mimeType || 'application/pdf');
      }
    } catch {
      showBannerNotification({
        type: 'error',
        title: 'No se pudo leer el PDF',
        message: 'Verificá que el archivo no esté dañado e intentá nuevamente.',
      });
    }
  };

  const clearAiAutoFilledFields = () => {
    const shouldClearAiData =
      wasAutoFilledByAi || activeAiAnalysis?.status === 'analyzed';
    if (!shouldClearAiData) return;

    setDocNumber('');
    setIssuedAt('');
    setExpiresAt('');
    setLastSyncedMeta({ documentNumber: '', issuedAt: '', expiresAt: '' });
    if (isVehicleTitleOnboarding) {
      setVehiclePlate('');
      setVehicleYear(undefined);
      setVehicleChassis('');
      setVehicleEngine('');
      patchVehicleData({
        plate: '',
        year: undefined,
        chassisNumber: '',
        engineNumber: '',
      });
    }
    setWasAutoFilledByAi(false);
  };

  const handleDelete = () => {
    if (isRenewal) {
      clearAiAutoFilledFields();
      setRenewalFile({
        localUri: null,
        filePath: null,
        fileUrl: null,
        mimeType: null,
        aiAnalysis: null,
      });
      setRetakeInfo(null);
      setUploadErrorText(null);
      return;
    }

    Alert.alert(
      'Eliminar archivo',
      `¿Querés quitar el archivo actual de ${catalog.label}? Vas a poder subir otro cuando quieras.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Eliminar',
          style: 'destructive',
          onPress: () => {
            deleteDocument.mutate(type, {
              onSuccess: () => {
                clearAiAutoFilledFields();
                setUploadErrorText(null);
                setRetakeInfo(null);
                showBannerNotification({
                  type: 'info',
                  title: 'Archivo eliminado',
                  message: `Ya podés cargar uno nuevo para ${catalog.label}.`,
                });
              },
              onError: () => {
                showBannerNotification({
                  type: 'error',
                  title: 'No se pudo eliminar',
                  message: 'Reintentá en unos segundos.',
                });
              },
            });
          },
        },
      ]
    );
  };

  const handleSaveAndClose = async () => {
    if (isRenewal) {
      if (!renewalFile.filePath || !onRenewalConfirm) return;
      try {
        setIsRenewalSubmitting(true);
        setUploadErrorText(null);
        await onRenewalConfirm({
          filePath: renewalFile.filePath,
          fileUrl: renewalFile.fileUrl,
          localUri: renewalFile.localUri,
          mimeType: renewalFile.mimeType,
          documentNumber: docNumber.trim() || null,
          issuedAt: issuedAt || null,
          expiresAt: expiresAt || null,
          aiAnalysis: renewalFile.aiAnalysis,
        });
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        onClose();
      } catch (err: unknown) {
        const msg =
          err instanceof Error
            ? err.message
            : 'No se pudo enviar la renovación. Intentá nuevamente.';
        setUploadErrorText(msg);
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
      } finally {
        setIsRenewalSubmitting(false);
      }
      return;
    }

    persistMetadata({ documentNumber: docNumber, issuedAt, expiresAt });
    if (isVehicleTitleOnboarding) {
      patchVehicleData({
        plate: vehiclePlate.trim(),
        ...(vehicleYear ? { year: vehicleYear } : {}),
        chassisNumber: vehicleChassis.trim().toUpperCase(),
        engineNumber: vehicleEngine.trim().toUpperCase(),
      });
    }
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    onClose();
    showMicroToast(`${catalog.label} guardado`);
  };

  const missingReason = getMissingReason();
  const isAiUnavailableNotice =
    isUploaded &&
    !retakeInfo &&
    (activeAiAnalysis?.status === 'ai_unavailable' || activeAiAnalysis?.status === 'rate_limited');
  const aiDiscrepancies =
    isUploaded && !retakeInfo && activeAiAnalysis?.discrepancies?.length
      ? activeAiAnalysis.discrepancies
      : [];

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <GestureHandlerRootView style={{ flex: 1 }}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          className="flex-1 bg-[#14131A]"
        >
          {/* Top Bar estilo sheet con drag handle y divisor dorado */}
          <View
            className="px-5 pb-1 bg-[#14131A]"
            style={{ paddingTop: Platform.OS === 'android' ? Math.max(insets.top, 12) : 12 }}
          >
            <View className="w-10 h-1 rounded-full bg-white/20 self-center mb-3" />

            <View className="flex-row items-center justify-between">
              <CircleIconButton
                icon="close"
                disabled={isAnalyzingOrUploading || isRenewalSubmitting}
                onPress={onClose}
                accessibilityLabel="Cerrar pantalla de documento"
              />

              <View className="flex-1 items-center px-3">
                <Text className="text-gold font-montserrat-bold text-[10px] uppercase tracking-[1.5px]">
                  {isRenewal ? 'RENOVAR DOCUMENTO' : `DOCUMENTO ${stepIndex} DE ${totalSteps}`}
                </Text>
                <Text
                  className="text-platinum font-display text-[19px] mt-0.5 text-center"
                  numberOfLines={1}
                >
                  {catalog.label}
                </Text>
              </View>

              <CircleIconButton
                icon={showWhereToGet ? 'help-circle' : 'help-circle-outline'}
                iconColor={THEME_COLORS.gold}
                onPress={() => setShowWhereToGet((prev) => !prev)}
                accessibilityLabel="Mostrar dónde obtener este documento"
              />
            </View>

            <MetallicDivider tone="gold" className="mt-3.5" />
          </View>

          <ScrollView
            className="flex-1 px-5"
            contentContainerStyle={{ paddingTop: 18, paddingBottom: 32 }}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            {/* Motivo de rechazo previo (solo en modo renovación de documento rechazado) */}
            {isRenewal && initialRenewalMetadata?.rejectionReason ? (
              <View className="rounded-2xl p-3.5 mb-4 bg-danger/10 border border-danger/35 flex-row items-start">
                <Ionicons
                  name="alert-circle"
                  size={18}
                  color={THEME_COLORS.danger}
                  style={{ marginTop: 1, marginRight: 8 }}
                />
                <View className="flex-1">
                  <Text className="text-danger font-montserrat-bold text-xs uppercase tracking-wider mb-0.5">
                    Motivo del rechazo anterior
                  </Text>
                  <Text className="text-platinum/90 font-montserrat text-xs leading-4">
                    {initialRenewalMetadata.rejectionReason}
                  </Text>
                </View>
              </View>
            ) : null}

            {/* Switch simple de Lectura con IA (desactivada por defecto) */}
            <AiAssistantToggleCard
              compact
              decision={aiConsentDecision}
              isSaving={isSavingAiConsent}
              onToggle={(nextEnabled) => {
                if (nextEnabled) {
                  setIsAiConsentOpen(true);
                } else {
                  void declineAiConsent();
                }
              }}
              onPressDetails={() => setIsAiConsentOpen(true)}
            />

            {/* Bloque elevado: Cómo sacar una buena foto */}
            <View
              style={ELEVATED_CARD_SHADOW}
              className="rounded-[22px] p-4 mb-5 bg-[#100F16] border border-white/10"
            >
              <Text className="text-platinum font-montserrat-bold text-[14px] mb-3">
                Cómo sacar una buena foto
              </Text>
              <View className="gap-2.5">
                {helpInfo.tips.map((tip) => (
                  <View key={tip} className="flex-row items-start">
                    <Ionicons
                      name="checkmark-circle"
                      size={17}
                      color={THEME_COLORS.gold}
                      style={{ marginTop: 1, marginRight: 10 }}
                    />
                    <Text className="text-platinum/90 font-montserrat text-[13px] flex-1 leading-5">
                      {tip}
                    </Text>
                  </View>
                ))}
              </View>

              {showWhereToGet && (
                <View className="mt-3 pt-3 border-t border-white/10">
                  <Text className="text-gold font-montserrat-semibold text-[11px] uppercase tracking-widest mb-1">
                    ¿Dónde se obtiene?
                  </Text>
                  <Text className="text-ash font-montserrat text-xs leading-4">
                    {helpInfo.whereToGet}
                  </Text>
                </View>
              )}
            </View>

            {/* Paso 1: Archivo del documento */}
            <View className="mb-6">
              <View className="flex-row items-center justify-between mb-3">
                <Text className="text-ash font-montserrat-semibold text-[11px] uppercase tracking-[1.4px]">
                  1 · ARCHIVO DEL DOCUMENTO
                </Text>
                {isUploaded && !retakeInfo && (
                  <View className="flex-row items-center bg-success/15 border border-success/40 px-2.5 py-1 rounded-full">
                    <Ionicons name="checkmark-circle" size={13} color={THEME_COLORS.success} />
                    <Text className="text-success font-montserrat-semibold text-[11px] ml-1">
                      {activeAiAnalysis?.status === 'analyzed' ? 'Analizado' : 'Cargado'}
                    </Text>
                  </View>
                )}
              </View>

              {isAnalyzingOrUploading ? (
                !isAiEnabled ? (
                  <View
                    style={ELEVATED_CARD_SHADOW}
                    className="rounded-[24px] p-6 bg-[#100F16] border border-white/10 items-center justify-center"
                  >
                    <ActivityIndicator size="large" color={THEME_COLORS.gold} />
                    <Text className="text-platinum font-montserrat-bold text-sm mt-3.5">
                      Subiendo documento...
                    </Text>
                    <Text className="text-ash font-montserrat text-xs mt-1.5 text-center leading-4">
                      Optimizando y guardando tu archivo de forma segura.
                    </Text>
                  </View>
                ) : (
                  <GeminiScanningCard
                    title="Analizando con IA..."
                    subtitle="Verificando nitidez y extrayendo los datos del documento automáticamente."
                  />
                )
              ) : isUploaded && !retakeInfo ? (
                <View className="rounded-3xl overflow-hidden bg-surface border border-success/40">
                  {isImage && previewUri ? (
                    <TouchableOpacity
                      activeOpacity={0.9}
                      onPress={() => setIsViewerOpen(true)}
                      className="w-full h-48 bg-obsidian items-center justify-center relative"
                      accessibilityRole="button"
                      accessibilityLabel="Ampliar vista previa del documento"
                    >
                      <Image
                        source={{ uri: previewUri }}
                        style={{ width: '100%', height: '100%' }}
                        contentFit="contain"
                        transition={200}
                      />
                      <View className="absolute bottom-3 right-3 flex-row items-center px-3 py-1.5 rounded-full bg-obsidian/85 border border-charcoal">
                        <Ionicons name="expand-outline" size={14} color={THEME_COLORS.gold} />
                        <Text className="text-platinum font-montserrat-medium text-xs ml-1.5">
                          Ampliar
                        </Text>
                      </View>
                    </TouchableOpacity>
                  ) : (
                    <View className="p-4 flex-row items-center bg-field">
                      <View className="w-12 h-12 rounded-2xl bg-gold/15 border border-gold/40 items-center justify-center mr-3">
                        <Ionicons
                          name={isPdf ? 'document-text' : 'checkmark-circle'}
                          size={26}
                          color={THEME_COLORS.gold}
                        />
                      </View>
                      <View className="flex-1">
                        <Text className="text-platinum font-montserrat-semibold text-sm">
                          {isPdf ? 'Archivo PDF adjunto' : 'Archivo cargado correctamente'}
                        </Text>
                        <Text className="text-ash font-montserrat text-xs mt-0.5">
                          Listo para verificación del equipo
                        </Text>
                      </View>
                    </View>
                  )}

                  <View className="flex-row items-center justify-between px-3.5 py-2.5 border-t border-charcoal">
                    <TouchableOpacity
                      onPress={() => triggerSourceAction('camera')}
                      activeOpacity={0.75}
                      className="flex-row items-center py-2 px-3 rounded-xl bg-field border border-charcoal"
                      accessibilityRole="button"
                      accessibilityLabel="Reemplazar foto del documento"
                    >
                      <Ionicons name="camera-outline" size={16} color={THEME_COLORS.gold} />
                      <Text className="text-gold font-montserrat-semibold text-xs ml-1.5">
                        Reemplazar
                      </Text>
                    </TouchableOpacity>

                    <View className="flex-row items-center gap-2">
                      <TouchableOpacity
                        onPress={() => triggerSourceAction('pdf')}
                        activeOpacity={0.75}
                        className="flex-row items-center py-2 px-3 rounded-xl bg-field border border-charcoal"
                        accessibilityRole="button"
                        accessibilityLabel="Reemplazar por archivo PDF"
                      >
                        <Ionicons name="document-outline" size={15} color={THEME_COLORS.platinum} />
                        <Text className="text-platinum font-montserrat-medium text-xs ml-1">
                          PDF
                        </Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        onPress={handleDelete}
                        disabled={deleteDocument.isPending}
                        activeOpacity={0.75}
                        className="flex-row items-center py-2 px-3 rounded-xl bg-danger/10 border border-danger/35"
                        accessibilityRole="button"
                        accessibilityLabel="Eliminar archivo"
                      >
                        {deleteDocument.isPending ? (
                          <ActivityIndicator size="small" color={THEME_COLORS.danger} />
                        ) : (
                          <Ionicons name="trash-outline" size={16} color={THEME_COLORS.danger} />
                        )}
                      </TouchableOpacity>
                    </View>
                  </View>
                </View>
              ) : (
                <View
                  style={ELEVATED_CARD_SHADOW}
                  className="rounded-[24px] p-4 bg-[#100F16] border border-white/10"
                >
                  <TouchableOpacity
                    onPress={() => triggerSourceAction('camera')}
                    activeOpacity={0.9}
                    style={PILL_BUTTON_SHADOW}
                    className="w-full h-14 rounded-full bg-[#DFBE73] items-center justify-center"
                    accessibilityRole="button"
                    accessibilityLabel="Escanear documento con cámara"
                  >
                    <Text className="text-[#08080A] font-montserrat-bold text-[15px]">
                      Escanear con cámara
                    </Text>
                  </TouchableOpacity>

                  <View className="flex-row gap-2.5 mt-3">
                    <TouchableOpacity
                      onPress={() => triggerSourceAction('gallery')}
                      activeOpacity={0.8}
                      style={PILL_BUTTON_SHADOW}
                      className="flex-1 h-12 rounded-full bg-[#21202B] border border-white/10 items-center justify-center"
                      accessibilityRole="button"
                      accessibilityLabel="Elegir imagen desde galería"
                    >
                      <Text className="text-platinum font-montserrat-bold text-[13px]">
                        Galería
                      </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      onPress={() => triggerSourceAction('pdf')}
                      activeOpacity={0.8}
                      style={PILL_BUTTON_SHADOW}
                      className="flex-1 h-12 rounded-full bg-[#21202B] border border-white/10 items-center justify-center"
                      accessibilityRole="button"
                      accessibilityLabel="Adjuntar archivo PDF"
                    >
                      <Text className="text-platinum font-montserrat-bold text-[13px]">
                        Subir PDF
                      </Text>
                    </TouchableOpacity>
                  </View>

                  {catalog.acceptsPdfRecommended && (
                    <Text className="text-ash font-montserrat text-xs text-center mt-3.5">
                      Si ya tenés el PDF oficial, adjuntalo directo.
                    </Text>
                  )}
                </View>
              )}

              {/* Banner retake_required (mala calidad o documento equivocado) */}
              {retakeInfo && !isAnalyzingOrUploading && (
                <View className="mt-3.5 rounded-3xl p-4 bg-[#261216] border border-danger/50">
                  <View className="flex-row items-start">
                    <View className="w-9 h-9 rounded-xl bg-danger/20 items-center justify-center mr-3">
                      <Ionicons name="warning-outline" size={20} color={THEME_COLORS.danger} />
                    </View>
                    <View className="flex-1">
                      <Text className="text-danger font-montserrat-bold text-sm">
                        Necesitamos otra foto
                      </Text>
                      <Text className="text-platinum/90 font-montserrat text-xs leading-5 mt-1">
                        {retakeInfo.userFeedback ||
                          'La imagen no se pudo leer con claridad o no corresponde al documento esperado.'}
                      </Text>
                    </View>
                  </View>

                  {retakeInfo.qualityIssues.length > 0 && (
                    <View className="flex-row flex-wrap gap-1.5 mt-3">
                      {retakeInfo.qualityIssues.map((issue) => (
                        <View
                          key={issue}
                          className="px-2.5 py-1 rounded-full bg-danger/15 border border-danger/35"
                        >
                          <Text className="text-danger font-montserrat-semibold text-[11px]">
                            {QUALITY_ISSUE_LABELS[issue] || issue}
                          </Text>
                        </View>
                      ))}
                    </View>
                  )}

                  <View className="flex-row gap-2.5 mt-4">
                    <TouchableOpacity
                      onPress={() => setIsScannerOpen(true)}
                      activeOpacity={0.85}
                      className="flex-1 h-11 rounded-full bg-gold items-center justify-center flex-row px-3"
                      accessibilityRole="button"
                      accessibilityLabel="Volver a tomar foto del documento"
                    >
                      <Ionicons name="camera-outline" size={16} color={THEME_COLORS.obsidian} />
                      <Text className="text-obsidian font-montserrat-bold text-xs ml-1.5">
                        Volver a tomar foto
                      </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      onPress={() => void handlePickFromGallery()}
                      activeOpacity={0.85}
                      className="h-11 rounded-full bg-field border border-white/15 items-center justify-center flex-row px-3.5"
                      accessibilityRole="button"
                      accessibilityLabel="Elegir otro archivo de la galería"
                    >
                      <Ionicons name="images-outline" size={15} color={THEME_COLORS.platinum} />
                      <Text className="text-platinum font-montserrat-semibold text-xs ml-1.5">
                        Otro archivo
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>
              )}

              {/* Aviso sutil no bloqueante si la IA no estuvo disponible */}
              {isAiUnavailableNotice && !isAnalyzingOrUploading && (
                <View className="mt-3 rounded-2xl p-3.5 bg-[#1B1A22] border border-white/10 flex-row items-start">
                  <Ionicons
                    name="information-circle-outline"
                    size={18}
                    color={THEME_COLORS.ash}
                    style={{ marginTop: 1, marginRight: 8 }}
                  />
                  <Text className="text-ash font-montserrat text-xs flex-1 leading-4">
                    {activeAiAnalysis?.userFeedback ||
                      'No pudimos leer el documento automáticamente. Tu archivo se subió bien: completá los datos manualmente para continuar.'}
                  </Text>
                </View>
              )}

              {/* Error de red/subida */}
              {(hasUploadError || uploadErrorText) && !isAnalyzingOrUploading && !retakeInfo && (
                <View className="mt-3 rounded-2xl p-3.5 bg-danger/10 border border-danger/35 flex-row items-center justify-between">
                  <View className="flex-row items-center flex-1 pr-3">
                    <Ionicons name="alert-circle" size={18} color={THEME_COLORS.danger} />
                    <Text className="text-danger font-montserrat text-xs ml-2 flex-1 leading-4">
                      {uploadErrorText || 'Falló la subida del documento. Reintentá.'}
                    </Text>
                  </View>
                  <TouchableOpacity
                    onPress={handleRetryUpload}
                    activeOpacity={0.75}
                    className="px-3 py-2 rounded-xl bg-danger/20 border border-danger/40"
                    accessibilityRole="button"
                    accessibilityLabel="Reintentar subida"
                  >
                    <Text className="text-platinum font-montserrat-semibold text-xs">
                      Reintentar
                    </Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>

            {/* Alertas tempranas de negocio detectadas por la IA */}
            {aiDiscrepancies.length > 0 && !isAnalyzingOrUploading && (
              <View
                className={`mb-5 rounded-3xl p-4 border ${
                  isBlockedByDiscrepancy
                    ? 'bg-[#261216] border-danger/50'
                    : 'bg-[#261D0D] border-warning/45'
                }`}
              >
                <View className="flex-row items-center mb-2">
                  <Ionicons
                    name={isBlockedByDiscrepancy ? 'warning-outline' : 'alert-circle'}
                    size={18}
                    color={isBlockedByDiscrepancy ? THEME_COLORS.danger : THEME_COLORS.warning}
                  />
                  <Text
                    className={`font-montserrat-bold text-xs uppercase tracking-wider ml-2 flex-1 ${
                      isBlockedByDiscrepancy ? 'text-danger' : 'text-warning'
                    }`}
                  >
                    {isBlockedByDiscrepancy
                      ? 'Documento no acorde · Subí uno válido'
                      : 'Atención · Revisá antes de enviar'}
                  </Text>
                </View>
                <View className="gap-1.5">
                  {aiDiscrepancies.map((item, idx) => (
                    <Text
                      key={`${item.code}-${idx}`}
                      className="text-platinum/90 font-montserrat text-xs leading-4"
                    >
                      • {item.message}
                    </Text>
                  ))}
                </View>
                {isBlockedByDiscrepancy && (
                  <View className="flex-row gap-2.5 mt-4">
                    <TouchableOpacity
                      onPress={() => setIsScannerOpen(true)}
                      activeOpacity={0.85}
                      className="flex-1 h-11 rounded-full bg-gold items-center justify-center flex-row px-3"
                      accessibilityRole="button"
                      accessibilityLabel="Volver a tomar foto del documento"
                    >
                      <Ionicons name="camera-outline" size={16} color={THEME_COLORS.obsidian} />
                      <Text className="text-obsidian font-montserrat-bold text-xs ml-1.5">
                        Volver a tomar foto
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => void handlePickFromGallery()}
                      activeOpacity={0.85}
                      className="h-11 rounded-full bg-field border border-white/15 items-center justify-center flex-row px-3.5"
                      accessibilityRole="button"
                      accessibilityLabel="Elegir otro archivo de la galería"
                    >
                      <Ionicons name="images-outline" size={15} color={THEME_COLORS.platinum} />
                      <Text className="text-platinum font-montserrat-semibold text-xs ml-1.5">
                        Otro archivo
                      </Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>
            )}

            {/* Paso 2: Fechas y datos del documento (y datos técnicos del auto cuando es Título) */}
            <View className="mb-4">
              <Text className="text-ash font-montserrat-semibold text-[11px] uppercase tracking-[1.4px] mb-2">
                {isVehicleTitleOnboarding
                  ? '2 · DATOS DEL VEHÍCULO Y TÍTULO'
                  : '2 · VIGENCIA Y DATOS'}
              </Text>

              {wasAutoFilledByAi || activeAiAnalysis?.status === 'analyzed' ? (
                <View className="flex-row items-center py-2 mb-3">
                  <GeminiSparkIcon size={16} tone="gemini" />
                  <Text className="text-[#8AB4F8] font-montserrat-semibold text-xs ml-2 flex-1 leading-4">
                    Completado con IA — verificá que los datos sean correctos (podés editarlos).
                  </Text>
                </View>
              ) : (
                <Text className="text-ash font-montserrat text-xs mb-3.5 leading-4">
                  {isVehicleTitleOnboarding
                    ? 'Al subir el Título se completan solos, o podés cargarlos a mano.'
                    : 'Copiá las fechas exactamente como figuran en tu documento.'}
                </Text>
              )}

              {isVehicleTitleOnboarding && (
                <View className="mb-4">
                  <View className="flex-row gap-3 mb-3.5">
                    <View className="flex-1">
                      <Text className="text-platinum font-montserrat-bold text-sm mb-2">
                        Patente *
                      </Text>
                      <TextInput
                        placeholder="AB 123 CD"
                        placeholderTextColor={THEME_COLORS.ash}
                        value={vehiclePlate}
                        autoCapitalize="characters"
                        onChangeText={(val) => {
                          const formatted = formatArgentinePlate(val);
                          setVehiclePlate(formatted);
                          patchVehicleData({ plate: formatted });
                        }}
                        className="h-[52px] bg-[#0D0C12] text-platinum font-montserrat text-base px-4 rounded-2xl border border-white/10"
                        style={{
                          paddingVertical: 0,
                          textAlignVertical: 'center',
                          includeFontPadding: false,
                        }}
                      />
                    </View>
                    <View className="flex-1">
                      <Select
                        label="Año *"
                        placeholder="Elegir"
                        title="Año de fabricación"
                        options={VEHICLE_YEAR_OPTIONS}
                        value={vehicleYear}
                        onSelect={(val) => {
                          const numericYear = Number(val);
                          setVehicleYear(numericYear);
                          patchVehicleData({ year: numericYear });
                        }}
                      />
                    </View>
                  </View>

                  <View className="mb-3.5">
                    <Text className="text-platinum font-montserrat-bold text-sm mb-2">
                      Número de chasis (VIN) *
                    </Text>
                    <TextInput
                      placeholder="17 caracteres alfanuméricos"
                      placeholderTextColor={THEME_COLORS.ash}
                      value={vehicleChassis}
                      autoCapitalize="characters"
                      onChangeText={(val) => {
                        const upper = val.toUpperCase();
                        setVehicleChassis(upper);
                        patchVehicleData({ chassisNumber: upper });
                      }}
                      className="h-[52px] bg-[#0D0C12] text-platinum font-montserrat text-base px-4 rounded-2xl border border-white/10"
                      style={{
                        paddingVertical: 0,
                        textAlignVertical: 'center',
                        includeFontPadding: false,
                      }}
                    />
                  </View>

                  <View className="mb-1">
                    <Text className="text-platinum font-montserrat-bold text-sm mb-2">
                      Número de motor *
                    </Text>
                    <TextInput
                      placeholder="Número grabado en el motor"
                      placeholderTextColor={THEME_COLORS.ash}
                      value={vehicleEngine}
                      autoCapitalize="characters"
                      onChangeText={(val) => {
                        const upper = val.toUpperCase();
                        setVehicleEngine(upper);
                        patchVehicleData({ engineNumber: upper });
                      }}
                      className="h-[52px] bg-[#0D0C12] text-platinum font-montserrat text-base px-4 rounded-2xl border border-white/10"
                      style={{
                        paddingVertical: 0,
                        textAlignVertical: 'center',
                        includeFontPadding: false,
                      }}
                    />
                  </View>
                </View>
              )}

              <View>
                {catalog.requiresDates && (
                  <>
                    <View className="flex-row gap-3">
                      <View className="flex-1">
                        <DatePickerInput
                          label="Emisión *"
                          placeholder="Elegir fecha"
                          value={issuedAt}
                          containerClassName="mb-4"
                          minYear={2015}
                          maxYear={new Date().getFullYear()}
                          title="Fecha de emisión"
                          onChangeDate={(dateStr) => {
                            setIssuedAt(dateStr);
                            persistMetadata({
                              documentNumber: docNumber,
                              issuedAt: dateStr,
                              expiresAt,
                            });
                          }}
                        />
                      </View>
                      <View className="flex-1">
                        <DatePickerInput
                          label="Vencimiento *"
                          placeholder="Elegir fecha"
                          value={expiresAt}
                          containerClassName="mb-4"
                          minYear={new Date().getFullYear()}
                          maxYear={new Date().getFullYear() + 15}
                          title="Fecha de vencimiento"
                          onChangeDate={(dateStr) => {
                            setExpiresAt(dateStr);
                            persistMetadata({
                              documentNumber: docNumber,
                              issuedAt,
                              expiresAt: dateStr,
                            });
                          }}
                        />
                      </View>
                    </View>

                    {dateRangeError && (
                      <View className="flex-row items-center mb-3 -mt-1">
                        <Ionicons name="alert-circle-outline" size={14} color={THEME_COLORS.danger} />
                        <Text className="text-danger font-montserrat text-xs ml-1.5 flex-1">
                          {dateRangeError}
                        </Text>
                      </View>
                    )}
                  </>
                )}

                <View>
                  <Text className="text-platinum font-montserrat-bold text-base mb-2">
                    {catalog.docNumberLabel}
                    {catalog.requiresDocumentNumber ? ' *' : ''}
                  </Text>
                  <TextInput
                    placeholder={catalog.docNumberPlaceholder}
                    placeholderTextColor={THEME_COLORS.ash}
                    value={docNumber}
                    autoCapitalize="characters"
                    returnKeyType="done"
                    onChangeText={(val) => {
                      setDocNumber(val);
                      persistMetadata({
                        documentNumber: val,
                        issuedAt,
                        expiresAt,
                      });
                    }}
                    className="h-[52px] bg-field text-platinum font-montserrat text-base px-4 rounded-2xl border border-charcoal"
                    style={{
                      paddingVertical: 0,
                      textAlignVertical: 'center',
                      includeFontPadding: false,
                    }}
                  />
                </View>
              </View>
            </View>
          </ScrollView>

          {/* Sticky Footer */}
          <View
            className="px-5 pt-3 border-t border-white/10 bg-[#14131A]"
            style={{ paddingBottom: Math.max(insets.bottom, 16) }}
          >
            {missingReason && (
              <Text className="text-ash font-montserrat text-xs text-center mb-2.5">
                {missingReason}
              </Text>
            )}
            <TouchableOpacity
              disabled={!isReadyToSave}
              activeOpacity={0.9}
              onPress={() => void handleSaveAndClose()}
              className={`w-full h-14 rounded-full items-center justify-center border ${
                isReadyToSave
                  ? 'bg-[#DFBE73] border-[#DFBE73]'
                  : 'bg-[#1D1C24] border-white/10'
              }`}
              accessibilityRole="button"
              accessibilityLabel={isRenewal ? 'Enviar documento renovado' : 'Guardar documento'}
            >
              {isRenewalSubmitting ? (
                <ActivityIndicator color={THEME_COLORS.obsidian} />
              ) : (
                <Text
                  className={`font-montserrat-bold text-[15px] ${
                    isReadyToSave ? 'text-[#08080A]' : 'text-ash'
                  }`}
                >
                  {isReadyToSave
                    ? isRenewal
                      ? 'Enviar documento a revisión'
                      : 'Guardar y continuar'
                    : 'Completá los pasos para guardar'}
                </Text>
              )}
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
        {visible && <TopNotificationBanner isModalHost />}
      </GestureHandlerRootView>

      {/* Acuerdo y transparencia sobre lectura con IA */}
      <AiDocumentConsentModal
        visible={isAiConsentOpen}
        isSaving={isSavingAiConsent}
        onClose={() => setIsAiConsentOpen(false)}
        onAccept={async () => {
          await acceptAiConsent();
          setIsAiConsentOpen(false);
        }}
        onDecline={async () => {
          await declineAiConsent();
          setIsAiConsentOpen(false);
        }}
      />

      {/* Visor de imagen pantalla completa */}
      <Modal
        visible={isViewerOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setIsViewerOpen(false)}
      >
        <View className="flex-1 bg-obsidian/95 justify-between">
          <View
            className="px-5 pb-4 flex-row items-center justify-between border-b border-charcoal"
            style={{ paddingTop: Math.max(insets.top, 20) }}
          >
            <Text className="text-platinum font-display text-lg flex-1 pr-3" numberOfLines={1}>
              {catalog.label}
            </Text>
            <CircleIconButton
              icon="close"
              onPress={() => setIsViewerOpen(false)}
              accessibilityLabel="Cerrar vista previa"
            />
          </View>

          <View className="flex-1 p-4 items-center justify-center">
            {previewUri && (
              <Image
                source={{ uri: previewUri }}
                style={{ width: '100%', height: '100%' }}
                contentFit="contain"
                transition={200}
              />
            )}
          </View>

          <View
            className="px-5 pt-3 border-t border-charcoal"
            style={{ paddingBottom: Math.max(insets.bottom, 20) }}
          >
            <Button
              label="Cerrar vista previa"
              variant="primary"
              onPress={() => setIsViewerOpen(false)}
            />
          </View>
        </View>
      </Modal>

      {/* Escáner guiado de cámara */}
      <DocumentScannerModal
        visible={isScannerOpen}
        docType={type}
        stepIndex={stepIndex}
        totalSteps={totalSteps}
        onClose={() => setIsScannerOpen(false)}
        onPhotoCaptured={(uri, mimeType) => {
          void handleUpload(uri, mimeType);
        }}
        onPickFromGallery={() => {
          setIsScannerOpen(false);
          setTimeout(() => {
            void handlePickFromGallery();
          }, 350);
        }}
      />
    </Modal>
  );
};
