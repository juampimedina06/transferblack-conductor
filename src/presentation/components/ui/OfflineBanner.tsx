import React, { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import NetInfo from '@react-native-community/netinfo';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export const OfflineBanner: React.FC = () => {
  const insets = useSafeAreaInsets();
  const [isOffline, setIsOffline] = useState(false);

  useEffect(() => {
    const unsubscribe = NetInfo.addEventListener((state) => {
      const disconnected =
        state.isConnected === false || state.isInternetReachable === false;
      setIsOffline(disconnected);
    });

    return () => {
      unsubscribe();
    };
  }, []);

  if (!isOffline) {
    return null;
  }

  return (
    <View
      pointerEvents="none"
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      style={{ top: Math.max(insets.top, 8) + 4 }}
      className="absolute left-4 right-4 z-[999] flex-row items-center rounded-2xl bg-red-950/95 border border-red-500/50 px-3.5 py-2.5 shadow-lg shadow-black"
    >
      <Ionicons name="cloud-offline-outline" size={18} color="#FCA5A5" />
      <Text className="text-red-100 font-montserrat-semibold text-xs ml-2.5 flex-1">
        Sin conexión a internet. Reintentaremos automáticamente al recuperar señal.
      </Text>
    </View>
  );
};
