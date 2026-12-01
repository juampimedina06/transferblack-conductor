import React, { useState } from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  Pressable,
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { DRIVER_LEGAL_CONTRACT } from '../../../core/legal/constants/legalTerms.constants';
import {
  DRIVER_PRIVACY_URL,
  DRIVER_TERMS_URL,
  openLegalUrl,
} from '../../../core/legal/constants/legalUrls.constants';
import { useLegalStore } from '../../legal/store/useLegalStore';
import { Button } from '../ui/Button';
import { THEME_COLORS } from '../../../core/constants/theme';

interface TermsAcceptanceModalProps {
  visible: boolean;
  onClose: () => void;
  onAccepted?: () => void;
}

export const TermsAcceptanceModal: React.FC<TermsAcceptanceModalProps> = ({
  visible,
  onClose,
  onAccepted,
}) => {
  const insets = useSafeAreaInsets();
  const [hasAgreed, setHasAgreed] = useState<boolean>(false);
  const acceptTerms = useLegalStore((state) => state.acceptTerms);

  const handleConfirm = () => {
    if (!hasAgreed) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    acceptTerms(DRIVER_LEGAL_CONTRACT.version);
    onAccepted?.();
    onClose();
  };

  const handleCancel = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setHasAgreed(false);
    onClose();
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={false}
      onRequestClose={handleCancel}
      statusBarTranslucent
    >
      <View
        className="flex-1 bg-obsidian"
        style={{
          paddingTop: Platform.OS === 'ios' ? Math.max(insets.top, 54) + 8 : Math.max(insets.top, 16),
          paddingBottom: Math.max(insets.bottom, Platform.OS === 'ios' ? 16 : 8),
        }}
      >
        <View className="flex-1 flex-col">
          {/* Header */}
          <View className="px-5 pt-1 pb-4 border-b border-charcoal">
            <View className="flex-row items-center justify-between mb-2.5">
              <View className="flex-row items-center flex-1 mr-3">
                <View className="w-11 h-11 rounded-2xl bg-field border border-charcoal items-center justify-center mr-3">
                  <Ionicons name="shield-checkmark-outline" size={22} color={THEME_COLORS.gold} />
                </View>
                <View className="flex-1">
                  <Text className="text-platinum font-display text-lg leading-5">
                    Términos legales
                  </Text>
                  <Text className="text-ash font-montserrat text-xs mt-0.5">
                    TransferBlack · Córdoba, Argentina
                  </Text>
                </View>
              </View>

              <View className="bg-[#241E11] border border-gold/40 px-2.5 py-1 rounded-full">
                <Text className="text-gold font-montserrat-bold text-[10px]">
                  v{DRIVER_LEGAL_CONTRACT.version}
                </Text>
              </View>
            </View>

            <Text className="text-ash font-montserrat text-xs leading-4">
              Contrato de intermediación y condiciones de servicio para operar en la plataforma.
            </Text>
          </View>

          {/* Scrollable Clauses */}
          <ScrollView
            className="flex-1 px-5"
            contentContainerStyle={{ paddingVertical: 14 }}
            showsVerticalScrollIndicator={true}
          >
            {DRIVER_LEGAL_CONTRACT.clauses.map((clause) => (
              <View
                key={clause.id}
                className={`mb-3 p-4 rounded-3xl border ${
                  clause.important
                    ? 'bg-[#241E11]/60 border-gold/35'
                    : 'bg-surface border-charcoal'
                }`}
              >
                <View className="flex-row items-center justify-between mb-1.5">
                  <Text className="text-platinum font-montserrat-bold text-xs flex-1">
                    {clause.title}
                  </Text>
                  {clause.important && (
                    <View className="bg-[#241E11] px-2.5 py-0.5 rounded-full border border-gold/40 ml-2">
                      <Text className="text-gold font-montserrat-bold text-[9px]">
                        IMPORTANTE
                      </Text>
                    </View>
                  )}
                </View>
                <Text className="text-platinum/90 font-montserrat-medium text-xs mb-1.5 leading-4">
                  {clause.summary}
                </Text>
                <Text className="text-ash font-montserrat text-[11px] leading-5">
                  {clause.content}
                </Text>
              </View>
            ))}

            <View className="p-3 items-center">
              <Text className="text-ash-muted font-montserrat-medium text-[11px] text-center">
                Vigencia: {DRIVER_LEGAL_CONTRACT.effectiveDate} · {DRIVER_LEGAL_CONTRACT.jurisdiction}
              </Text>
              <View className="flex-row items-center justify-center gap-4 mt-3">
                <TouchableOpacity
                  onPress={() => {
                    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    void openLegalUrl(DRIVER_TERMS_URL);
                  }}
                  accessibilityRole="link"
                  accessibilityLabel="Abrir Términos y Condiciones en la web"
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <Text className="text-gold font-montserrat-semibold text-xs underline">
                    Ver versión web
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => {
                    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    void openLegalUrl(DRIVER_PRIVACY_URL);
                  }}
                  accessibilityRole="link"
                  accessibilityLabel="Abrir Política de Privacidad en la web"
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <Text className="text-gold font-montserrat-semibold text-xs underline">
                    Política de Privacidad
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          </ScrollView>

          {/* Sticky Bottom Actions */}
          <View className="px-5 pt-3 pb-2 border-t border-charcoal bg-obsidian">
            {/* Explicit Acceptance Checkbox */}
            <Pressable
              onPress={() => {
                void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                setHasAgreed(!hasAgreed);
              }}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: hasAgreed }}
              accessibilityLabel="Acepto los Términos y Condiciones y Deslinde de Responsabilidad"
              className="flex-row items-center p-3.5 mb-3 rounded-2xl bg-surface border border-charcoal active:opacity-80"
            >
              <View
                className={`w-5 h-5 rounded-md border items-center justify-center mr-3 ${
                  hasAgreed
                    ? 'bg-gold border-gold'
                    : 'bg-field border-charcoal'
                }`}
              >
                {hasAgreed && <Ionicons name="checkmark" size={14} color={THEME_COLORS.obsidian} />}
              </View>
              <Text className="text-platinum font-montserrat-medium text-xs flex-1 leading-4">
                He leído y acepto el{' '}
                <Text className="text-gold font-montserrat-bold">
                  Contrato de Intermediación
                </Text>{' '}
                y el deslinde de responsabilidad.
              </Text>
            </Pressable>

            {/* Action Buttons */}
            <View className="flex-row gap-3">
              <View className="flex-1">
                <TouchableOpacity
                  onPress={handleCancel}
                  activeOpacity={0.8}
                  accessibilityRole="button"
                  accessibilityLabel="Cancelar y no conectar"
                  className="w-full min-h-[56px] rounded-full bg-field border border-charcoal items-center justify-center"
                >
                  <Text className="text-platinum font-montserrat-bold text-sm">
                    Desconectar
                  </Text>
                </TouchableOpacity>
              </View>

              <View className="flex-1">
                <Button
                  label="Aceptar"
                  onPress={handleConfirm}
                  disabled={!hasAgreed}
                  accessibilityLabel="Aceptar términos y continuar conexión"
                />
              </View>
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
};
