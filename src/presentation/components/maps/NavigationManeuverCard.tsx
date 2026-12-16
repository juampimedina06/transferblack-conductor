import React from 'react';
import { Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { TurnByTurnEvent } from '@googlemaps/react-native-navigation-sdk';

import {
  formatNavigationDistance,
  resolveManeuverVisual,
} from '@/presentation/maps/utils/navigationFormatting';

export interface NavigationManeuverCardProps {
  turnByTurn: TurnByTurnEvent | null;
  fallbackStreet?: string | null;
  onHeightChange?: (height: number) => void;
}

/**
 * Tarjeta superior negra minimalista estilo Uber con maniobra, distancia y calle
 * alimentada por `setOnTurnByTurn` del Google Navigation SDK.
 */
export const NavigationManeuverCard: React.FC<NavigationManeuverCardProps> = ({
  turnByTurn,
  fallbackStreet,
  onHeightChange,
}) => {
  const insets = useSafeAreaInsets();
  const currentStep = turnByTurn?.currentStep;
  const maneuverVisual = resolveManeuverVisual(currentStep?.maneuver);
  const distanceLabel = formatNavigationDistance(
    turnByTurn?.distanceToCurrentStepMeters ?? currentStep?.distanceFromPrevStepMeters
  );
  const streetLabel =
    currentStep?.simpleRoadName?.trim() ||
    currentStep?.fullRoadName?.trim() ||
    currentStep?.instruction?.trim() ||
    fallbackStreet?.trim() ||
    maneuverVisual.label;

  const nextStep = turnByTurn?.getRemainingSteps?.[0];
  const nextStepVisual = nextStep ? resolveManeuverVisual(nextStep.maneuver) : null;

  return (
    <View
      pointerEvents="box-none"
      className="absolute top-0 left-0 right-0 z-50 px-4"
      style={{ paddingTop: Math.max(insets.top, 12) + 6 }}
      onLayout={(e) => {
        onHeightChange?.(Math.ceil(e.nativeEvent.layout.height));
      }}
    >
      <View
        className="rounded-3xl bg-[#0D0D10] border border-white/10 px-4 py-3.5"
        style={{
          shadowColor: '#000000',
          shadowOffset: { width: 0, height: 8 },
          shadowOpacity: 0.35,
          shadowRadius: 16,
          elevation: 10,
        }}
        accessibilityRole="header"
        accessibilityLabel={`${distanceLabel}, ${maneuverVisual.label}, ${streetLabel}`}
      >
        <View className="flex-row items-center">
          <View className="w-12 h-12 rounded-2xl bg-white/10 items-center justify-center mr-3.5">
            <Ionicons name={maneuverVisual.icon} size={26} color="#FFFFFF" />
          </View>

          <View className="flex-1">
            <Text
              className="text-white font-display text-2xl leading-7 tracking-tight"
              style={{ fontVariant: ['tabular-nums'] }}
              numberOfLines={1}
            >
              {distanceLabel}
            </Text>
            <Text
              className="text-white/85 font-montserrat-semibold text-sm mt-0.5 leading-5"
              numberOfLines={2}
            >
              {streetLabel}
            </Text>
          </View>
        </View>

        {nextStepVisual && nextStep?.simpleRoadName ? (
          <View className="mt-2.5 pt-2.5 border-t border-white/10 flex-row items-center">
            <Text className="text-white/55 font-montserrat-semibold text-[11px] uppercase tracking-wider mr-2">
              Luego
            </Text>
            <Ionicons name={nextStepVisual.icon} size={13} color="#CBD5E1" />
            <Text
              className="text-white/75 font-montserrat text-xs ml-1.5 flex-1"
              numberOfLines={1}
            >
              {nextStep.simpleRoadName}
            </Text>
          </View>
        ) : null}
      </View>
    </View>
  );
};
