import React, { useEffect, useId } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { GeminiSparkIcon } from './GeminiSparkIcon';

interface GeminiScanningCardProps {
  title?: string;
  subtitle?: string;
}

/**
 * Tarjeta de estado "Analizando con Gemini IA..." con efecto de respiración
 * en paleta Gemini (#4285F4 → #9B72CB → #D96570), estrella animada y barrido shimmer en UI thread.
 */
export const GeminiScanningCard: React.FC<GeminiScanningCardProps> = ({
  title = 'Analizando con Gemini IA...',
  subtitle = 'Verificando nitidez y extrayendo los datos del documento.',
}) => {
  const bgId = `gemini-scan-bg-${useId().replace(/[^\w-]/g, '-')}`;
  const barId = `gemini-scan-bar-${useId().replace(/[^\w-]/g, '-')}`;
  const edgeId = `gemini-scan-edge-${useId().replace(/[^\w-]/g, '-')}`;

  const sparkRotation = useSharedValue(0);
  const sparkScale = useSharedValue(1);
  const auraOpacity = useSharedValue(0.45);
  const shimmerTranslateX = useSharedValue(-160);

  useEffect(() => {
    sparkRotation.value = withRepeat(
      withTiming(360, { duration: 4200, easing: Easing.linear }),
      -1,
      false
    );

    sparkScale.value = withRepeat(
      withSequence(
        withTiming(1.14, { duration: 900, easing: Easing.inOut(Easing.ease) }),
        withTiming(0.94, { duration: 900, easing: Easing.inOut(Easing.ease) })
      ),
      -1,
      true
    );

    auraOpacity.value = withRepeat(
      withSequence(
        withTiming(0.95, { duration: 1100, easing: Easing.inOut(Easing.ease) }),
        withTiming(0.4, { duration: 1100, easing: Easing.inOut(Easing.ease) })
      ),
      -1,
      true
    );

    shimmerTranslateX.value = withRepeat(
      withTiming(260, { duration: 1450, easing: Easing.inOut(Easing.cubic) }),
      -1,
      false
    );
  }, [auraOpacity, shimmerTranslateX, sparkRotation, sparkScale]);

  const sparkStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${sparkRotation.value}deg` }, { scale: sparkScale.value }],
  }));

  const auraStyle = useAnimatedStyle(() => ({
    opacity: auraOpacity.value,
  }));

  const shimmerStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: shimmerTranslateX.value }],
  }));

  return (
    <View
      style={styles.cardShadow}
      className="relative overflow-hidden rounded-[24px] p-6 bg-[#111322] border border-[#4285F4]/50 items-center justify-center"
    >
      {/* Fondo con respiración suave en paleta Gemini */}
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, auraStyle]}>
        <Svg width="100%" height="100%" preserveAspectRatio="none">
          <Defs>
            <LinearGradient id={bgId} x1="0%" y1="0%" x2="100%" y2="100%">
              <Stop offset="0%" stopColor="#4285F4" stopOpacity="0.28" />
              <Stop offset="50%" stopColor="#9B72CB" stopOpacity="0.22" />
              <Stop offset="100%" stopColor="#D96570" stopOpacity="0.18" />
            </LinearGradient>
          </Defs>
          <Rect width="100%" height="100%" fill={`url(#${bgId})`} />
        </Svg>
      </Animated.View>

      {/* Bisel superior luminoso Gemini */}
      <View pointerEvents="none" style={styles.topEdge}>
        <Svg width="100%" height="2">
          <Defs>
            <LinearGradient id={edgeId} x1="0%" y1="0%" x2="100%" y2="0%">
              <Stop offset="0%" stopColor="#4285F4" stopOpacity="0.15" />
              <Stop offset="35%" stopColor="#4285F4" stopOpacity="1" />
              <Stop offset="68%" stopColor="#9B72CB" stopOpacity="0.95" />
              <Stop offset="100%" stopColor="#D96570" stopOpacity="0.25" />
            </LinearGradient>
          </Defs>
          <Rect width="100%" height="2" fill={`url(#${edgeId})`} />
        </Svg>
      </View>

      {/* Estrella de Gemini animada con halo */}
      <View className="w-14 h-14 rounded-full bg-[#181D36] border border-[#4285F4]/50 items-center justify-center mb-3.5">
        <Animated.View style={sparkStyle}>
          <GeminiSparkIcon size={28} tone="gemini" />
        </Animated.View>
      </View>

      <Text className="text-platinum font-montserrat-bold text-[15px] text-center">
        {title}
      </Text>
      <Text className="text-[#B8C4E0] font-montserrat text-xs mt-1.5 text-center leading-4 px-2">
        {subtitle}
      </Text>

      {/* Barra shimmer estilo Gemini */}
      <View className="w-48 h-1.5 rounded-full bg-white/10 overflow-hidden mt-4">
        <Animated.View style={[styles.shimmerBeam, shimmerStyle]}>
          <Svg width="140" height="6">
            <Defs>
              <LinearGradient id={barId} x1="0%" y1="0%" x2="100%" y2="0%">
                <Stop offset="0%" stopColor="#4285F4" stopOpacity="0" />
                <Stop offset="30%" stopColor="#4285F4" stopOpacity="1" />
                <Stop offset="65%" stopColor="#9B72CB" stopOpacity="1" />
                <Stop offset="100%" stopColor="#D96570" stopOpacity="0" />
              </LinearGradient>
            </Defs>
            <Rect width="140" height="6" rx="3" fill={`url(#${barId})`} />
          </Svg>
        </Animated.View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  cardShadow: {
    shadowColor: '#4285F4',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3,
    shadowRadius: 18,
    elevation: 9,
  },
  topEdge: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 2,
    zIndex: 2,
  },
  shimmerBeam: {
    width: 140,
    height: 6,
  },
});
