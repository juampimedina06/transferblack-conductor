import React, { useId } from 'react';
import { View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

interface MetallicDividerProps {
  tone?: 'gold' | 'rhodium' | 'mineral';
  className?: string;
}

/** 1px horizontal divider with subtle central metallic flare (Design System V2.1). */
export const MetallicDivider = ({
  tone = 'gold',
  className = 'my-4',
}: MetallicDividerProps): React.JSX.Element => {
  const id = `divider-${useId().replace(/[^\w-]/g, '-')}`;
  const centerColor =
    tone === 'gold' ? '#DFBE6A' : tone === 'rhodium' ? '#F1F2F6' : '#2E2B38';
  const peakOpacity = tone === 'gold' ? 0.72 : tone === 'rhodium' ? 0.28 : 0.9;

  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      className={`h-[1px] w-full ${className}`}
    >
      <Svg width="100%" height="1">
        <Defs>
          <LinearGradient id={id} x1="0%" y1="0%" x2="100%" y2="0%">
            <Stop offset="0%" stopColor={centerColor} stopOpacity="0" />
            <Stop offset="20%" stopColor={centerColor} stopOpacity={peakOpacity * 0.35} />
            <Stop offset="50%" stopColor={centerColor} stopOpacity={peakOpacity} />
            <Stop offset="80%" stopColor={centerColor} stopOpacity={peakOpacity * 0.35} />
            <Stop offset="100%" stopColor={centerColor} stopOpacity="0" />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="1" fill={`url(#${id})`} />
      </Svg>
    </View>
  );
};
