import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, TouchableOpacity, View, type TouchableOpacityProps } from 'react-native';
import { THEME_COLORS } from '../../../core/constants/theme';
import { VisualGradient } from './VisualGradient';

interface CircleIconButtonProps extends Omit<TouchableOpacityProps, 'children'> {
  icon?: React.ComponentProps<typeof Ionicons>['name'];
  accessibilityLabel: string;
  iconColor?: string;
}

/** Round 44pt mineral icon button with subtle metallic top rim (Design System V2.1). */
export const CircleIconButton = ({
  icon = 'arrow-back',
  iconColor = THEME_COLORS.platinum,
  className,
  style,
  ...props
}: CircleIconButtonProps): React.JSX.Element => (
  <TouchableOpacity
    accessibilityRole="button"
    activeOpacity={0.8}
    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
    className={`relative h-11 w-11 items-center justify-center overflow-hidden rounded-full border border-charcoal bg-surface ${className ?? ''}`}
    style={[
      {
        elevation: 2,
        shadowColor: '#000',
        shadowOpacity: 0.28,
        shadowRadius: 8,
        shadowOffset: { width: 0, height: 3 },
      },
      style,
    ]}
    {...props}
  >
    <VisualGradient tone="surface" />
    <View pointerEvents="none" style={styles.topRim} />
    <Ionicons name={icon} size={21} color={iconColor} />
  </TouchableOpacity>
);

const styles = StyleSheet.create({
  topRim: {
    position: 'absolute',
    top: 0,
    left: 8,
    right: 8,
    height: 1,
    backgroundColor: 'rgba(241, 242, 246, 0.14)',
  },
});
