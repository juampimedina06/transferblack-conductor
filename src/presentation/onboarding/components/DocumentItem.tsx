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
    actionLabel: string;
    actionColor: string;
  } => {
    if (isUploading) {
      return {
        subtitle: 'Analizando documento...',
        subtitleColor: 'text-[#8AB4F8]',
        dotColor: 'bg-[#8AB4F8]',
        actionLabel: '',
        actionColor: 'text-ash',
      };
    }
    if (hasError) {
      return {
        subtitle: 'Error al subir · Tocá para reintentar',
        subtitleColor: 'text-danger',
        dotColor: 'bg-danger',
        actionLabel: 'Reintentar',
        actionColor: 'text-danger',
      };
    }
    if (isComplete) {
      const exp = formatDisplayDate(metadata?.expiresAt);
      return {
        subtitle: exp ? `Listo · Vence ${exp}` : 'Documento completo',
        subtitleColor: 'text-success',
        dotColor: 'bg-success',
        actionLabel: 'Listo',
        actionColor: 'text-success',
      };
    }
    if (isIncompleteAfterUpload) {
      return {
        subtitle: catalog.requiresDocumentNumber
          ? 'Faltan fechas o N° de trámite'
          : 'Faltan fechas de vigencia',
        subtitleColor: 'text-warning',
        dotColor: 'bg-warning',
        actionLabel: 'Completar',
        actionColor: 'text-warning',
      };
    }
    return {
      subtitle: catalog.shortHint,
      subtitleColor: 'text-ash',
      dotColor: isNextSuggested ? 'bg-gold' : 'bg-white/25',
      actionLabel: 'Subir',
      actionColor: isNextSuggested ? 'text-gold' : 'text-ash',
    };
  };

  const statusMeta = getStatusMeta();

  return (
    <>
      <TouchableOpacity
        activeOpacity={0.75}
        onPress={() => setIsModalOpen(true)}
        className={`flex-row items-center px-4 py-3.5 ${
          isLast ? '' : 'border-b border-white/10'
        }`}
        accessibilityRole="button"
        accessibilityLabel={`${catalog.label}, ${statusMeta.subtitle}`}
      >
        {/* Thumbnail o ícono limpio sin doble borde */}
        <View className="w-10 h-10 rounded-xl overflow-hidden items-center justify-center mr-3.5 bg-[#1D1C24]">
          {isUploading ? (
            <ActivityIndicator size="small" color="#8AB4F8" />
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

        {/* Título + estado */}
        <View className="flex-1 pr-2">
          <Text
            className="text-platinum font-montserrat-bold text-[14px] leading-5"
            numberOfLines={1}
          >
            {catalog.label}
          </Text>
          <View className="flex-row items-center mt-0.5">
            <View className={`w-1.5 h-1.5 rounded-full mr-1.5 ${statusMeta.dotColor}`} />
            <Text
              className={`${statusMeta.subtitleColor} font-montserrat text-[12px] flex-1`}
              numberOfLines={1}
              style={{ fontVariant: ['tabular-nums'] }}
            >
              {statusMeta.subtitle}
            </Text>
          </View>
        </View>

        {/* Estado textual + chevron (sin pills ni cajas) */}
        <View className="flex-row items-center">
          {statusMeta.actionLabel ? (
            <Text className={`${statusMeta.actionColor} font-montserrat-semibold text-xs mr-1`}>
              {statusMeta.actionLabel}
            </Text>
          ) : null}
          <Ionicons
            name="chevron-forward"
            size={16}
            color={isNextSuggested ? THEME_COLORS.gold : THEME_COLORS.ash}
          />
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
