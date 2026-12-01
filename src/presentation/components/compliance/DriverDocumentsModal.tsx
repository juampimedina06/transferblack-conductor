import React, { useEffect, useState } from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useDriverStatusStore } from '../../driver/store/useDriverStatusStore';
import { DriverDocumentItem } from '@/core/driver/interface/driverStatus.interface';
import {
  formatShortArDate,
  isGracePeriodActive,
} from '@/core/driver/utils/documentCompliance.utils';
import { DocumentScannerModal } from '../ui/DocumentScannerModal';
import { SkeletonBox } from '../ui/SkeletonBox';
import { DatePickerInput } from '../ui/DatePickerInput';
import { Button } from '../ui/Button';
import { CircleIconButton } from '../ui/CircleIconButton';
import { DocumentType } from '../../onboarding/store/useOnboardingStore';
import { OnboardingService } from '../../onboarding/services/onboarding.service';
import { transferApi } from '@/core/api/transferApi';
import { THEME_COLORS } from '@/core/constants/theme';

interface DriverDocumentsModalProps {
  visible: boolean;
  onClose: () => void;
  initialSelectedDocType?: string | null;
}

const DOCUMENT_LABELS: Record<string, string> = {
  dni: 'DNI (Frente y Dorso)',
  license_d1: 'Licencia Nacional de Conducir (D1)',
  driver_license: 'Licencia Nacional de Conducir',
  insurance_policy: 'Póliza de Seguro Automotor',
  criminal_record_national: 'Antecedentes Penales (Nacionales)',
  criminal_record_provincial: 'Antecedentes Penales (Provinciales)',
  sex_offenses_registry: 'Registro de Ofensores Sexuales',
  vehicle_title: 'Título de Propiedad Automotor',
  itv: 'Inspección Técnica Vehicular (ITV / RTO)',
};

const toYyyyMmDd = (dateStr?: string | null): string => {
  if (!dateStr) return '';
  return dateStr.includes('T') ? dateStr.split('T')[0] : dateStr;
};

