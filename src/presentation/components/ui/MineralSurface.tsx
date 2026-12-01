import React, { useId } from 'react';
import { StyleSheet, View, type ViewProps } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { VisualGradient, type VisualGradientTone } from './VisualGradient';

interface MineralSurfaceProps extends ViewProps {
  children: React.ReactNode;
  tone?: VisualGradientTone;
  /** Adds a subtle top metallic bevel flare (gold or rhodium) for focal sheets and hero cards. */
  accent?: 'none' | 'rhodium' | 'gold';
  className?: string;
}

/**
 * Layered mineral container (Design System V2.1):
 * Subtle vertical mineral gradient + crisp 1px #2E2B38 bevel + fine top inner highlight.
 * Intentionally avoids heavy black drop-shadows.
 */
export const MineralSurface = ({
  children,
  tone = 'surface',
  accent = 'rhodium',
  className = '',
  style,
  ...props
}: MineralSurfaceProps): React.JSX.Element => {
  const accentId = `accent-${useId().replace(/[^\w-]/g, '-')}`;
  const peakColor = accent === 'gold' ? '#DFBE6A' : '#F1F2F6';
  const peakOpacity = accent === 'gold' ? 0.65 : 0.14;

  return (
    <View
      {...props}
      className={`relative overflow-hidden border border-charcoal bg-surface ${className}`}
      style={style}
    >
      <VisualGradient tone={tone} />
      {accent !== 'none' ? (
        <View
          pointerEvents="none"
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={styles.topAccent}
        >
          <Svg width="100%" height="1">
            <Defs>
              <LinearGradient id={accentId} x1="0%" y1="0%" x2="100%" y2="0%">
                <Stop offset="0%" stopColor={peakColor} stopOpacity="0" />
                <Stop offset="25%" stopColor={peakColor} stopOpacity={peakOpacity * 0.45} />
                <Stop offset="50%" stopColor={peakColor} stopOpacity={peakOpacity} />
                <Stop offset="75%" stopColor={peakColor} stopOpacity={peakOpacity * 0.45} />
                <Stop offset="100%" stopColor={peakColor} stopOpacity="0" />
              </LinearGradient>
            </Defs>
            <Rect width="100%" height="1" fill={`url(#${accentId})`} />
          </Svg>
        </View>
      ) : null}
      {children}
    </View>
  );
};

const styles = StyleSheet.create({
  topAccent: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 1,
    zIndex: 2,
  },
});
