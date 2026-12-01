import React from 'react';
import { View, ViewProps, StyleSheet, Platform } from 'react-native';
import { cssInterop } from 'nativewind';
import { AmbientGlow } from './AmbientGlow';

export type GlassVariant = 'default' | 'elevated' | 'gold' | 'danger' | 'success';

export interface LiquidGlassContainerProps extends ViewProps {
  children?: React.ReactNode;
  variant?: GlassVariant;
  intensity?: 'subtle' | 'medium' | 'deep';
  glow?: boolean;
  highlight?: boolean;
}

export const LiquidGlassContainer: React.FC<LiquidGlassContainerProps> = ({
  children,
  variant = 'default',
  intensity = 'medium',
  glow = true,
  highlight = true,
  style,
  ...props
}) => {
  const getVariantStyles = () => {
    switch (variant) {
      case 'gold':
        return styles.goldVariant;
      case 'elevated':
        return styles.elevatedVariant;
      case 'danger':
        return styles.dangerVariant;
      case 'success':
        return styles.successVariant;
      default:
        return styles.defaultVariant;
    }
  };

  const getHighlightColor = () => {
    switch (variant) {
      case 'gold':
        return 'rgba(223, 190, 106, 0.45)';
      case 'danger':
        return 'rgba(248, 113, 113, 0.45)';
      case 'success':
        return 'rgba(52, 211, 153, 0.45)';
      default:
        return 'rgba(255, 255, 255, 0.22)';
    }
  };

  const getGlowColorHex = () => {
    switch (variant) {
      case 'gold':
        return '#DFBE6A';
      case 'danger':
        return '#F87171';
      case 'success':
        return '#34D399';
      default:
        return '#FFFFFF';
    }
  };

  const getGlowOpacity = () => {
    switch (variant) {
      case 'gold':
      case 'danger':
      case 'success':
        return 0.16;
      default:
        return 0.07;
    }
  };

  return (
    <View
      style={[styles.container, getVariantStyles(), style]}
      {...props}
    >
      {/* Specular Top Edge Light Refraction */}
      {highlight && (
        <View
          style={[
            styles.specularHighlight,
            { backgroundColor: getHighlightColor() },
          ]}
          pointerEvents="none"
        />
      )}

      {/* Ambient Depth Flare with smooth radial gradient */}
      {glow && (
        <AmbientGlow
          position="top-right"
          height={140}
          color={getGlowColorHex()}
          opacity={getGlowOpacity()}
        />
      )}

      {children}
    </View>
  );
};

cssInterop(LiquidGlassContainer, {
  className: 'style',
});

const styles = StyleSheet.create({
  container: {
    borderRadius: 24,
    borderWidth: 1,
    overflow: 'hidden',
    position: 'relative',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 10 },
        shadowOpacity: 0.5,
        shadowRadius: 18,
      },
      android: {
        elevation: 4,
      },
    }),
  },
  defaultVariant: {
    backgroundColor: 'rgba(22, 20, 28, 0.94)',
    borderColor: '#2E2B38',
  },
  elevatedVariant: {
    backgroundColor: 'rgba(33, 30, 41, 0.96)',
    borderColor: '#3A3647',
  },
  goldVariant: {
    backgroundColor: 'rgba(22, 20, 28, 0.95)',
    borderColor: 'rgba(223, 190, 106, 0.42)',
  },
  dangerVariant: {
    backgroundColor: 'rgba(41, 18, 22, 0.94)',
    borderColor: 'rgba(248, 113, 113, 0.38)',
  },
  successVariant: {
    backgroundColor: 'rgba(11, 38, 28, 0.94)',
    borderColor: 'rgba(52, 211, 153, 0.38)',
  },
  specularHighlight: {
    position: 'absolute',
    top: 0,
    left: 20,
    right: 20,
    height: 1,
    zIndex: 10,
  },
});
