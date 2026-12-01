import React, { useId } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Stop } from 'react-native-svg';

interface MetallicAvatarRingProps {
  size: number;
  active?: boolean;
  children: React.ReactNode;
}

const ACTIVE_STOPS = [
  { offset: '0%', color: '#F3DF9E' },
  { offset: '45%', color: '#DFBE6A' },
  { offset: '78%', color: '#9CA1B5' },
  { offset: '100%', color: '#F1F2F6' },
] as const;

const INACTIVE_STOPS = [
  { offset: '0%', color: '#3E3A4B' },
  { offset: '100%', color: '#2E2B38' },
] as const;

/**
 * Dual-tone brushed Electrum-to-Rhodium circular ring (Visual Assets Board V2.1).
 * Uses a 2px metallic gradient stroke when active/VIP and a 1px mineral bevel when inactive.
 */
export const MetallicAvatarRing = ({
  size,
  active = true,
  children,
}: MetallicAvatarRingProps): React.JSX.Element => {
  const id = `avatar-ring-${useId().replace(/[^\w-]/g, '-')}`;
  const strokeWidth = active ? 2 : 1;
  const innerInset = active ? 3 : 2;
  const innerSize = Math.max(0, size - innerInset * 2);
  const radius = (size - strokeWidth) / 2;
  const stops = active ? ACTIVE_STOPS : INACTIVE_STOPS;

  return (
    <View
      style={{ width: size, height: size }}
      className="relative items-center justify-center rounded-full bg-surface"
    >
      <Svg width={size} height={size} style={StyleSheet.absoluteFill} pointerEvents="none">
        <Defs>
          <LinearGradient id={id} x1="0%" y1="0%" x2="100%" y2="100%">
            {stops.map((stop) => (
              <Stop key={stop.offset} offset={stop.offset} stopColor={stop.color} />
            ))}
          </LinearGradient>
        </Defs>
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={`url(#${id})`}
          strokeWidth={strokeWidth}
          fill="none"
        />
      </Svg>
      <View
        style={{
          width: innerSize,
          height: innerSize,
          borderRadius: innerSize / 2,
        }}
        className="overflow-hidden bg-field items-center justify-center"
      >
        {children}
      </View>
    </View>
  );
};
