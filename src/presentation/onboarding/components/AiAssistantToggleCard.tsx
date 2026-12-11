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
  const isPending = decision === 'pending';

  return (
    <View className={`${compact ? 'py-3 mb-4' : 'py-3.5 mb-5'} border-y border-white/10`}>
      <View className="flex-row items-center justify-between">
        <View className="flex-row items-center flex-1 pr-3">
          <View className="mr-3">
            <GeminiSparkIcon size={22} muted={!isEnabled && !isPending} />
          </View>
          <View className="flex-1">
            <View className="flex-row items-center flex-wrap gap-2">
              <Text className="text-platinum font-montserrat-bold text-[14px]">
                Lectura con Gemini IA
              </Text>
              <Text
                className={`font-montserrat-bold text-[10px] uppercase tracking-wider ${
                  isEnabled ? 'text-[#8AB4F8]' : 'text-ash'
                }`}
              >
                {isEnabled ? '· Activa' : isPending ? '· Sin elegir' : '· Manual'}
              </Text>
            </View>
            <Text className="text-ash font-montserrat text-[12px] leading-4 mt-0.5">
              {isEnabled
                ? 'Verifica nitidez y completa fechas y números automáticamente.'
                : 'Activá Gemini para leer tus fotos o dejalo apagado para cargar a mano.'}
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
          trackColor={{ false: '#2A2833', true: '#4285F4' }}
          thumbColor={THEME_COLORS.platinum}
          accessibilityLabel="Activar o desactivar autocompletado con Gemini IA"
        />
      </View>

      <TouchableOpacity
        onPress={onPressDetails}
        activeOpacity={0.75}
        className="mt-2 self-start ml-[34px]"
        accessibilityRole="button"
        accessibilityLabel="Ver cómo funciona Gemini IA y el acuerdo de privacidad"
      >
        <Text className="text-[#8AB4F8] font-montserrat-semibold text-[11px]">
          Acuerdo de IA y privacidad (Ley 25.326)
        </Text>
      </TouchableOpacity>
    </View>
  );
};
