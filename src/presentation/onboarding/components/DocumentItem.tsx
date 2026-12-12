import React, { useState } from 'react';
import { ActivityIndicator, Text, TouchableOpacity, View } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { THEME_COLORS } from '../../../core/constants/theme';
import { DocumentType, useOnboardingStore } from '../store/useOnboardingStore';
import { documentMetadataSchema } from '../schemas/onboarding.schema';
import {
  DOCUMENT_CATALOG,
  formatDisplayDate,
  resolveDocumentPreviewUri,
} from '../constants/documentCatalog';
import { DocumentUploadModal } from './DocumentUploadModal';

interface DocumentItemProps {
  type: DocumentType;
  stepIndex?: number;
  totalSteps?: number;
  isNextSuggested?: boolean;
  isLast?: boolean;
}

export const DocumentItem: React.FC<DocumentItemProps> = ({
  type,
  stepIndex = 1,
  totalSteps = 8,
  isNextSuggested = false,
  isLast = false,
}) => {
  const documentState = useOnboardingStore((state) => state.documents[type]);
  const [isModalOpen, setIsModalOpen] = useState(false);

  const catalog = DOCUMENT_CATALOG[type];
  const metadata = documentState.metadata;
  const isUploaded = documentState.uploadStatus === 'uploaded' && Boolean(documentState.filePath);
  const isUploading = documentState.uploadStatus === 'uploading';
  const hasError = documentState.uploadStatus === 'error';

  const hasDates =
    !catalog.requiresDates || (Boolean(metadata?.issuedAt) && Boolean(metadata?.expiresAt));
  const hasRequiredNumber =
    !catalog.requiresDocumentNumber || Boolean(metadata?.documentNumber?.trim());
  const isMetadataValid =
    hasDates &&
    hasRequiredNumber &&
    documentMetadataSchema.safeParse(metadata ?? {}).success;

  const isComplete = isUploaded && isMetadataValid;
  const isIncompleteAfterUpload = isUploaded && !isMetadataValid;

  const previewUri = resolveDocumentPreviewUri(
    documentState.localUri,
    documentState.fileUrl,
    documentState.filePath
  );
  const isPdf =
    documentState.mimeType === 'application/pdf' ||
    Boolean(previewUri?.toLowerCase().endsWith('.pdf'));
  const isImage = !isPdf && Boolean(previewUri);

  const stepNumberLabel = String(stepIndex).padStart(2, '0');

  const getStatusMeta = (): {
    subtitle: string;
    subtitleColor: string;
    dotColor: string;
    buttonLabel: string;
    buttonStyle: string;
    buttonTextStyle: string;
  } => {
    if (isUploading) {
      return {
        subtitle: 'Analizando con Gemini IA...',
        subtitleColor: 'text-gold',
        dotColor: 'bg-gold',
        buttonLabel: '...',
        buttonStyle: 'bg-field border-charcoal',
        buttonTextStyle: 'text-ash',
      };
    }
    if (hasError) {
      return {
        subtitle: 'Error al subir · tocá para reintentar',
        subtitleColor: 'text-danger',
        dotColor: 'bg-danger',
        buttonLabel: 'Reintentar',
        buttonStyle: 'bg-danger/15 border-danger/45',
        buttonTextStyle: 'text-danger',
      };
    }
    if (isComplete) {
      const exp = formatDisplayDate(metadata?.expiresAt);
      return {
        subtitle: exp ? `Listo · vence ${exp}` : 'Documento listo',
        subtitleColor: 'text-success',
        dotColor: 'bg-success',
        buttonLabel: 'Cambiar',
        buttonStyle: 'bg-field border-charcoal',
        buttonTextStyle: 'text-platinum',
      };
    }
    if (isIncompleteAfterUpload) {
      return {
        subtitle: catalog.requiresDocumentNumber
          ? 'Faltan fechas o N° de trámite'
          : 'Faltan fechas de vigencia',
        subtitleColor: 'text-warning',
        dotColor: 'bg-warning',
        buttonLabel: 'Completar',
        buttonStyle: 'bg-warning/15 border-warning/45',
        buttonTextStyle: 'text-warning',
      };
    }
    return {
      subtitle:
        type === 'vehicle_title'
          ? 'Completa patente, año, chasis y motor'
          : catalog.shortHint,
      subtitleColor: 'text-ash',
      dotColor: isNextSuggested ? 'bg-gold' : 'bg-white/25',
      buttonLabel: 'Subir',
      buttonStyle: isNextSuggested
        ? 'bg-gold/15 border-gold/55'
        : 'bg-field border-charcoal',
      buttonTextStyle: isNextSuggested ? 'text-gold' : 'text-platinum',
    };
  };

  const statusMeta = getStatusMeta();

  return (
    <>
      <TouchableOpacity
        activeOpacity={0.78}
        onPress={() => setIsModalOpen(true)}
        className={`flex-row items-center px-4 py-4 ${
          isLast ? '' : 'border-b border-charcoal/80'
        }`}
        accessibilityRole="button"
        accessibilityLabel={`${catalog.label}, ${statusMeta.subtitle}`}
      >
        {/* Indicador editorial: thumbnail real si subió imagen, PDF badge, o número minimalista (sin íconos NPC) */}
        {isUploading ? (
          <View className="w-10 h-10 items-center justify-center mr-3">
            <ActivityIndicator size="small" color={THEME_COLORS.gold} />
          </View>
        ) : isImage && previewUri ? (
          <View className="w-11 h-11 rounded-xl overflow-hidden mr-3.5 border border-charcoal bg-obsidian">
            <Image
              source={{ uri: previewUri }}
              style={{ width: '100%', height: '100%' }}
              contentFit="cover"
              transition={200}
            />
          </View>
        ) : isPdf && isUploaded ? (
          <View className="w-10 h-10 rounded-xl items-center justify-center mr-3.5 bg-gold/10 border border-gold/30">
            <Text className="text-gold font-montserrat-bold text-[11px] tracking-wider">PDF</Text>
          </View>
        ) : isComplete ? (
          <View className="w-9 h-9 items-center justify-center mr-3">
            <Ionicons name="checkmark-circle" size={22} color={THEME_COLORS.success} />
          </View>
        ) : (
          <View className="w-9 h-9 items-center justify-center mr-3">
            <Text
              className={`font-display text-[15px] ${
                isNextSuggested ? 'text-gold' : 'text-ash/70'
              }`}
              style={{ fontVariant: ['tabular-nums'] }}
            >
              {stepNumberLabel}
            </Text>
          </View>
        )}

        {/* Título + estado con punto */}
        <View className="flex-1 pr-3">
          <Text
            className="text-platinum font-montserrat-bold text-[14px] leading-5"
            numberOfLines={1}
          >
            {catalog.label}
          </Text>
          <View className="flex-row items-center mt-0.5">
            <View className={`w-1.5 h-1.5 rounded-full mr-1.5 ${statusMeta.dotColor}`} />
            <Text
              className={`${statusMeta.subtitleColor} font-montserrat text-[12px] flex-1 leading-4`}
              numberOfLines={1}
              style={{ fontVariant: ['tabular-nums'] }}
            >
              {statusMeta.subtitle}
            </Text>
          </View>
        </View>

        {/* Acción pill limpia */}
        <View className={`px-3.5 py-1.5 rounded-full border ${statusMeta.buttonStyle}`}>
          <Text className={`${statusMeta.buttonTextStyle} font-montserrat-semibold text-xs`}>
            {statusMeta.buttonLabel}
          </Text>
        </View>
      </TouchableOpacity>

      <DocumentUploadModal
        visible={isModalOpen}
        type={type}
        stepIndex={stepIndex}
        totalSteps={totalSteps}
        onClose={() => setIsModalOpen(false)}
      />
    </>
  );
};
