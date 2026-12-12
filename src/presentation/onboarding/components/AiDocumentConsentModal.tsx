import React from 'react';
import { ActivityIndicator, Modal, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { THEME_COLORS } from '../../../core/constants/theme';
import { DRIVER_PRIVACY_URL, openLegalUrl } from '../../../core/legal/constants/legalUrls.constants';
import { GeminiSparkIcon } from '../../components/ui/GeminiSparkIcon';

interface AiDocumentConsentModalProps {
  visible: boolean;
  isSaving?: boolean;
  onAccept: () => void;
  onDecline: () => void;
  onClose: () => void;
}

export const AiDocumentConsentModal: React.FC<AiDocumentConsentModalProps> = ({
  visible,
  isSaving = false,
  onAccept,
  onDecline,
  onClose,
}) => {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View className="flex-1 bg-black/75 justify-end">
        <View className="bg-[#16151B] rounded-t-[28px] border-t border-white/10 px-6 pt-3 pb-8">
          {/* Drag handle */}
          <View className="w-10 h-1 rounded-full bg-white/20 self-center mb-5" />

          {/* Header con atribución Google Gemini */}
          <View className="items-center mb-5">
            <View className="w-14 h-14 rounded-full bg-[#151A2E] border border-[#4285F4]/45 items-center justify-center mb-3.5">
              <GeminiSparkIcon size={28} tone="gemini" />
            </View>
            <Text className="text-[#8AB4F8] font-montserrat-bold text-[11px] uppercase tracking-[1.4px] mb-1">
              Con tecnología Google Gemini
            </Text>
            <Text className="text-platinum font-display text-[22px] text-center tracking-tight">
              ¿Querés usar IA para tus documentos?
            </Text>
            <Text className="text-ash font-montserrat text-[13px] text-center leading-5 mt-1.5 px-2">
              Elegí si querés que Gemini lea tus fotos y complete los datos por vos, o si preferís cargar todo a mano.
            </Text>
          </View>

          {/* Qué hace la IA (lista plana sin tarjeta anidada) */}
          <View className="border-y border-white/10 py-3.5 gap-3.5 mb-4">
            <View className="flex-row items-start">
              <Ionicons
                name="scan-outline"
                size={18}
                color="#8AB4F8"
                style={{ marginTop: 1, marginRight: 12 }}
              />
              <View className="flex-1">
                <Text className="text-platinum font-montserrat-bold text-[13px]">
                  Control de calidad al instante
                </Text>
                <Text className="text-ash font-montserrat text-[12px] leading-4 mt-0.5">
                  Detecta si la foto salió borrosa, cortada o con reflejo antes de enviarla a revisión.
                </Text>
              </View>
            </View>

            <View className="h-px bg-white/10" />

            <View className="flex-row items-start">
              <Ionicons
                name="document-text-outline"
                size={18}
                color="#8AB4F8"
                style={{ marginTop: 1, marginRight: 12 }}
              />
              <View className="flex-1">
                <Text className="text-platinum font-montserrat-bold text-[13px]">
                  Autocompletado editable
                </Text>
                <Text className="text-ash font-montserrat text-[12px] leading-4 mt-0.5">
                  Completa automáticamente números, fechas y datos del vehículo. Siempre podés corregirlos.
                </Text>
              </View>
            </View>

            <View className="h-px bg-white/10" />

            <View className="flex-row items-start">
              <Ionicons
                name="shield-checkmark-outline"
                size={18}
                color={THEME_COLORS.success}
                style={{ marginTop: 1, marginRight: 12 }}
              />
              <View className="flex-1">
                <Text className="text-platinum font-montserrat-bold text-[13px]">
                  Privacidad y revisión humana
                </Text>
                <Text className="text-ash font-montserrat text-[12px] leading-4 mt-0.5">
                  El archivo se procesa cifrado vía Google Gemini solo para lectura. La aprobación final siempre la realiza nuestro equipo (Ley 25.326).
                </Text>
              </View>
            </View>
          </View>

          {/* Enlace directo a la sección de IA en Política de Privacidad */}
          <TouchableOpacity
            onPress={() => void openLegalUrl(`${DRIVER_PRIVACY_URL}#procesamiento-ia`)}
            activeOpacity={0.75}
            className="flex-row items-center justify-center mb-5 py-1"
            accessibilityRole="link"
            accessibilityLabel="Ver política de privacidad y derechos sobre procesamiento con IA"
          >
            <Ionicons name="open-outline" size={14} color="#8AB4F8" />
            <Text className="text-[#8AB4F8] font-montserrat-semibold text-xs underline ml-1.5">
              Ver política de privacidad y tus derechos (Ley 25.326)
            </Text>
          </TouchableOpacity>

          {/* CTA principal */}
          <TouchableOpacity
            onPress={() => {
              void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
              onAccept();
            }}
            disabled={isSaving}
            activeOpacity={0.9}
            className="w-full h-14 rounded-full bg-gold items-center justify-center"
            accessibilityRole="button"
            accessibilityLabel="Aceptar uso de Gemini IA para leer documentos"
          >
            {isSaving ? (
              <ActivityIndicator color={THEME_COLORS.obsidian} />
            ) : (
              <Text className="text-obsidian font-montserrat-bold text-[15px]">
                Sí, activar lectura con Gemini IA
              </Text>
            )}
          </TouchableOpacity>

          {/* Opción manual clara y sin bloqueo */}
          <TouchableOpacity
            onPress={() => {
              void Haptics.selectionAsync();
              onDecline();
            }}
            disabled={isSaving}
            activeOpacity={0.8}
            className="w-full h-12 rounded-full border border-white/15 bg-transparent mt-3 items-center justify-center"
            accessibilityRole="button"
            accessibilityLabel="No usar inteligencia artificial y cargar documentos manualmente"
          >
            <Text className="text-platinum font-montserrat-semibold text-[13px]">
              No, prefiero cargar todo a mano
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};
