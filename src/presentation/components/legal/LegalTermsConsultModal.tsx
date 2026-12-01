import React from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  ScrollView,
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
import { CircleIconButton } from '../ui/CircleIconButton';
import { THEME_COLORS } from '../../../core/constants/theme';

interface LegalTermsConsultModalProps {
  visible: boolean;
  onClose: () => void;
}

export const LegalTermsConsultModal: React.FC<LegalTermsConsultModalProps> = ({
  visible,
  onClose,
}) => {
  const insets = useSafeAreaInsets();
  const acceptedAt = useLegalStore((state) => state.acceptedAt);
  const acceptedVersion = useLegalStore((state) => state.acceptedTermsVersion);

  const formattedAcceptedDate = acceptedAt
    ? new Date(acceptedAt).toLocaleDateString('es-AR', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : null;

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={false}
      onRequestClose={onClose}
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
          <View className="flex-row items-center justify-between px-5 pt-1 pb-4 border-b border-charcoal">
            <View className="flex-row items-center flex-1 mr-3">
              <View className="w-11 h-11 rounded-2xl bg-field border border-charcoal items-center justify-center mr-3">
                <Ionicons name="document-text-outline" size={20} color={THEME_COLORS.gold} />
              </View>
              <View className="flex-1">
                <Text className="text-platinum font-display text-lg leading-5">
                  Marco legal y contrato
                </Text>
                <Text className="text-ash font-montserrat text-xs mt-0.5">
                  Versión {DRIVER_LEGAL_CONTRACT.version} · TransferBlack
                </Text>
              </View>
            </View>

            <CircleIconButton
              icon="close"
              accessibilityLabel="Cerrar modal de legales"
              onPress={() => {
                void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                onClose();
              }}
            />
          </View>

          {/* Acceptance status banner */}
          {acceptedVersion && (
            <View className="mx-5 mt-3.5 flex-row items-center bg-[#0B261C] border border-success/35 rounded-2xl p-3.5">
              <Ionicons name="checkmark-circle" size={18} color={THEME_COLORS.success} />
              <Text className="text-success font-montserrat-medium text-xs ml-2.5 flex-1">
                Aceptado por el conductor el {formattedAcceptedDate} (v{acceptedVersion})
              </Text>
            </View>
          )}

          {/* Clauses list */}
          <ScrollView
            className="flex-1 px-5"
            contentContainerStyle={{ paddingVertical: 14 }}
            showsVerticalScrollIndicator={true}
          >
            {DRIVER_LEGAL_CONTRACT.clauses.map((clause) => (
              <View
                key={clause.id}
                className="mb-3.5 p-4 rounded-3xl bg-surface border border-charcoal"
              >
                <View className="flex-row items-center justify-between mb-1.5">
                  <Text className="text-platinum font-montserrat-bold text-xs flex-1">
                    {clause.title}
                  </Text>
                  {clause.important && (
                    <View className="bg-[#241E11] px-2.5 py-0.5 rounded-full border border-gold/40 ml-2">
                      <Text className="text-gold font-montserrat-bold text-[9px]">
                        CLAVE
                      </Text>
                    </View>
                  )}
                </View>
                <Text className="text-platinum/90 font-montserrat-medium text-xs mb-2 leading-4">
                  {clause.summary}
                </Text>
                <Text className="text-ash font-montserrat text-[11px] leading-5">
                  {clause.content}
                </Text>
              </View>
            ))}

            <View className="p-3 mb-2 items-center">
              <Text className="text-ash-muted font-montserrat-medium text-[11px] text-center">
                Jurisdicción: {DRIVER_LEGAL_CONTRACT.jurisdiction}
              </Text>
              <View className="flex-row items-center justify-center gap-4 mt-3">
                <TouchableOpacity
                  onPress={() => {
                    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    void openLegalUrl(DRIVER_TERMS_URL);
                  }}
                  accessibilityRole="link"
                  accessibilityLabel="Ver Términos y Condiciones en la web"
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <Text className="text-gold font-montserrat-semibold text-xs underline">
                    Ver Términos en la web
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => {
                    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    void openLegalUrl(DRIVER_PRIVACY_URL);
                  }}
                  accessibilityRole="link"
                  accessibilityLabel="Ver Política de Privacidad en la web"
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <Text className="text-gold font-montserrat-semibold text-xs underline">
                    Política de Privacidad
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          </ScrollView>

          {/* Close button footer */}
          <View className="px-5 pt-3 pb-2 border-t border-charcoal bg-obsidian">
            <Button
              label="Cerrar"
              onPress={() => {
                void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                onClose();
              }}
              accessibilityLabel="Entendido y cerrar"
            />
          </View>
        </View>
      </View>
    </Modal>
  );
};
