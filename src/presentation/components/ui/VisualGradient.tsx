import { useId } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

const GRADIENTS = {
  surface: ['#27242F', '#1A1820'],
  sheet: ['#1E1B25', '#16141C'],
  electrum: ['#F0D893', '#DFBE6A', '#BC9A45'],
  benefit: ['#2A2418', '#16141C', '#16141C'],
} as const;

/** Decorative only; the containing control owns layout, clipping and accessibility. */
export function VisualGradient({ tone = 'surface' }: { tone?: keyof typeof GRADIENTS }) {
  const stops = GRADIENTS[tone];
  const gradientId = `gradient-${useId().replace(/[^\w-]/g, '-')}`;

  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={StyleSheet.absoluteFill}
    >
      <Svg width="100%" height="100%">
        <Defs>
          <LinearGradient id={gradientId} x1="0%" x2={tone === 'benefit' ? '100%' : '0%'} y1="0%" y2="100%">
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
