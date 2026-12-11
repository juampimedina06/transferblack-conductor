import React from 'react';
import { Switch, Text, TouchableOpacity, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { THEME_COLORS } from '../../../core/constants/theme';
import { GeminiSparkIcon } from '../../components/ui/GeminiSparkIcon';
import { AiDocumentConsentDecision } from '../hooks/useAiDocumentConsent';

interface AiAssistantToggleCardProps {
  decision: AiDocumentConsentDecision;
  isSaving?: boolean;
  onToggle: (nextEnabled: boolean) => void;
  onPressDetails: () => void;
  compact?: boolean;
}

export const AiAssistantToggleCard: React.FC<AiAssistantToggleCardProps> = ({
  decision,
  isSaving = false,
  onToggle,
  onPressDetails,
  compact = false,
}) => {
  const isEnabled = decision === 'accepted';

  return (
    <View className={compact ? 'py-2 mb-4' : 'py-3 mb-5'}>
      <View className="flex-row items-center justify-between">
        <View className="flex-row items-center flex-1 pr-3">
          <View className="w-11 h-11 rounded-2xl bg-[#1F1E28] border border-white/10 items-center justify-center mr-3.5">
            <GeminiSparkIcon size={20} muted={!isEnabled && decision === 'declined'} tone="gold" />
          </View>
          <View className="flex-1">
            <Text className="text-platinum font-montserrat-bold text-[15px]">
              Lectura con IA
            </Text>
            <Text className="text-ash font-montserrat text-[12px] leading-4 mt-0.5">
              {isEnabled
                ? 'Completa fechas y números automáticamente'
                : decision === 'declined'
                  ? 'Modo manual · activá Gemini para autocompletar'
                  : 'Completa fechas y números automáticamente'}
            </Text>
          </View>
        </View>

        <Switch
          value={isEnabled}
          disabled={isSaving}
          onValueChange={(next) => {
            void Haptics.selectionAsync();
            onToggle(next);
          }}
          trackColor={{ false: '#2A2833', true: '#DFBE73' }}
          thumbColor={THEME_COLORS.platinum}
          accessibilityLabel="Activar o desactivar lectura con inteligencia artificial"
        />
      </View>

      <TouchableOpacity
        onPress={onPressDetails}
        activeOpacity={0.75}
        className="mt-2 self-start ml-[58px]"
        accessibilityRole="button"
        accessibilityLabel="Ver información de Google Gemini y acuerdo de privacidad"
      >
        <Text className="text-gold/85 font-montserrat-semibold text-[11px]">
          Con tecnología Google Gemini · Privacidad (Ley 25.326)
        </Text>
      </TouchableOpacity>
    </View>
  );
};
