import React from 'react';
import { Text, View } from 'react-native';
import { VisualGradient } from './VisualGradient';

export type StatusPillVariant = 'electrum' | 'rhodium' | 'emerald' | 'amber' | 'garnet';

interface StatusPillProps {
  label: string;
  variant?: StatusPillVariant;
  icon?: React.ReactNode;
  className?: string;
}

/**
 * Metallic status badge / indicator matching the V2.1 Visual Assets Board:
 * - electrum: brushed gold gradient with #0A090C bold text
 * - rhodium: mineral #16141C with fine metallic border and #DFBE6A text
 * - emerald / amber / garnet: semantic mineral backgrounds with crisp 1px bevels
 */
export const StatusPill = ({
  label,
  variant = 'rhodium',
  icon,
  className = '',
}: StatusPillProps): React.JSX.Element => {
  const containerStyles: Record<StatusPillVariant, string> = {
    electrum: 'border-gold-bright/50 bg-gold',
    rhodium: 'border-ash/40 bg-surface',
    emerald: 'border-success/35 bg-success-surface',
    amber: 'border-warning/35 bg-warning-surface',
    garnet: 'border-danger/35 bg-danger-surface',
  };

  const textStyles: Record<StatusPillVariant, string> = {
    electrum: 'text-obsidian font-display',
    rhodium: 'text-gold font-montserrat-semibold',
    emerald: 'text-success font-montserrat-semibold',
    amber: 'text-warning font-montserrat-semibold',
    garnet: 'text-danger font-montserrat-semibold',
  };

  const gradientTone =
    variant === 'electrum'
      ? 'electrum'
      : variant === 'emerald'
        ? 'emerald'
        : variant === 'amber'
          ? 'amber'
          : variant === 'garnet'
            ? 'garnet'
            : 'surface';

  return (
    <View
      className={`relative flex-row items-center gap-1.5 overflow-hidden rounded-full border px-3 py-1 ${containerStyles[variant]} ${className}`}
    >
      <VisualGradient tone={gradientTone} />
      {icon}
      <Text className={`text-[11px] uppercase tracking-[0.08em] ${textStyles[variant]}`}>
        {label}
      </Text>
    </View>
  );
};
