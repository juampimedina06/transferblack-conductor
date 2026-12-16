import React, { useEffect, useRef, useState } from 'react';
import { Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Stack, router, usePathname, Redirect } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { transferApi } from '@/core/api/transferApi';
import type { UserProfile } from '@/core/auth/interface/auth.interface';
import { THEME_COLORS } from '@/core/constants/theme';
import { useAuthStore } from '@/presentation/auth/store/useAuthStore';
import { Button } from '@/presentation/components/ui/Button';
import { useOnboardingStore } from '@/presentation/onboarding/store/useOnboardingStore';
import { NavigationSdkProvider } from '@/presentation/providers/NavigationSdkProvider';

interface CachedDriverRoutingState {
  userId: string;
  hasDriverRole: boolean;
  isApproved: boolean;
  hasScheduledMeeting: boolean;
  checkedAt: number;
}

const CACHE_TTL_MS = 30_000;

export default function HomeLayout() {
  const user = useAuthStore((state) => state.user);
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const pathname = usePathname();
  const cachedStateRef = useRef<CachedDriverRoutingState | null>(null);
  const [allowedUserId, setAllowedUserId] = useState<string | null>(null);
  const [checkError, setCheckError] = useState(false);
  const [isRetrying, setIsRetrying] = useState(false);
  const [retryNonce, setRetryNonce] = useState(0);
  const [trackedUserId, setTrackedUserId] = useState<string | undefined>(user?.id);

  if (trackedUserId !== user?.id) {
    setTrackedUserId(user?.id);
    setAllowedUserId(null);
    setCheckError(false);
    setIsRetrying(false);
  }

  useEffect(() => {
    if (!isAuthenticated || !user?.id) {
      cachedStateRef.current = null;
      return;
    }

    // No ejecutar el guard de (home) si el router ya está saliendo hacia onboarding o auth
    if (pathname.startsWith('/onboarding') || pathname.startsWith('/auth')) {
      return;
    }

    let isCancelled = false;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;

    const applyRoutingDecision = async (state: CachedDriverRoutingState) => {
      if (isCancelled) return;
      setCheckError(false);
      setIsRetrying(false);

      if (state.isApproved) {
        setAllowedUserId(state.userId);
        if (pathname.includes('confirmed-appointment') || pathname.includes('pending-approval')) {
          router.replace('/(home)' as any);
        }
        return;
      }

      if (state.hasDriverRole) {
        setAllowedUserId(state.userId);
        if (state.hasScheduledMeeting) {
          if (!pathname.includes('confirmed-appointment')) {
            router.replace('/confirmed-appointment' as any);
          }
          return;
        }

        if (!pathname.includes('pending-approval')) {
          router.replace('/pending-approval' as any);
        }
        return;
      }

      setAllowedUserId(null);
      await useOnboardingStore.getState().initUserSession(state.userId);
      if (isCancelled) return;
      const onboardingState = useOnboardingStore.getState();

      if (onboardingState.currentStep === 3 || onboardingState.vehicleData !== null) {
        router.replace('/onboarding/documents' as any);
      } else if (onboardingState.currentStep === 2 || onboardingState.profileData !== null) {
        router.replace('/onboarding/vehicle' as any);
      } else {
        router.replace('/onboarding/profile' as any);
      }
    };

    const checkOnboardingStatus = async () => {
      const now = Date.now();
      const cached = cachedStateRef.current;
      const isWaitingScreen =
        pathname.includes('confirmed-appointment') || pathname.includes('pending-approval');

      if (
        cached &&
        cached.userId === user.id &&
        cached.isApproved &&
        !isWaitingScreen &&
        now - cached.checkedAt < CACHE_TTL_MS
      ) {
        await applyRoutingDecision(cached);
        return;
      }

      try {
        const response = await transferApi.get('/users/me');
        if (isCancelled || !useAuthStore.getState().isAuthenticated) return;
        const profile = response.data.data;

        useAuthStore.getState().updateUser(response.data);

        let hasDriverRole = Boolean(profile.roles?.includes('driver'));
        let isApproved =
          profile.approvalStatus === 'approved' ||
          profile.approvalStatus === 'suspended_debt';
        let hasScheduledMeeting = false;

        if (hasDriverRole) {
          try {
            const driverResponse = await transferApi.get('/driver/me');
            const driverProfile = driverResponse.data?.data?.driverProfile;
            if (
              driverProfile?.approvalStatus === 'approved' ||
              driverProfile?.approvalStatus === 'suspended_debt'
            ) {
              isApproved = true;
            } else if (
              driverProfile?.approvalStatus === 'pending' ||
              driverProfile?.approvalStatus === 'rejected'
            ) {
              isApproved = false;
            }
          } catch (driverErr: any) {
            // Si el backend devuelve 404 (DRIVER_NOT_FOUND), el usuario aún no completó el alta de conductor
            if (driverErr?.response?.status === 404) {
              hasDriverRole = false;
              isApproved = false;
            } else {
              // Error transitorio (timeout, 5xx, etc.): no expulsar a pending-approval; reintentar
              throw driverErr;
            }
          }
        }

        if (hasDriverRole && !isApproved) {
          try {
            const meetingResponse = await transferApi.get('/driver/meeting');
            const meetingData = meetingResponse.data?.data || meetingResponse.data;
            if (meetingData && (meetingData.id || meetingData._id)) {
              hasScheduledMeeting = true;
            }
          } catch {
            // No meeting scheduled
          }
        }

        const nextState: CachedDriverRoutingState = {
          userId: user.id,
          hasDriverRole,
          isApproved,
          hasScheduledMeeting,
          checkedAt: Date.now(),
        };
        cachedStateRef.current = nextState;

        await applyRoutingDecision(nextState);
      } catch (error) {
        console.error('Error comprobando estado de onboarding en HomeLayout', error);
        if (isCancelled || !useAuthStore.getState().isAuthenticated) return;

        setIsRetrying(false);

        const currentUser = useAuthStore.getState().user as
          | (UserProfile & { approvalStatus?: string })
          | null;
        if (
          currentUser?.id === user.id &&
          (currentUser.approvalStatus === 'approved' ||
            currentUser.approvalStatus === 'suspended_debt') &&
          currentUser.roles?.includes('driver')
        ) {
          setCheckError(false);
          setAllowedUserId(user.id);
          return;
        }

        setCheckError(true);

        // Si falló por timeout o red y el componente sigue montado, reintentamos tras 4s para recuperar estado
        if (retryTimer) {
          clearTimeout(retryTimer);
        }
        retryTimer = setTimeout(() => {
          retryTimer = null;
          if (!isCancelled && useAuthStore.getState().isAuthenticated) {
            void checkOnboardingStatus();
          }
        }, 4000);
      }
    };

    void checkOnboardingStatus();

    return () => {
      isCancelled = true;
      if (retryTimer) {
        clearTimeout(retryTimer);
        retryTimer = null;
      }
    };
  }, [user?.id, isAuthenticated, pathname, retryNonce]);

  const handleRetry = (): void => {
    setIsRetrying(true);
    setRetryNonce((prev) => prev + 1);
  };

  // Guard de seguridad: si no hay usuario ni sesión autenticada, redirigir al login
  if (!isAuthenticated || !user) {
    return <Redirect href="/auth/login" />;
  }

  // Evita montar el dashboard y disparar queries de /driver/me antes de resolver si el usuario debe ir a onboarding
  if (allowedUserId !== user.id) {
    if (checkError) {
      return (
        <SafeAreaView
          edges={['top', 'bottom']}
          className="flex-1 bg-obsidian items-center justify-center px-6"
        >
          <View className="w-full max-w-sm rounded-3xl bg-surface border border-charcoal p-6 items-center">
            <View className="w-14 h-14 rounded-2xl bg-field border border-gold/30 items-center justify-center mb-4">
              <Ionicons name="cloud-offline-outline" size={26} color={THEME_COLORS.gold} />
            </View>
            <Text className="text-platinum font-display text-lg text-center mb-2">
              No pudimos verificar tu cuenta
            </Text>
            <Text className="text-ash font-montserrat text-sm text-center leading-5 mb-6">
              Verificá tu conexión a internet e intentá nuevamente para ingresar.
            </Text>
            <Button
              label="Reintentar"
              variant="primary"
              isLoading={isRetrying}
              onPress={handleRetry}
            />
          </View>
        </SafeAreaView>
      );
    }

    return <View className="flex-1 bg-obsidian" />;
  }

  return (
    <NavigationSdkProvider>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="confirmed-appointment/index" />
        <Stack.Screen name="pending-approval/index" />
        <Stack.Screen name="wallet/index" />
        <Stack.Screen name="wallet/payout-method" />
        <Stack.Screen name="wallet/payout-history" />
        <Stack.Screen name="scheduled-trips/index" />
        <Stack.Screen name="chat/index" options={{ headerShown: false }} />
        <Stack.Screen name="profile/index" />
        <Stack.Screen name="profile/change-vehicle" />
        <Stack.Screen name="profile/settings" />
        <Stack.Screen name="profile/settings-alerts" />
        <Stack.Screen name="profile/settings-safety" />
        <Stack.Screen name="profile/settings-permissions" />
        <Stack.Screen name="profile/navigation" />
        <Stack.Screen name="profile/benefits" />
      </Stack>
    </NavigationSdkProvider>
  );
}
