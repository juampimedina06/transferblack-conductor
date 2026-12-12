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

  const hasDates = Boolean(metadata?.issuedAt) && Boolean(metadata?.expiresAt);
  const hasRequiredNumber =
    !catalog.requiresDocumentNumber || Boolean(metadata?.documentNumber?.trim());
  const isMetadataValid =
    hasDates &&
    hasRequiredNumber &&
    documentMetadataSchema.safeParse(metadata).success;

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
        buttonStyle: 'bg-[#23222D] border-white/10',
        buttonTextStyle: 'text-ash',
      };
    }
    if (hasError) {
      return {
        subtitle: 'Error al subir · reintentá',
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
        buttonStyle: 'bg-[#24232E] border-white/10',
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
      subtitle: `Pendiente · ${catalog.shortHint.charAt(0).toLowerCase()}${catalog.shortHint.slice(1)}`,
      subtitleColor: 'text-ash',
      dotColor: isNextSuggested ? 'bg-gold' : 'bg-white/30',
      buttonLabel: 'Subir',
      buttonStyle: isNextSuggested
        ? 'bg-[#1F1C14] border-gold/55'
        : 'bg-[#24232E] border-white/10',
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
          isLast ? '' : 'border-b border-white/10'
        }`}
        accessibilityRole="button"
        accessibilityLabel={`${catalog.label}, ${statusMeta.subtitle}`}
      >
        {/* Ícono cuadrado redondeado con profundidad o thumbnail */}
        <View
          style={{
            shadowColor: '#000000',
            shadowOffset: { width: 0, height: 3 },
            shadowOpacity: 0.32,
            shadowRadius: 6,
            elevation: 3,
          }}
          className="w-11 h-11 rounded-2xl overflow-hidden items-center justify-center mr-3.5 bg-[#201F29] border border-white/10"
        >
          {isUploading ? (
            <ActivityIndicator size="small" color={THEME_COLORS.gold} />
          ) : isImage && previewUri ? (
            <Image
              source={{ uri: previewUri }}
              style={{ width: '100%', height: '100%' }}
              contentFit="cover"
              transition={200}
            />
          ) : isPdf && isUploaded ? (
            <Ionicons name="document-text" size={20} color={THEME_COLORS.gold} />
          ) : (
            <Ionicons
              name={catalog.icon}
              size={20}
              color={
                isComplete
                  ? THEME_COLORS.success
                  : isNextSuggested
                    ? THEME_COLORS.gold
                    : THEME_COLORS.ash
              }
            />
          )}
        </View>

        {/* Título + estado con punto */}
        <View className="flex-1 pr-3">
          <Text
            className="text-platinum font-montserrat-bold text-[15px] leading-5"
            numberOfLines={1}
          >
            {catalog.label}
          </Text>
          <View className="flex-row items-center mt-1">
            <View className={`w-1.5 h-1.5 rounded-full mr-2 ${statusMeta.dotColor}`} />
            <Text
              className={`${statusMeta.subtitleColor} font-montserrat text-[12px] flex-1 leading-4`}
              numberOfLines={2}
              style={{ fontVariant: ['tabular-nums'] }}
            >
              {statusMeta.subtitle}
            </Text>
          </View>
        </View>

        {/* Botón pill limpio a la derecha (Subir / Cambiar) */}
        <View className={`px-4 py-2 rounded-full border ${statusMeta.buttonStyle}`}>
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
