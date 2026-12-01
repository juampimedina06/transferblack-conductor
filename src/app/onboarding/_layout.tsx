import React, { useEffect } from 'react';
import { View } from 'react-native';
import { Redirect, router, Stack } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { transferApi } from '../../core/api/transferApi';
import { useAuthStore } from '../../presentation/auth/store/useAuthStore';
import { SkeletonBox } from '../../presentation/components/ui/SkeletonBox';
import { useOnboardingStore } from '../../presentation/onboarding/store/useOnboardingStore';

export default function OnboardingLayout() {
  const user = useAuthStore((state) => state.user);
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const isHydrated = useOnboardingStore((state) => state.isHydrated);
  const activeUserId = useOnboardingStore((state) => state.activeUserId);

  useEffect(() => {
    if (!isAuthenticated || !user?.id) return;

    let isCancelled = false;
    void useOnboardingStore.getState().initUserSession(user.id);

    // Si el usuario ya tiene una solicitud/perfil de conductor en el backend,
    // sacarlo de onboarding hacia la pantalla de revisión o dashboard.
    const checkExistingDriverProfile = async () => {
      try {
        const res = await transferApi.get('/driver/me');
        if (isCancelled) return;
        const approvalStatus = res.data?.data?.driverProfile?.approvalStatus;
        void useOnboardingStore.getState().resetOnboarding();
        if (approvalStatus === 'approved') {
          router.replace('/(home)' as any);
        } else {
          router.replace('/(home)/pending-approval' as any);
        }
      } catch {
        // 404 DRIVER_NOT_FOUND es el caso esperado durante el onboarding
      }
    };

    void checkExistingDriverProfile();

    return () => {
      isCancelled = true;
    };
  }, [isAuthenticated, user?.id]);

  if (!isAuthenticated && !user) {
    return <Redirect href="/auth/login" />;
  }

  if (!isHydrated || (user?.id && activeUserId !== user.id)) {
    return (
      <SafeAreaView className="flex-1 bg-obsidian px-5 pt-4" edges={['top', 'bottom']}>
        <View className="gap-4">
          <View className="flex-row items-center justify-between">
            <SkeletonBox className="h-11 w-11 rounded-full" />
            <SkeletonBox className="h-4 w-24 rounded-md" />
          </View>
          <View className="flex-row gap-2">
            <SkeletonBox className="h-1 flex-1 rounded-full" />
            <SkeletonBox className="h-1 flex-1 rounded-full" />
            <SkeletonBox className="h-1 flex-1 rounded-full" />
          </View>
          <SkeletonBox className="h-9 w-64 rounded-xl mt-4" />
          <SkeletonBox className="h-5 w-full rounded-lg" />
          <SkeletonBox className="h-[52px] w-full rounded-2xl mt-3" />
          <SkeletonBox className="h-[52px] w-full rounded-2xl" />
          <SkeletonBox className="h-[52px] w-full rounded-2xl" />
          <SkeletonBox className="h-[52px] w-full rounded-2xl" />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: '#0A090C' },
      }}
    >
      <Stack.Screen name="profile" />
      <Stack.Screen name="vehicle" />
      <Stack.Screen name="documents" />
    </Stack>
  );
}
