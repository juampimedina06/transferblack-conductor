import React from 'react';
import { View, Text } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { THEME_COLORS } from '@/core/constants/theme';
import { Button } from './ui/Button';

interface RouteErrorFallbackProps {
  onRetry: () => void;
  onGoHome: () => void;
}

export function RouteErrorFallback({ onRetry, onGoHome }: RouteErrorFallbackProps): React.JSX.Element {
  const insets = useSafeAreaInsets();

  return (
    <View
      className="flex-1 items-center justify-center bg-obsidian px-6"
      style={{ paddingTop: insets.top, paddingBottom: insets.bottom }}
    >
      <View className="w-full max-w-sm rounded-3xl bg-surface border border-charcoal p-6 items-center">
        {/* Image slot: Ilustración minimalista para estado de error de pantalla */}
        <View className="w-16 h-16 rounded-2xl bg-[#241E11] border border-gold/40 items-center justify-center mb-4">
          <Ionicons name="warning-outline" size={30} color={THEME_COLORS.gold} />
        </View>
        <Text className="text-center font-display text-2xl text-platinum mb-2">
          Algo no salió como esperábamos
        </Text>
        <Text className="text-center font-montserrat text-sm text-ash leading-5 mb-6">
          Ocurrió un inconveniente al cargar la pantalla. Podés reintentar o regresar al inicio.
        </Text>
        <View className="w-full gap-3">
          <Button label="Reintentar" variant="primary" onPress={onRetry} />
          <Button label="Ir al inicio" variant="secondary" onPress={onGoHome} />
        </View>
      </View>
    </View>
  );
}
