import React from 'react';
import { Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { THEME_COLORS } from '@/core/constants/theme';
import {
  resolveKnownTripPreferences,
  type TripPreferenceDisplay,
} from '@/core/trip/utils/tripPreferences';

interface TripPreferencesRowProps {
  preferences?: readonly unknown[] | null;
  variant?: 'compact' | 'detail';
  className?: string;
}

const getChipStyle = (
  emphasis: TripPreferenceDisplay['emphasis']
): { container: string; iconColor: string; text: string } => {
  if (emphasis === 'highlight') {
    return {
      container: 'bg-warning-surface border-gold/70',
      iconColor: THEME_COLORS.gold,
      text: 'text-gold font-montserrat-bold',
    };
  }
  if (emphasis === 'accent') {
    return {
      container: 'bg-field border-gold/40',
      iconColor: THEME_COLORS.gold,
      text: 'text-platinum font-montserrat-semibold',
    };
  }
  return {
    container: 'bg-field border-charcoal',
    iconColor: THEME_COLORS.ash,
    text: 'text-platinum/85 font-montserrat-medium',
  };
};

/**
 * Renders known passenger preferences as icon + text badges.
 * Unknown codes are ignored silently; returns null when no known preferences exist.
 */
export const TripPreferencesRow: React.FC<TripPreferencesRowProps> = ({
  preferences,
  variant = 'detail',
  className = '',
}) => {
  const items = resolveKnownTripPreferences(preferences);
  if (items.length === 0) {
    return null;
  }

  const isCompact = variant === 'compact';

  return (
    <View
      className={`flex-row flex-wrap items-center gap-1.5 ${className}`}
      accessibilityRole="list"
      accessibilityLabel="Preferencias del pasajero"
    >
      {items.map((item) => {
        const chipStyle = getChipStyle(item.emphasis);
        const label = isCompact && item.emphasis === 'neutral' ? item.shortLabel : item.label;
        return (
          <View
            key={item.code}
            accessibilityLabel={item.label}
            className={`flex-row items-center rounded-full border ${
              isCompact ? 'px-2.5 py-1' : 'px-3 py-1'
            } ${chipStyle.container}`}
          >
            <Ionicons
              name={item.icon}
              size={isCompact ? 12 : 13}
              color={chipStyle.iconColor}
            />
            <Text
              className={`${isCompact ? 'text-[11px]' : 'text-xs'} ml-1.5 ${chipStyle.text}`}
              numberOfLines={1}
            >
              {label}
            </Text>
          </View>
        );
      })}
    </View>
  );
};
