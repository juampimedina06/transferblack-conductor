import React from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { THEME_COLORS } from '../../../core/constants/theme';
import { GeminiSparkIcon } from '../../components/ui/GeminiSparkIcon';
import { AiDocumentConsentDecision } from '../hooks/useAiDocumentConsent';

interface AiAssistantToggleCardProps {
  decision: AiDocumentConsentDecision;
  isSaving?: boolean;
  onToggle?: (nextEnabled: boolean) => void;
  onPressDetails: () => void;
  compact?: boolean;
}

/**
 * Gatillo compacto de 1 línea para ver o cambiar la preferencia de Gemini IA
 * dentro del modal dedicado (`AiDocumentConsentModal`), evitando sobrecarga visual.
 */
export const AiAssistantToggleCard: React.FC<AiAssistantToggleCardProps> = ({
  decision,
  isSaving = false,
  onPressDetails,
  compact = false,
}) => {
  const isEnabled = decision === 'accepted';
  const isDeclined = decision === 'declined';

  return (
    <TouchableOpacity
      activeOpacity={0.82}
      disabled={isSaving}
      onPress={() => {
        void Haptics.selectionAsync();
        onPressDetails();
      }}
      style={{
        shadowColor: '#000000',
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.35,
        shadowRadius: 12,
        elevation: 6,
      }}
      className={`flex-row items-center justify-between rounded-2xl px-3.5 py-2.5 border ${
        isEnabled
          ? 'bg-[#1A1822] border-gold/35'
          : 'bg-[#17161E] border-white/10'
      } ${compact ? 'mb-4' : 'mb-5'}`}
      accessibilityRole="button"
      accessibilityLabel="Configurar lectura de documentos con Gemini IA"
    >
      <View className="flex-row items-center flex-1 pr-2">
        <View className="w-8 h-8 rounded-xl bg-[#23212E] border border-white/10 items-center justify-center mr-2.5">
          <GeminiSparkIcon size={16} muted={isDeclined} tone="gold" />
        </View>
        <Text className="text-platinum font-montserrat-bold text-[13px]" numberOfLines={1}>
          Gemini IA
        </Text>
        <View
          className={`w-1.5 h-1.5 rounded-full mx-2 ${
            isEnabled ? 'bg-gold' : isDeclined ? 'bg-white/30' : 'bg-gold/60'
          }`}
        />
        <Text
          className={`font-montserrat-semibold text-[12px] flex-1 ${
            isEnabled ? 'text-gold' : 'text-ash'
          }`}
          numberOfLines={1}
        >
          {isEnabled ? 'Activa' : isDeclined ? 'Modo manual' : 'Elegir modo'}
        </Text>
      </View>

      <View className="flex-row items-center">
        <Text className="text-ash font-montserrat-semibold text-[11px] mr-1">
          Cambiar
        </Text>
        <Ionicons name="chevron-forward" size={14} color={THEME_COLORS.ash} />
      </View>
    </TouchableOpacity>
  );
};
