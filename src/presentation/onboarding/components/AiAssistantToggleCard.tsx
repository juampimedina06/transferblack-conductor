import React from 'react';
import { Switch, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { THEME_COLORS } from '../../../core/constants/theme';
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
    <View
      className={`rounded-3xl border ${
        isEnabled
          ? 'bg-[#17151F] border-gold/40'
          : 'bg-surface border-charcoal'
      } ${compact ? 'p-3.5 mb-4' : 'p-4 mb-5'}`}
    >
      <View className="flex-row items-center justify-between">
        <View className="flex-row items-center flex-1 pr-3">
          <View
            className={`w-10 h-10 rounded-2xl items-center justify-center mr-3 border ${
              isEnabled
                ? 'bg-gold/15 border-gold/40'
                : 'bg-field border-charcoal'
            }`}
          >
            <Ionicons
              name="sparkles"
              size={19}
              color={isEnabled ? THEME_COLORS.gold : THEME_COLORS.ash}
            />
          </View>
          <View className="flex-1">
            <View className="flex-row items-center flex-wrap gap-1.5">
              <Text className="text-platinum font-montserrat-bold text-[13px]">
                Autocompletado con IA
              </Text>
              <View
                className={`px-2 py-0.5 rounded-full border ${
                  isEnabled
                    ? 'bg-gold/15 border-gold/40'
                    : 'bg-field border-charcoal'
                }`}
              >
                <Text
                  className={`font-montserrat-bold text-[10px] uppercase tracking-wider ${
                    isEnabled ? 'text-gold' : 'text-ash'
                  }`}
                >
                  {isEnabled ? 'Activo' : isPending ? 'Sin elegir' : 'Manual'}
                </Text>
              </View>
            </View>
            <Text className="text-ash font-montserrat text-[11px] leading-4 mt-1">
              {isEnabled
                ? 'Al subir una foto, la IA verifica nitidez y completa fechas y números por vos.'
                : 'Activá la IA para completar datos desde tus fotos, o dejalo apagado para cargar a mano.'}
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
          trackColor={{ false: '#2A2833', true: THEME_COLORS.gold }}
          thumbColor={isEnabled ? THEME_COLORS.obsidian : THEME_COLORS.platinum}
          accessibilityLabel="Activar o desactivar autocompletado con inteligencia artificial"
        />
      </View>

      <TouchableOpacity
        onPress={onPressDetails}
        activeOpacity={0.75}
        className="flex-row items-center mt-2.5 pt-2.5 border-t border-white/10"
        accessibilityRole="button"
        accessibilityLabel="Ver cómo funciona la IA y el acuerdo de privacidad"
      >
        <Ionicons name="shield-checkmark-outline" size={14} color={THEME_COLORS.gold} />
        <Text className="text-gold font-montserrat-semibold text-[11px] ml-1.5">
          Cómo funciona la IA y acuerdo de privacidad (Ley 25.326)
        </Text>
      </TouchableOpacity>
    </View>
  );
};
