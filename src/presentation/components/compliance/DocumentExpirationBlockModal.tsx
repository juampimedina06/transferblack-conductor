import React, { useState } from 'react';
import { Modal, View, Text, TouchableOpacity, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useDriverStatusStore } from '../../driver/store/useDriverStatusStore';
import { isGracePeriodActive } from '../../../core/driver/utils/documentCompliance.utils';
import { DriverDocumentsModal } from './DriverDocumentsModal';
import { Button } from '../ui/Button';

interface DocumentExpirationBlockModalProps {
  visible: boolean;
  onClose: () => void;
}

const DOCUMENT_LABELS: Record<string, string> = {
  dni: 'DNI',
  license_d1: 'Licencia Nacional de Conducir (D1)',
  driver_license: 'Licencia Nacional de Conducir',
  insurance_policy: 'Póliza de Seguro Automotor',
  criminal_record_national: 'Antecedentes Penales (Nacionales)',
  criminal_record_provincial: 'Antecedentes Penales (Provinciales)',
  sex_offenses_registry: 'Registro de Ofensores Sexuales',
  vehicle_title: 'Título de Propiedad Automotor',
  itv: 'Inspección Técnica Vehicular (ITV / RTO)',
};

export const DocumentExpirationBlockModal: React.FC<DocumentExpirationBlockModalProps> = ({
  visible,
  onClose,
}) => {
  const compliance = useDriverStatusStore((state) => state.compliance);
  const documents = useDriverStatusStore((state) => state.documents);
  const [isDocumentsModalVisible, setIsDocumentsModalVisible] = useState(false);

  const blockingDocs = (compliance.blockingDocuments || []).filter((docType) => {
    const match = documents.find(
      (doc) => doc.documentType === docType || doc.type === docType
    );
    return !match || !isGracePeriodActive(match);
  });

  const handleOpenUpdate = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setIsDocumentsModalVisible(true);
  };

  return (
    <>
      <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
        <View className="flex-1 bg-black/85 justify-center items-center px-5">
          <View className="w-full max-w-sm bg-surface rounded-3xl p-6 border border-danger/35 shadow-2xl">
            {/* Header Icon */}
            <View className="items-center mb-5">
              <View className="w-16 h-16 rounded-2xl bg-[#291216] border border-danger/40 items-center justify-center mb-3.5">
                <Ionicons name="lock-closed-outline" size={30} color="#F87171" />
              </View>
              <Text className="text-platinum font-display text-xl text-center">
                Documentación vencida
              </Text>
              <Text className="text-ash font-montserrat text-xs text-center mt-1.5 leading-5">
                No podés conectarte ni recibir viajes hasta actualizar los documentos requeridos.
              </Text>
            </View>

            {/* Blocking Documents List */}
            {blockingDocs.length > 0 && (
              <View className="bg-obsidian border border-charcoal rounded-2xl p-3.5 mb-5">
                <Text className="text-ash font-montserrat-semibold text-[11px] uppercase tracking-[1.2px] mb-2">
                  Documentos pendientes o vencidos
                </Text>
                <ScrollView className="max-h-36">
                  {blockingDocs.map((docType, index) => {
                    const label = DOCUMENT_LABELS[docType] || docType;
                    const isLast = index === blockingDocs.length - 1;
                    return (
                      <View
                        key={docType}
                        className={`flex-row items-center py-2 ${!isLast ? 'border-b border-charcoal' : ''}`}
                      >
                        <Ionicons name="alert-circle" size={15} color="#F87171" style={{ marginRight: 8 }} />
                        <Text className="text-platinum font-montserrat-medium text-xs flex-1">
                          {label}
                        </Text>
                      </View>
                    );
                  })}
                </ScrollView>
              </View>
            )}

            {/* Actions */}
            <View className="gap-3">
              <Button label="Actualizar documentos" onPress={handleOpenUpdate} />

              <TouchableOpacity
                activeOpacity={0.75}
                onPress={onClose}
                className="w-full min-h-[48px] rounded-full bg-field border border-charcoal items-center justify-center"
              >
                <Text className="text-platinum font-montserrat-semibold text-sm">
                  Entendido, cerrar
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <DriverDocumentsModal
        visible={isDocumentsModalVisible}
        onClose={() => {
          setIsDocumentsModalVisible(false);
          onClose();
        }}
      />
    </>
  );
};
