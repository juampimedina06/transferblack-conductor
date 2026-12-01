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
import { TopNotificationBanner } from '../../components/ui/TopNotificationBanner';
import { showBannerNotification } from '../../notifications/store/useBannerNotificationStore';
import {
  DOCUMENT_HELP_DATA,
  DocumentScannerModal,
} from '../../components/ui/DocumentScannerModal';
import { DocumentType, useOnboardingStore } from '../store/useOnboardingStore';
import { useOnboardingMutations } from '../hooks/useOnboardingMutations';
import { documentMetadataSchema } from '../schemas/onboarding.schema';
import {
  DOCUMENT_CATALOG,
  resolveDocumentPreviewUri,
} from '../constants/documentCatalog';

const MAX_DOCUMENT_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

interface DocumentUploadModalProps {
  visible: boolean;
  type: DocumentType;
  stepIndex: number;
  totalSteps: number;
  onClose: () => void;
}

export const DocumentUploadModal: React.FC<DocumentUploadModalProps> = ({
  visible,
  type,
  stepIndex,
  totalSteps,
  onClose,
}) => {
  const insets = useSafeAreaInsets();
  const documentState = useOnboardingStore((state) => state.documents[type]);
  const setDocumentState = useOnboardingStore((state) => state.setDocumentState);
  const { uploadDocument, deleteDocument } = useOnboardingMutations();

  const catalog = DOCUMENT_CATALOG[type];
  const helpInfo = DOCUMENT_HELP_DATA[type];

  const [docNumber, setDocNumber] = useState(documentState.metadata?.documentNumber ?? '');
  const [issuedAt, setIssuedAt] = useState(documentState.metadata?.issuedAt ?? '');
  const [expiresAt, setExpiresAt] = useState(documentState.metadata?.expiresAt ?? '');
  const [lastSyncedMeta, setLastSyncedMeta] = useState({
    documentNumber: documentState.metadata?.documentNumber ?? '',
    issuedAt: documentState.metadata?.issuedAt ?? '',
    expiresAt: documentState.metadata?.expiresAt ?? '',
  });
  const [isScannerOpen, setIsScannerOpen] = useState(false);
  const [isViewerOpen, setIsViewerOpen] = useState(false);
  const [showWhereToGet, setShowWhereToGet] = useState(false);
  const [uploadErrorText, setUploadErrorText] = useState<string | null>(null);

  // Sincroniza campos al rehidratar borradores sin usar setState dentro de useEffect
  const storeDocNum = documentState.metadata?.documentNumber ?? '';
  const storeIssued = documentState.metadata?.issuedAt ?? '';
  const storeExpires = documentState.metadata?.expiresAt ?? '';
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

  const isUploaded = documentState.uploadStatus === 'uploaded' && Boolean(documentState.filePath);
  const isUploading = documentState.uploadStatus === 'uploading' || uploadDocument.isPending;
  const hasUploadError = documentState.uploadStatus === 'error';

  const previewUri = resolveDocumentPreviewUri(
    documentState.localUri,
    documentState.fileUrl,
    documentState.filePath
  );
  const isPdf =
    documentState.mimeType === 'application/pdf' ||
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
  const isReadyToSave =
    isUploaded &&
    Boolean(issuedAt) &&
    Boolean(expiresAt) &&
    !isMissingNumber &&
    !dateRangeError;

  const getMissingReason = (): string | null => {
    if (isUploading) return 'Esperá a que termine la subida del archivo...';
    if (!isUploaded) return 'Subí una foto o PDF del documento para continuar.';
    if (!issuedAt) return 'Ingresá la fecha de emisión que figura en el documento.';
    if (!expiresAt) return 'Ingresá la fecha de vencimiento del documento.';
    if (dateRangeError) return dateRangeError;
    if (isMissingNumber) return `Ingresá el ${catalog.docNumberLabel.toLowerCase()}.`;
    return null;
  };

  const persistMetadata = (next: {
    documentNumber: string;
    issuedAt: string;
    expiresAt: string;
  }) => {
    setDocumentState(type, {
      metadata: {
        documentNumber: next.documentNumber.trim() || null,
        issuedAt: next.issuedAt || null,
        expiresAt: next.expiresAt || null,
      },
    });
  };

  const handleUpload = (uri: string, mimeType: string) => {
    setUploadErrorText(null);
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
      },
      {
        onSuccess: () => {
          setUploadErrorText(null);
          showBannerNotification({
            type: 'success',
            title: 'Documento subido',
            message: `${catalog.label} se cargó correctamente.`,
          });
        },
        onError: () => {
          setUploadErrorText(
            'No se pudo subir el archivo. Revisá tu conexión e intentá nuevamente.'
          );
          showBannerNotification({
            type: 'error',
            title: 'Error al subir',
            message: `No se pudo subir ${catalog.label}. Reintentá.`,
          });
        },
      }
    );
  };

  const handleRetryUpload = () => {
    if (!documentState.localUri) {
      setIsScannerOpen(true);
      return;
    }
    handleUpload(documentState.localUri, documentState.mimeType || 'image/jpeg');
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
        quality: 0.75,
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
        handleUpload(asset.uri, asset.mimeType || 'image/jpeg');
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
        handleUpload(asset.uri, asset.mimeType || 'application/pdf');
      }
    } catch {
      showBannerNotification({
        type: 'error',
        title: 'No se pudo leer el PDF',
        message: 'Verificá que el archivo no esté dañado e intentá nuevamente.',
      });
    }
  };

  const handleDelete = () => {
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
                setUploadErrorText(null);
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

  const handleSaveAndClose = () => {
    persistMetadata({ documentNumber: docNumber, issuedAt, expiresAt });
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    onClose();
    showBannerNotification({
      type: 'success',
      title: 'Documento listo',
      message: `${catalog.label} quedó guardado.`,
      durationMs: 2800,
    });
  };

  const missingReason = getMissingReason();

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
          className="flex-1 bg-obsidian"
        >
        {/* Top Bar */}
        <View
          className="px-5 pb-3.5 border-b border-charcoal flex-row items-center justify-between bg-obsidian"
          style={{ paddingTop: Platform.OS === 'android' ? Math.max(insets.top, 16) : 16 }}
        >
          <CircleIconButton
            icon="close"
            onPress={onClose}
            accessibilityLabel="Cerrar pantalla de documento"
          />

          <View className="flex-1 items-center px-3">
            <Text className="text-ash font-montserrat-semibold text-[11px] uppercase tracking-widest">
              DOCUMENTO {stepIndex} DE {totalSteps}
            </Text>
            <Text
              className="text-platinum font-display text-base mt-0.5 text-center"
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

        <ScrollView
          className="flex-1 px-5"
          contentContainerStyle={{ paddingTop: 20, paddingBottom: 32 }}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* Guía rápida */}
          <View className="rounded-3xl p-4 mb-6 bg-surface border border-charcoal">
            <View className="flex-row items-center mb-3">
              <View className="w-10 h-10 rounded-2xl bg-field border border-gold/30 items-center justify-center mr-3">
                <Ionicons name={catalog.icon} size={20} color={THEME_COLORS.gold} />
              </View>
              <View className="flex-1">
                <Text className="text-platinum font-montserrat-bold text-sm">
                  Cómo sacar una buena toma
                </Text>
                <Text className="text-ash font-montserrat text-xs mt-0.5">
                  {helpInfo.subtitle}
                </Text>
              </View>
            </View>

            <View className="gap-1.5 mt-1">
              {helpInfo.tips.map((tip) => (
                <View key={tip} className="flex-row items-start">
                  <Ionicons
                    name="checkmark-circle"
                    size={15}
                    color={THEME_COLORS.gold}
                    style={{ marginTop: 1, marginRight: 8 }}
                  />
                  <Text className="text-platinum/90 font-montserrat text-xs flex-1 leading-4">
                    {tip}
                  </Text>
                </View>
              ))}
            </View>

            {showWhereToGet && (
              <View className="mt-3 pt-3 border-t border-charcoal">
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
              <Text className="text-ash font-montserrat-semibold text-xs uppercase tracking-widest">
                1. ARCHIVO DEL DOCUMENTO
              </Text>
              {isUploaded && (
                <View className="flex-row items-center bg-success/15 border border-success/40 px-2.5 py-1 rounded-full">
                  <Ionicons name="checkmark-circle" size={13} color={THEME_COLORS.success} />
                  <Text className="text-success font-montserrat-semibold text-[11px] ml-1">
                    Cargado
                  </Text>
                </View>
              )}
            </View>

            {isUploading ? (
              <View className="rounded-3xl p-6 bg-surface border border-gold/40 items-center justify-center">
                <ActivityIndicator size="large" color={THEME_COLORS.gold} />
                <Text className="text-platinum font-montserrat-semibold text-sm mt-3">
                  Subiendo documento...
                </Text>
                <Text className="text-ash font-montserrat text-xs mt-1 text-center">
                  Esto tarda solo unos segundos.
                </Text>
              </View>
            ) : isUploaded && previewUri ? (
              <View className="rounded-3xl overflow-hidden bg-surface border border-success/40">
                {isImage ? (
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
                      <Ionicons name="document-text" size={26} color={THEME_COLORS.gold} />
                    </View>
                    <View className="flex-1">
                      <Text className="text-platinum font-montserrat-semibold text-sm">
                        Archivo PDF adjunto
                      </Text>
                      <Text className="text-ash font-montserrat text-xs mt-0.5">
                        Listo para verificación del equipo
                      </Text>
                    </View>
                  </View>
                )}

                <View className="flex-row items-center justify-between px-3.5 py-2.5 border-t border-charcoal">
                  <TouchableOpacity
                    onPress={() => setIsScannerOpen(true)}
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
                      onPress={handlePickPdf}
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
              <View className="rounded-3xl p-4 bg-surface border border-dashed border-gold/40">
                <Button
                  label="Escanear con cámara"
                  variant="primary"
                  onPress={() => setIsScannerOpen(true)}
                  accessibilityLabel="Escanear documento con cámara"
                />

                <View className="flex-row gap-2.5 mt-3">
                  <TouchableOpacity
                    onPress={handlePickFromGallery}
                    activeOpacity={0.75}
                    className="flex-1 py-3.5 rounded-2xl bg-field border border-charcoal flex-row items-center justify-center"
                    accessibilityRole="button"
                    accessibilityLabel="Elegir imagen desde galería"
                  >
                    <Ionicons name="images-outline" size={18} color={THEME_COLORS.platinum} />
                    <Text className="text-platinum font-montserrat-semibold text-xs ml-2">
                      Galería
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    onPress={handlePickPdf}
                    activeOpacity={0.75}
                    className="flex-1 py-3.5 rounded-2xl bg-field border border-charcoal flex-row items-center justify-center"
                    accessibilityRole="button"
                    accessibilityLabel="Adjuntar archivo PDF"
                  >
                    <Ionicons name="document-text-outline" size={18} color={THEME_COLORS.platinum} />
                    <Text className="text-platinum font-montserrat-semibold text-xs ml-2">
                      Subir PDF
                    </Text>
                  </TouchableOpacity>
                </View>

                {catalog.acceptsPdfRecommended && (
                  <Text className="text-ash font-montserrat text-xs text-center mt-3">
                    Tip: si ya descargaste el PDF oficial, podés adjuntarlo directo.
                  </Text>
                )}
              </View>
            )}

            {(hasUploadError || uploadErrorText) && !isUploading && (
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

          {/* Paso 2: Fechas y datos del documento */}
          <View className="mb-4">
            <Text className="text-ash font-montserrat-semibold text-xs uppercase tracking-widest mb-1">
              2. VIGENCIA Y DATOS
            </Text>
            <Text className="text-ash font-montserrat text-xs mb-3.5 leading-4">
              Copiá las fechas exactamente como figuran en tu documento.
            </Text>

            <View className="rounded-3xl p-4 bg-surface border border-charcoal">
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
                  style={{ paddingVertical: 0, textAlignVertical: 'center', includeFontPadding: false }}
                />
              </View>
            </View>
          </View>
        </ScrollView>

        {/* Sticky Footer */}
        <View
          className="px-5 pt-3 border-t border-charcoal/70 bg-obsidian"
          style={{ paddingBottom: Math.max(insets.bottom, 16) }}
        >
          {missingReason && (
            <Text className="text-ash font-montserrat text-xs text-center mb-2.5">
              {missingReason}
            </Text>
          )}
          <Button
            label={isReadyToSave ? 'Guardar y continuar' : 'Completá los pasos para guardar'}
            variant="primary"
            disabled={!isReadyToSave}
            onPress={handleSaveAndClose}
            accessibilityLabel="Guardar documento"
          />
        </View>
        </KeyboardAvoidingView>
        {visible && <TopNotificationBanner isModalHost />}
      </GestureHandlerRootView>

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
        onPhotoCaptured={(uri, mimeType) => handleUpload(uri, mimeType)}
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
