import React, { useEffect, useState } from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  ScrollView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { showBannerNotification } from '../../notifications/store/useBannerNotificationStore';
import { useDriverStatusStore } from '../../driver/store/useDriverStatusStore';
import { DriverDocumentItem } from '@/core/driver/interface/driverStatus.interface';
import {
  formatShortArDate,
  isGracePeriodActive,
} from '@/core/driver/utils/documentCompliance.utils';
import { SkeletonBox } from '../ui/SkeletonBox';
import { Button } from '../ui/Button';
import { CircleIconButton } from '../ui/CircleIconButton';
import { GeminiSparkIcon } from '../ui/GeminiSparkIcon';
import { MineralSurface } from '../ui/MineralSurface';
import { StatusPill } from '../ui/StatusPill';
import { DocumentType } from '../../onboarding/store/useOnboardingStore';
import {
  DocumentUploadModal,
  RenewalDocumentConfirmPayload,
} from '../../onboarding/components/DocumentUploadModal';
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

const normalizeDocumentType = (rawType: string): DocumentType => {
  if (rawType === 'driver_license') return 'license_d1';
  const validTypes: DocumentType[] = [
    'dni',
    'license_d1',
    'insurance_policy',
    'criminal_record_national',
    'criminal_record_provincial',
    'sex_offenses_registry',
    'vehicle_title',
    'itv',
  ];
  return validTypes.includes(rawType as DocumentType) ? (rawType as DocumentType) : 'dni';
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

  useEffect(() => {
    if (visible) {
      void fetchDocuments();
    }
  }, [visible, fetchDocuments]);

  const handleStartRenewal = (doc: DriverDocumentItem) => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setSelectedDoc(doc);
  };

  const handleRenewalConfirm = async (payload: RenewalDocumentConfirmPayload) => {
    if (!selectedDoc) return;

    await transferApi.patch(`/driver/documents/${selectedDoc.id}/retry`, {
      filePath: payload.filePath,
      ...(payload.documentNumber ? { documentNumber: payload.documentNumber } : {}),
      ...(payload.issuedAt ? { issuedAt: payload.issuedAt } : {}),
      ...(payload.expiresAt ? { expiresAt: payload.expiresAt } : {}),
    });

    showBannerNotification({
      type: 'success',
      title: 'Documento enviado a revisión',
      message: 'Te avisaremos apenas sea validado.',
    });

    await fetchDocuments();
    await fetchStatus();
  };

  const renderStatusBadge = (status: DriverDocumentItem['status'], days?: number | null) => {
    switch (status) {
      case 'valid':
        return (
          <StatusPill
            label="Vigente"
            variant="emerald"
            icon={<Ionicons name="checkmark-circle" size={13} color={THEME_COLORS.success} />}
            className="px-2.5 py-0.5"
          />
        );
      case 'expiring_soon':
        return (
          <StatusPill
            label={
              days !== null && days !== undefined
                ? `Vence en ${days} día${days === 1 ? '' : 's'}`
                : 'Vence pronto'
            }
            variant="amber"
            icon={<Ionicons name="time-outline" size={13} color={THEME_COLORS.warning} />}
            className="px-2.5 py-0.5"
          />
        );
      case 'grace_period':
        return (
          <StatusPill
            label="Prórroga"
            variant="amber"
            icon={<Ionicons name="shield-checkmark-outline" size={13} color={THEME_COLORS.warning} />}
            className="px-2.5 py-0.5"
          />
        );
      case 'expired':
        return (
          <StatusPill
            label="Vencido"
            variant="garnet"
            icon={<Ionicons name="alert-circle" size={13} color={THEME_COLORS.danger} />}
            className="px-2.5 py-0.5"
          />
        );
      case 'pending_review':
        return (
          <StatusPill
            label="En revisión"
            variant="rhodium"
            icon={<Ionicons name="hourglass-outline" size={13} color={THEME_COLORS.gold} />}
            className="px-2.5 py-0.5"
          />
        );
      case 'rejected':
        return (
          <StatusPill
            label="Rechazado"
            variant="garnet"
            icon={<Ionicons name="close-circle" size={13} color={THEME_COLORS.danger} />}
            className="px-2.5 py-0.5"
          />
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
          <MineralSurface
            tone="sheet"
            accent="gold"
            className="w-full rounded-t-[32px] px-5 pt-3 pb-6 max-h-[90%]"
          >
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
                accessibilityLabel="Cerrar documentación"
                onPress={onClose}
              />
            </View>

            {/* Summary Row */}
            {!isLoading && documents.length > 0 && (
              <View className="flex-row items-center justify-between mb-3.5 px-0.5">
                <Text
                  className="text-ash font-montserrat-semibold text-[11px] uppercase tracking-[1.2px]"
                  style={{ fontVariant: ['tabular-nums'] }}
                >
                  {documents.length} {documents.length === 1 ? 'DOCUMENTO' : 'DOCUMENTOS'}
                </Text>
                <StatusPill
                  label={hasIssues ? 'Requiere atención' : 'Todo al día'}
                  variant={hasIssues ? 'amber' : 'emerald'}
                  className="px-2.5 py-0.5"
                />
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
                  <MineralSurface
                    tone="surface"
                    accent="rhodium"
                    className="py-10 items-center justify-center px-4 rounded-2xl"
                  >
                    <Ionicons name="checkmark-done-circle" size={42} color={THEME_COLORS.success} />
                    <Text className="text-platinum font-montserrat-bold text-sm mt-3 text-center">
                      Todos tus documentos están al día
                    </Text>
                    <Text className="text-ash font-montserrat text-xs mt-1 text-center">
                      No tenés documentos pendientes ni vencidos en este período.
                    </Text>
                  </MineralSurface>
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
                      <MineralSurface
                        key={doc.id}
                        tone="surface"
                        accent={isHighlighted ? 'gold' : 'rhodium'}
                        className={`px-4 py-4 rounded-2xl mb-3 ${
                          isHighlighted ? 'border-gold' : ''
                        }`}
                      >
                        <View className="flex-row items-center justify-between">
                          <View className="flex-1 mr-3">
                            <Text className="text-platinum font-montserrat-bold text-[15px] leading-5">
                              {label}
                            </Text>
                            {doc.expiresAt && (
                              <Text
                                className="text-ash font-montserrat text-xs mt-1"
                                style={{ fontVariant: ['tabular-nums'] }}
                              >
                                Vence el {formatShortArDate(doc.expiresAt)}
                              </Text>
                            )}
                            {hasActiveGrace && graceDeadline ? (
                              <Text
                                className="text-warning font-montserrat-semibold text-xs mt-0.5"
                                style={{ fontVariant: ['tabular-nums'] }}
                              >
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
                          <View className="bg-warning-surface border border-warning/35 rounded-xl p-2.5 mt-3 flex-row items-start">
                            <Ionicons
                              name="information-circle"
                              size={15}
                              color={THEME_COLORS.warning}
                              style={{ marginRight: 6, marginTop: 1 }}
                            />
                            <Text
                              className="text-platinum/85 font-montserrat text-[11px] leading-4 flex-1"
                              style={{ fontVariant: ['tabular-nums'] }}
                            >
                              {graceDeadline
                                ? `Podés seguir trabajando con normalidad. Recordá subir la renovación antes del ${graceDeadline}.`
                                : 'Podés seguir trabajando con normalidad. Recordá subir la renovación antes de que venza tu prórroga.'}
                            </Text>
                          </View>
                        )}

                        {doc.rejectionReason && (
                          <View className="bg-danger-surface border border-danger/35 rounded-xl p-2.5 mt-3">
                            <Text className="text-danger font-montserrat text-[11px]">
                              Motivo: {doc.rejectionReason}
                            </Text>
                          </View>
                        )}

                        {canRenew && (
                          <TouchableOpacity
                            activeOpacity={0.8}
                            onPress={() => handleStartRenewal(doc)}
                            className="h-11 mt-3 bg-warning-surface border border-gold/50 rounded-full items-center justify-center flex-row"
                          >
                            <GeminiSparkIcon size={15} />
                            <Text className="text-gold font-montserrat-bold text-xs uppercase tracking-wider ml-2">
                              {doc.status === 'rejected'
                                ? 'Reintentar con IA'
                                : 'Renovar ahora'}
                            </Text>
                          </TouchableOpacity>
                        )}
                      </MineralSurface>
                    );
                  })
                )}
              </ScrollView>
            )}

            {/* Footer close */}
            <View className="pt-1">
              <Button label="Cerrar" onPress={onClose} />
            </View>
          </MineralSurface>
        </View>
      </Modal>

      {/* Modal unificado de carga y análisis con IA para renovación */}
      {selectedDoc && (
        <DocumentUploadModal
          key={selectedDoc.id}
          visible={true}
          mode="renewal"
          type={normalizeDocumentType(selectedDoc.documentType)}
          stepIndex={1}
          totalSteps={1}
          initialRenewalMetadata={{
            issuedAt: toYyyyMmDd(selectedDoc.issuedAt) || null,
            expiresAt: toYyyyMmDd(selectedDoc.expiresAt) || null,
            rejectionReason: selectedDoc.rejectionReason ?? null,
          }}
          onClose={() => setSelectedDoc(null)}
          onRenewalConfirm={handleRenewalConfirm}
        />
      )}
    </>
  );
};
