import React, { useId } from 'react';
import { StyleSheet, Switch, Text, TouchableOpacity, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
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

/**
 * Control simple de 1 línea con Switch directo (desactivado por defecto).
 * Si el chofer activa la IA, se ilumina con la paleta Gemini y muestra el acuerdo de privacidad.
 */
export const AiAssistantToggleCard: React.FC<AiAssistantToggleCardProps> = ({
  decision,
  isSaving = false,
  onToggle,
  onPressDetails,
  compact = false,
}) => {
  const isEnabled = decision === 'accepted';
  const bgGradId = `gemini-bg-${useId().replace(/[^\w-]/g, '-')}`;
  const topEdgeGradId = `gemini-edge-${useId().replace(/[^\w-]/g, '-')}`;

  return (
    <View
      style={
        isEnabled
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
              shadowOpacity: 0.28,
              shadowRadius: 8,
              elevation: 4,
            }
      }
      className={`relative overflow-hidden flex-row items-center justify-between rounded-2xl px-3.5 py-2.5 border ${
        isEnabled
          ? 'bg-[#131524] border-[#4285F4]/55'
          : 'bg-[#17161E] border-white/10'
      } ${compact ? 'mb-4' : 'mb-5'}`}
    >
      {/* Degradé y bisel superior Gemini solo cuando está explícitamente activa */}
      {isEnabled && (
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

      <TouchableOpacity
        activeOpacity={0.8}
        onPress={onPressDetails}
        className="flex-row items-center flex-1 pr-3"
        accessibilityRole="button"
        accessibilityLabel="Ver información sobre lectura de documentos con IA"
      >
        <View
          className={`w-8 h-8 rounded-xl border items-center justify-center mr-2.5 ${
            isEnabled
              ? 'bg-[#1A2038] border-[#4285F4]/45'
              : 'bg-[#23212E] border-white/10'
          }`}
        >
          <GeminiSparkIcon size={17} muted={!isEnabled} tone="gemini" />
        </View>
        <View className="flex-1">
          <Text className="text-platinum font-montserrat-bold text-[13px]" numberOfLines={1}>
            Lectura con IA
          </Text>
          <Text
            className={`font-montserrat text-[11px] mt-0.5 ${
              isEnabled ? 'text-[#8AB4F8]' : 'text-ash'
            }`}
            numberOfLines={1}
          >
            {isEnabled ? 'Activa · completa datos automáticamente' : 'Desactivada · carga manual'}
          </Text>
        </View>
      </TouchableOpacity>

      <Switch
        value={isEnabled}
        disabled={isSaving}
        onValueChange={(next) => {
          void Haptics.selectionAsync();
          onToggle(next);
        }}
        trackColor={{ false: '#2A2833', true: '#4285F4' }}
        thumbColor={THEME_COLORS.platinum}
        accessibilityLabel="Activar o desactivar lectura con inteligencia artificial"
      />
    </View>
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
