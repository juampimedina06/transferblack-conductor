import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Text, View } from 'react-native';

export interface RateLimitBannerProps {
  message?: string | null;
  secondsLeft?: number;
  className?: string;
}

export const RateLimitBanner: React.FC<RateLimitBannerProps> = ({
  message,
  secondsLeft,
  className = '',
}): React.JSX.Element => {
  const displayMessage =
    message ??
    (typeof secondsLeft === 'number'
      ? `Demasiados intentos. Esperá ${secondsLeft} ${
          secondsLeft === 1 ? 'segundo' : 'segundos'
        } antes de volver a intentar`
      : 'Demasiados intentos. Por favor esperá antes de volver a intentar.');

  return (
    <View
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      className={`flex-row items-center bg-[#261E0F] border border-gold/40 rounded-2xl px-4 py-3 mb-4 ${className}`}
    >
      <View className="w-8 h-8 rounded-xl bg-gold/15 border border-gold/30 items-center justify-center mr-3">
        <Ionicons name="time-outline" size={18} color="#DFBE6A" />
      </View>
      <Text className="flex-1 text-platinum font-montserrat-medium text-xs leading-5">
        {displayMessage}
      </Text>
    </View>
  );
};