export const DriverDocumentsModal: React.FC<DriverDocumentsModalProps> = ({
  visible,
  onClose,
  initialSelectedDocType,
}) => {
  const documents = useDriverStatusStore((state) => state.documents);
  const isLoading = useDriverStatusStore((state) => state.isLoading);
  const fetchDocuments = useDriverStatusStore((state) => state.fetchDocuments);
  const fetchStatus = useDriverStatusStore((state) => state.fetchStatus);

  const [selectedDoc, setSelectedDoc] = useState<DriverDocumentItem | null>(null);
  const [isScannerOpen, setIsScannerOpen] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [renewalDates, setRenewalDates] = useState<
    Record<string, { issuedAt: string; expiresAt: string }>
  >({});

  useEffect(() => {
    if (visible) {
      void fetchDocuments();
    }
  }, [visible, fetchDocuments]);

  const handleStartRenewal = (doc: DriverDocumentItem) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const dates = renewalDates[doc.id] || {
      issuedAt: toYyyyMmDd(doc.issuedAt),
      expiresAt: toYyyyMmDd(doc.expiresAt),
    };
    setRenewalDates((prev) => ({ ...prev, [doc.id]: dates }));
    setSelectedDoc(doc);
    setIsScannerOpen(true);
  };

  const handlePhotoCaptured = async (uri: string, mimeType: string) => {
    if (!selectedDoc) return;
    setIsScannerOpen(false);
    setIsUploading(true);

    try {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      // Subir archivo al backend
      const uploadRes = await OnboardingService.uploadDocument(
        uri,
        mimeType,
        selectedDoc.documentType as DocumentType
      );

      const dates = renewalDates[selectedDoc.id];
      const issuedAt = toYyyyMmDd(dates?.issuedAt || selectedDoc.issuedAt) || undefined;
      const expiresAt = toYyyyMmDd(dates?.expiresAt || selectedDoc.expiresAt) || undefined;

      // Actualizar documento para revisión
      try {
        await transferApi.patch(`/driver/documents/${selectedDoc.id}/retry`, {
          filePath: uploadRes.filePath,
          ...(issuedAt ? { issuedAt } : {}),
          ...(expiresAt ? { expiresAt } : {}),
        });
      } catch {
        // Fallback a POST /driver/documents
        await transferApi.post('/driver/documents', {
          id: selectedDoc.id,
          documentType: selectedDoc.documentType,
          filePath: uploadRes.filePath,
          ...(issuedAt ? { issuedAt } : {}),
          ...(expiresAt ? { expiresAt } : {}),
        });
      }

      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      Alert.alert(
        'Documento enviado',
        'El documento fue subido exitosamente y se encuentra en proceso de validación.'
      );

      await fetchDocuments();
      await fetchStatus();
    } catch (error: any) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      Alert.alert('Error al subir', error?.message || 'No se pudo subir el archivo.');
    } finally {
      setIsUploading(false);
      setSelectedDoc(null);
    }
  };

  const renderStatusBadge = (status: DriverDocumentItem['status'], days?: number | null) => {
    switch (status) {
      case 'valid':
        return (
          <View className="flex-row items-center">
            <View className="w-4 h-4 rounded-full bg-success/20 items-center justify-center mr-1.5">
              <View className="w-2 h-2 rounded-full bg-success" />
            </View>
            <Text className="text-platinum font-montserrat-semibold text-xs">
              Vigente
            </Text>
          </View>
        );
      case 'expiring_soon':
        return (
          <View className="flex-row items-center bg-[#261E0F] border border-gold/40 px-2.5 py-1 rounded-full">
            <View className="w-2 h-2 rounded-full bg-gold mr-1.5" />
            <Text className="text-gold font-montserrat-semibold text-[11px]">
              {days !== null && days !== undefined
                ? `Vence en ${days} día${days === 1 ? '' : 's'}`
                : 'Vence pronto'}
            </Text>
          </View>
        );
      case 'grace_period':
        return (
          <View className="flex-row items-center bg-sky-500/15 border border-sky-400/35 px-2.5 py-1 rounded-full">
            <View className="w-2 h-2 rounded-full bg-sky-400 mr-1.5" />
            <Text className="text-sky-300 font-montserrat-semibold text-[11px]">
              Prórroga
            </Text>
          </View>
        );
      case 'expired':
        return (
          <View className="flex-row items-center bg-[#291216] border border-danger/40 px-2.5 py-1 rounded-full">
            <View className="w-2 h-2 rounded-full bg-danger mr-1.5" />
            <Text className="text-danger font-montserrat-semibold text-[11px]">
              Vencido
            </Text>
          </View>
        );
      case 'pending_review':
        return (
          <View className="flex-row items-center bg-blue-500/15 border border-blue-400/35 px-2.5 py-1 rounded-full">
            <View className="w-2 h-2 rounded-full bg-blue-400 mr-1.5" />
            <Text className="text-blue-300 font-montserrat-semibold text-[11px]">
              En revisión
            </Text>
          </View>
        );
      case 'rejected':
        return (
          <View className="flex-row items-center bg-[#291216] border border-danger/40 px-2.5 py-1 rounded-full">
            <View className="w-2 h-2 rounded-full bg-danger mr-1.5" />
            <Text className="text-danger font-montserrat-semibold text-[11px]">
              Rechazado
            </Text>
          </View>
        );
      default:
        return null;
    }
  };

  const hasIssues = documents.some(
    (doc) =>
      doc.status === 'expired' ||
      doc.status === 'rejected' ||
      doc.status === 'expiring_soon' ||
      doc.status === 'grace_period'
  );

  return (
    <>
      <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
        <View className="flex-1 bg-black/80 justify-end">
          <View className="w-full bg-surface rounded-t-[32px] px-5 pt-3 pb-6 max-h-[90%] border-t border-charcoal shadow-2xl">
            {/* Grabber handle */}
            <View className="w-12 h-1 rounded-full bg-charcoal self-center mb-5" />

            {/* Header */}
            <View className="flex-row items-center justify-between mb-5">
              <View className="flex-row items-center flex-1 mr-3">
                <View className="w-12 h-12 rounded-2xl bg-field border border-charcoal items-center justify-center mr-3.5">
                  <Ionicons name="document-text-outline" size={22} color={THEME_COLORS.gold} />
                </View>
                <View className="flex-1">
                  <Text className="text-platinum font-display text-xl leading-6">
                    Documentación semestral
                  </Text>
                  <Text className="text-ash font-montserrat text-xs mt-1">
                    Estado de habilitación y vigencia
                  </Text>
                </View>
              </View>
              <CircleIconButton
                icon="close"
                disabled={isUploading}
                accessibilityLabel="Cerrar documentación"
                onPress={onClose}
              />
            </View>

            {/* Summary Row */}
            {!isLoading && documents.length > 0 && (
              <View className="flex-row items-center justify-between mb-3.5 px-0.5">
                <Text className="text-ash font-montserrat-semibold text-[11px] uppercase tracking-[1.2px]">
                  {documents.length} {documents.length === 1 ? 'DOCUMENTO' : 'DOCUMENTOS'}
                </Text>
                <View className="flex-row items-center">
                  <View
                    className={`w-4 h-4 rounded-full items-center justify-center mr-1.5 ${
                      hasIssues ? 'bg-gold/20' : 'bg-success/20'
                    }`}
                  >
                    <View
                      className={`w-2 h-2 rounded-full ${
                        hasIssues ? 'bg-gold' : 'bg-success'
                      }`}
                    />
                  </View>
                  <Text className="text-platinum font-montserrat-semibold text-xs">
                    {hasIssues ? 'Requiere atención' : 'Todo al día'}
                  </Text>
                </View>
              </View>
            )}

            {/* List */}
            {isLoading ? (
              <View className="py-2 mb-4 gap-3">
                {[1, 2, 3, 4].map((item) => (
                  <View
                    key={item}
                    className="p-4 rounded-2xl bg-obsidian/70 border border-charcoal"
                  >
                    <View className="flex-row items-center justify-between mb-2">
                      <SkeletonBox className="h-4 w-48 rounded-md" />
                      <SkeletonBox className="h-5 w-16 rounded-full" />
                    </View>
                    <SkeletonBox className="h-3 w-32 rounded-md mt-1" />
                  </View>
                ))}
              </View>
            ) : (
              <ScrollView showsVerticalScrollIndicator={false} className="mb-4">
                {documents.length === 0 ? (
                  <View className="py-10 items-center justify-center px-4 rounded-2xl bg-obsidian/60 border border-charcoal">
                    <Ionicons name="checkmark-done-circle" size={42} color={THEME_COLORS.success} />
                    <Text className="text-platinum font-montserrat-bold text-sm mt-3 text-center">
                      Todos tus documentos están al día
                    </Text>
                    <Text className="text-ash font-montserrat text-xs mt-1 text-center">
                      No tenés documentos pendientes ni vencidos en este período.
                    </Text>
                  </View>
                ) : (
                  documents.map((doc) => {
                    const label = DOCUMENT_LABELS[doc.documentType] || doc.documentType;
                    const hasActiveGrace = isGracePeriodActive(doc);
                    const graceDeadline = formatShortArDate(doc.graceUntil);
                    const effectiveStatus =
                      hasActiveGrace
                        ? 'grace_period'
                        : doc.status === 'grace_period'
                          ? 'expired'
                          : doc.status;
                    const canRenew =
                      effectiveStatus === 'expiring_soon' ||
                      effectiveStatus === 'grace_period' ||
                      effectiveStatus === 'expired' ||
                      effectiveStatus === 'rejected';
                    const isHighlighted =
                      Boolean(initialSelectedDocType) &&
                      doc.documentType === initialSelectedDocType;

                    return (
                      <View
                        key={doc.id}
                        className={`px-4 py-4 rounded-2xl bg-obsidian/70 border mb-3 ${
                          isHighlighted ? 'border-gold' : 'border-charcoal'
                        }`}
                      >
                        <View className="flex-row items-center justify-between">
                          <View className="flex-1 mr-3">
                            <Text className="text-platinum font-montserrat-bold text-[15px] leading-5">
                              {label}
                            </Text>
                            {doc.expiresAt && (
                              <Text className="text-ash font-montserrat text-xs mt-1">
                                Vence el {formatShortArDate(doc.expiresAt)}
                              </Text>
                            )}
                            {hasActiveGrace && graceDeadline ? (
                              <Text className="text-sky-300 font-montserrat-semibold text-xs mt-0.5">
                                Prórroga hasta {graceDeadline}
                                {doc.daysRemaining !== null && doc.daysRemaining !== undefined
                                  ? ` (${doc.daysRemaining} día${doc.daysRemaining === 1 ? '' : 's'})`
                                  : ''}
                              </Text>
                            ) : null}
                          </View>
                          {renderStatusBadge(effectiveStatus, doc.daysUntilExpiry)}
                        </View>

                        {hasActiveGrace && (
                          <View className="bg-sky-500/10 border border-sky-400/25 rounded-xl p-2.5 mt-3 flex-row items-start">
                            <Ionicons
                              name="information-circle"
                              size={15}
                              color="#38BDF8"
                              style={{ marginRight: 6, marginTop: 1 }}
                            />
                            <Text className="text-sky-200 font-montserrat text-[11px] leading-4 flex-1">
                              {graceDeadline
                                ? `Podés seguir trabajando con normalidad. Recordá subir la renovación antes del ${graceDeadline}.`
                                : 'Podés seguir trabajando con normalidad. Recordá subir la renovación antes de que venza tu prórroga.'}
                            </Text>
                          </View>
                        )}

                        {doc.rejectionReason && (
                          <View className="bg-[#291216] border border-danger/35 rounded-xl p-2.5 mt-3">
                            <Text className="text-danger font-montserrat text-[11px]">
                              Motivo: {doc.rejectionReason}
                            </Text>
                          </View>
                        )}

                        {canRenew && (
                          <>
                            <View className="mt-3 mb-2.5 p-3 rounded-2xl border border-charcoal bg-field">
                              <Text className="text-ash font-montserrat text-[11px] mb-2">
                                Fechas del documento (opcional):
                              </Text>
                              <View className="flex-row gap-2">
                                <View className="flex-1">
                                  <DatePickerInput
                                    value={
                                      renewalDates[doc.id]?.issuedAt ?? toYyyyMmDd(doc.issuedAt)
                                    }
                                    onChangeDate={(d) =>
                                      setRenewalDates((prev) => ({
                                        ...prev,
                                        [doc.id]: {
                                          issuedAt: d,
                                          expiresAt:
                                            prev[doc.id]?.expiresAt ?? toYyyyMmDd(doc.expiresAt),
                                        },
                                      }))
                                    }
                                    placeholder="Emisión"
                                    title="Fecha de Emisión"
                                    minYear={2015}
                                    maxYear={new Date().getFullYear()}
                                    containerClassName="mb-0"
                                  />
                                </View>
                                <View className="flex-1">
                                  <DatePickerInput
                                    value={
                                      renewalDates[doc.id]?.expiresAt ?? toYyyyMmDd(doc.expiresAt)
                                    }
                                    onChangeDate={(d) =>
                                      setRenewalDates((prev) => ({
                                        ...prev,
                                        [doc.id]: {
                                          issuedAt:
                                            prev[doc.id]?.issuedAt ?? toYyyyMmDd(doc.issuedAt),
                                          expiresAt: d,
                                        },
                                      }))
                                    }
                                    placeholder="Vencimiento"
                                    title="Fecha de Vencimiento"
                                    minYear={new Date().getFullYear()}
                                    maxYear={new Date().getFullYear() + 15}
                                    containerClassName="mb-0"
                                  />
                                </View>
                              </View>
                            </View>

                            <TouchableOpacity
                              activeOpacity={0.8}
                              onPress={() => handleStartRenewal(doc)}
                              disabled={isUploading}
                              className="h-11 bg-[#241E11] border border-gold/50 rounded-full items-center justify-center flex-row"
                            >
                              <Ionicons name="camera-outline" size={16} color={THEME_COLORS.gold} />
                              <Text className="text-gold font-montserrat-bold text-xs uppercase tracking-wider ml-2">
                                {doc.status === 'rejected'
                                  ? 'Reintentar documento'
                                  : 'Renovar ahora'}
                              </Text>
                            </TouchableOpacity>
                          </>
                        )}
                      </View>
                    );
                  })
                )}
              </ScrollView>
            )}

            {/* Upload indicator */}
            {isUploading && (
              <View className="py-2 flex-row items-center justify-center mb-2">
                <ActivityIndicator color={THEME_COLORS.gold} size="small" />
                <Text className="text-gold font-montserrat-medium text-xs ml-2">
                  Subiendo y procesando nuevo documento...
                </Text>
              </View>
            )}

            {/* Footer close */}
            <View className="pt-1">
              <Button label="Cerrar" onPress={onClose} disabled={isUploading} />
            </View>
          </View>
        </View>
      </Modal>

      {/* Escáner nativo de documentos */}
      {selectedDoc && (
        <DocumentScannerModal
          visible={isScannerOpen}
          docType={selectedDoc.documentType as DocumentType}
          stepIndex={1}
          totalSteps={1}
          onClose={() => {
            setIsScannerOpen(false);
            setSelectedDoc(null);
          }}
          onPhotoCaptured={handlePhotoCaptured}
        />
      )}
    </>
  );
};
