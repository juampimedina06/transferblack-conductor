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
      className="absolute left-4 right-4 z-[999] flex-row items-center rounded-3xl bg-[#291216] border border-danger/45 px-4 py-3 shadow-lg shadow-black"
    >
      <View className="w-8 h-8 rounded-xl bg-danger/15 items-center justify-center mr-3">
        <Ionicons name="cloud-offline-outline" size={18} color="#F87171" />
      </View>
      <Text className="text-platinum font-montserrat-semibold text-xs flex-1 leading-4">
        Sin conexión a internet. Reintentaremos automáticamente al recuperar señal.
      </Text>
    </View>
  );
};
