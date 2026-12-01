import React from 'react';
import { TouchableOpacity, Text, ActivityIndicator, TouchableOpacityProps, View } from 'react-native';
import { THEME_COLORS } from '../../../core/constants/theme';
import { VisualGradient } from './VisualGradient';

interface ButtonProps extends TouchableOpacityProps {
  label: string;
  variant?: 'primary' | 'secondary' | 'outline' | 'danger';
  isLoading?: boolean;
}

export const Button = ({
  label,
  variant = 'primary',
  isLoading,
  disabled,
  style,
  ...props
}: ButtonProps): React.JSX.Element => {
  const getContainerStyle = (): string => {
    switch (variant) {
      case 'secondary':
        return 'bg-charcoal border-transparent';
      case 'outline':
        return 'bg-transparent border-gold border';
      case 'danger':
        return 'bg-danger/10 border-danger/40 border';
      case 'primary':
      default:
        return 'bg-gold border-platinum/20 border';
    }
  };

  const getTextStyle = (): string => {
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

  const isPrimary = variant === 'primary';

  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel={props.accessibilityLabel ?? label}
      className={`min-h-14 w-full flex-row items-center justify-center overflow-hidden rounded-full px-4 py-3 ${getContainerStyle()} ${
        disabled || isLoading ? 'opacity-50' : 'opacity-100'
      }`}
      style={[
        isPrimary
          ? {
              elevation: 3,
              shadowColor: THEME_COLORS.gold,
              shadowOpacity: 0.3,
              shadowRadius: 8,
              shadowOffset: { width: 0, height: 3 },
            }
          : null,
        style,
      ]}
      disabled={disabled || isLoading}
      activeOpacity={0.8}
      {...props}
    >
      {isPrimary ? <VisualGradient tone="electrum" /> : null}
      {isLoading ? (
        <ActivityIndicator color={isPrimary ? THEME_COLORS.obsidian : THEME_COLORS.gold} />
      ) : (
        <View className="flex-row items-center justify-center">
          <Text className={`text-center text-lg font-montserrat-bold ${getTextStyle()}`}>{label}</Text>
        </View>
      )}
    </TouchableOpacity>
  );
};