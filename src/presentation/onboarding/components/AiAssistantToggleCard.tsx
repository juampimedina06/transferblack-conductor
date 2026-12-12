import React, { useId } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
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
 * dentro del modal dedicado (`AiDocumentConsentModal`), destacando con la paleta Gemini cuando está activo.
 */
export const AiAssistantToggleCard: React.FC<AiAssistantToggleCardProps> = ({
  decision,
  isSaving = false,
  onPressDetails,
  compact = false,
}) => {
  const isEnabled = decision === 'accepted';
  const isDeclined = decision === 'declined';
  const isHighlighted = !isDeclined;

  const bgGradId = `gemini-bg-${useId().replace(/[^\w-]/g, '-')}`;
  const topEdgeGradId = `gemini-edge-${useId().replace(/[^\w-]/g, '-')}`;

  return (
    <TouchableOpacity
      activeOpacity={0.85}
      disabled={isSaving}
      onPress={() => {
        void Haptics.selectionAsync();
        onPressDetails();
      }}
      style={
        isHighlighted
          ? {
              shadowColor: '#4285F4',
              shadowOffset: { width: 0, height: 6 },
              shadowOpacity: 0.28,
              shadowRadius: 14,
              elevation: 7,
            }
          : {
              shadowColor: '#000000',
              shadowOffset: { width: 0, height: 4 },
              shadowOpacity: 0.3,
              shadowRadius: 8,
              elevation: 4,
            }
      }
      className={`relative overflow-hidden flex-row items-center justify-between rounded-2xl px-3.5 py-2.5 border ${
        isHighlighted
          ? 'bg-[#131524] border-[#4285F4]/50'
          : 'bg-[#17161E] border-white/10'
      } ${compact ? 'mb-4' : 'mb-5'}`}
      accessibilityRole="button"
      accessibilityLabel="Configurar lectura de documentos con inteligencia artificial"
    >
      {/* Degradé de fondo y bisel superior en paleta Gemini cuando está activo */}
      {isHighlighted && (
        <>
          <View pointerEvents="none" style={StyleSheet.absoluteFill}>
            <Svg width="100%" height="100%" preserveAspectRatio="none">
              <Defs>
                <LinearGradient id={bgGradId} x1="0%" y1="0%" x2="100%" y2="100%">
                  <Stop offset="0%" stopColor="#4285F4" stopOpacity="0.22" />
                  <Stop offset="55%" stopColor="#9B72CB" stopOpacity="0.16" />
                  <Stop offset="100%" stopColor="#D96570" stopOpacity="0.12" />
                </LinearGradient>
              </Defs>
              <Rect width="100%" height="100%" fill={`url(#${bgGradId})`} />
            </Svg>
          </View>
          <View pointerEvents="none" style={styles.topEdge}>
            <Svg width="100%" height="1.5">
              <Defs>
                <LinearGradient id={topEdgeGradId} x1="0%" y1="0%" x2="100%" y2="0%">
                  <Stop offset="0%" stopColor="#4285F4" stopOpacity="0.1" />
                  <Stop offset="35%" stopColor="#4285F4" stopOpacity="0.9" />
                  <Stop offset="68%" stopColor="#9B72CB" stopOpacity="0.85" />
                  <Stop offset="100%" stopColor="#D96570" stopOpacity="0.25" />
                </LinearGradient>
              </Defs>
              <Rect width="100%" height="1.5" fill={`url(#${topEdgeGradId})`} />
            </Svg>
          </View>
        </>
      )}

      <View className="flex-row items-center flex-1 pr-2">
        <View
          className={`w-8 h-8 rounded-xl border items-center justify-center mr-2.5 ${
            isHighlighted
              ? 'bg-[#1A2038] border-[#4285F4]/45'
              : 'bg-[#23212E] border-white/10'
          }`}
        >
          <GeminiSparkIcon size={17} muted={isDeclined} tone="gemini" />
        </View>
        <Text className="text-platinum font-montserrat-bold text-[13px]" numberOfLines={1}>
          Lectura con IA
        </Text>
        <View
          className={`w-1.5 h-1.5 rounded-full mx-2 ${
            isEnabled ? 'bg-[#4285F4]' : isDeclined ? 'bg-white/30' : 'bg-[#9B72CB]'
          }`}
        />
        <Text
          className={`font-montserrat-bold text-[12px] flex-1 ${
            isEnabled ? 'text-[#8AB4F8]' : isDeclined ? 'text-ash' : 'text-[#C5A3F7]'
          }`}
          numberOfLines={1}
        >
          {isEnabled ? 'Activa' : isDeclined ? 'Modo manual' : 'Elegir modo'}
        </Text>
      </View>

      <View className="flex-row items-center">
        <Text
          className={`font-montserrat-semibold text-[11px] mr-1 ${
            isHighlighted ? 'text-[#8AB4F8]' : 'text-ash'
          }`}
        >
          Cambiar
        </Text>
        <Ionicons
          name="chevron-forward"
          size={14}
          color={isHighlighted ? '#8AB4F8' : THEME_COLORS.ash}
        />
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  topEdge: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 1.5,
    zIndex: 2,
  },
});
