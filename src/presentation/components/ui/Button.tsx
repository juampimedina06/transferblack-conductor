import React from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  type TouchableOpacityProps,
} from 'react-native';
import { THEME_COLORS } from '../../../core/constants/theme';
import { VisualGradient } from './VisualGradient';

interface ButtonProps extends TouchableOpacityProps {
  label: string;
  variant?: 'primary' | 'secondary' | 'outline' | 'danger';
  isLoading?: boolean;
}

/**
 * Design System V2.1 Pill Button:
 * - Primary: Brushed Electrum gradient (#DFBE6A) with subtle top specular sheen, #0A090C text.
 *   Disabled state uses Grafito Volcánico (#211E29) with Plata Rodio Mate (#9CA1B5) text.
 * - Secondary (Plata Rodio): Mineral #16141C surface with 1px #9CA1B5/50 bevel and #F1F2F6 text.
 * - Danger (Granate Mineral): #2B1219 surface with #F87171 border & text.
 */
export const Button = ({
  label,
  variant = 'primary',
  isLoading,
  disabled,
  style,
  ...props
}: ButtonProps): React.JSX.Element => {
  const isPrimary = variant === 'primary';
  const isDisabledOnly = Boolean(disabled) && !isLoading;

  const getContainerStyle = (): string => {
    if (isPrimary && isDisabledOnly) {
      return 'bg-field border-charcoal border';
    }
    switch (variant) {
      case 'secondary':
        return 'bg-surface border-ash/45 border';
      case 'outline':
        return 'bg-transparent border-gold border';
      case 'danger':
        return 'bg-danger-surface border-danger/55 border';
      case 'primary':
      default:
        return 'bg-gold border-gold-bright/50 border';
    }
  };

  const getTextStyle = (): string => {
    if (isPrimary && isDisabledOnly) {
      return 'text-ash';
    }
    switch (variant) {
      case 'secondary':
        return 'text-platinum';
      case 'outline':
        return 'text-gold';
      case 'danger':
        return 'text-danger';
      case 'primary':
      default:
        return 'text-obsidian';
    }
  };

  const showElectrum = isPrimary && !isDisabledOnly;
  const showSurfaceGrad = variant === 'secondary';
  const showGarnetGrad = variant === 'danger';

  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel={props.accessibilityLabel ?? label}
      accessibilityState={{ disabled: Boolean(disabled || isLoading), busy: Boolean(isLoading) }}
      className={`min-h-14 w-full flex-row items-center justify-center overflow-hidden rounded-full px-5 py-3 ${getContainerStyle()} ${
        isLoading ? 'opacity-85' : !isPrimary && isDisabledOnly ? 'opacity-50' : 'opacity-100'
      }`}
      style={[
        showElectrum
          ? {
              elevation: 3,
              shadowColor: THEME_COLORS.gold,
              shadowOpacity: 0.22,
              shadowRadius: 10,
              shadowOffset: { width: 0, height: 3 },
            }
          : null,
        style,
      ]}
      disabled={disabled || isLoading}
      activeOpacity={0.82}
      {...props}
    >
      {showElectrum ? <VisualGradient tone="electrum" /> : null}
      {showSurfaceGrad ? <VisualGradient tone="surface" /> : null}
      {showGarnetGrad ? <VisualGradient tone="garnet" /> : null}

      {/* Top 1px metallic specular sheen */}
      {showElectrum || showSurfaceGrad ? (
        <View
          pointerEvents="none"
          style={[
            styles.topSheen,
            {
              backgroundColor: showElectrum
                ? 'rgba(255, 255, 255, 0.34)'
                : 'rgba(241, 242, 246, 0.10)',
            },
          ]}
        />
      ) : null}

      {isLoading ? (
        <ActivityIndicator
          color={isPrimary ? THEME_COLORS.obsidian : variant === 'danger' ? THEME_COLORS.danger : THEME_COLORS.gold}
        />
      ) : (
        <View className="flex-row items-center justify-center">
          <Text className={`text-center text-base font-montserrat-semibold tracking-[0.2px] ${getTextStyle()}`}>
            {label}
          </Text>
        </View>
      )}
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  topSheen: {
    position: 'absolute',
    top: 0,
    left: 16,
    right: 16,
    height: 1,
  },
});
