import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { TouchableOpacity, type TouchableOpacityProps } from 'react-native';
import { THEME_COLORS } from '../../../core/constants/theme';

interface CircleIconButtonProps extends Omit<TouchableOpacityProps, 'children'> {
  icon?: React.ComponentProps<typeof Ionicons>['name'];
  accessibilityLabel: string;
  iconColor?: string;
}

/** Round 44pt icon button used for back / header actions across screens. */
export const CircleIconButton = ({
  icon = 'arrow-back',
  iconColor = THEME_COLORS.platinum,
  className,
  ...props
}: CircleIconButtonProps): React.JSX.Element => (
  <TouchableOpacity
    accessibilityRole="button"
    activeOpacity={0.8}
    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
    className={`h-11 w-11 items-center justify-center rounded-full border border-charcoal bg-field ${className ?? ''}`}
    style={{
      elevation: 3,
      shadowColor: '#000',
      shadowOpacity: 0.4,
      shadowRadius: 6,
      shadowOffset: { width: 0, height: 3 },
    }}
    {...props}
  >
    <Ionicons name={icon} size={22} color={iconColor} />
  </TouchableOpacity>
);
