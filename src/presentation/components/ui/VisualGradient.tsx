import { useId } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

export const VISUAL_GRADIENTS = {
  surface: ['#24212D', '#18161F', '#16141C'],
  sheet: ['#201D28', '#16141C', '#121017'],
  field: ['#1A1721', '#211E29'],
  electrum: ['#F3DF9E', '#DFBE6A', '#BA9844'],
  rhodium: ['#F1F2F6', '#C8CCD8', '#8F95A8'],
  benefit: ['#2B2416', '#19161E', '#16141C'],
  emerald: ['#14372D', '#0F2922'],
  garnet: ['#381720', '#2B1219'],
  amber: ['#3A2A11', '#2E210D'],
} as const;

export type VisualGradientTone = keyof typeof VISUAL_GRADIENTS;

/** Decorative only; the containing control owns layout, clipping and accessibility. */
export function VisualGradient({
  tone = 'surface',
  horizontal = false,
}: {
  tone?: VisualGradientTone;
  horizontal?: boolean;
}) {
  const stops = VISUAL_GRADIENTS[tone];
  const gradientId = `gradient-${useId().replace(/[^\w-]/g, '-')}`;
  const isDiagonal = tone === 'benefit' || tone === 'rhodium';

  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={StyleSheet.absoluteFill}
    >
      <Svg width="100%" height="100%">
        <Defs>
          <LinearGradient
            id={gradientId}
            x1="0%"
            y1="0%"
            x2={horizontal || isDiagonal ? '100%' : '0%'}
            y2={horizontal ? '0%' : '100%'}
          >
            {stops.map((color, index) => (
              <Stop key={index} offset={index / (stops.length - 1)} stopColor={color} />
            ))}
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill={`url(#${gradientId})`} />
      </Svg>
    </View>
  );
}
