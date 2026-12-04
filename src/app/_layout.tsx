import * as Sentry from "@sentry/react-native";
import * as SplashScreen from "expo-splash-screen";
import { router, Stack, type ErrorBoundaryProps } from "expo-router";
import { useFonts } from "expo-font";
import { useEffect } from "react";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { QueryProvider } from "../presentation/providers/QueryProvider";
import { usePushNotifications } from "../presentation/hooks/usePushNotifications";
import { ensureDefaultNotificationChannels } from "../core/notifications/notification-channel";
import { RouteErrorFallback } from "../presentation/components/RouteErrorFallback";
import { TopNotificationBanner } from "../presentation/components/ui/TopNotificationBanner";
import { OfflineBanner } from "../presentation/components/ui/OfflineBanner";
import { BackgroundLocationDisclosureModal } from "../presentation/components/location/BackgroundLocationDisclosureModal";
import { registerLogoutCleanup } from "../presentation/auth/store/useAuthStore";
import { useWalletStore } from "../presentation/wallet/store/useWalletStore";
import { useDriverStatusStore } from "../presentation/driver/store/useDriverStatusStore";
import { useDrivingTimeStore } from "../presentation/driver/store/useDrivingTimeStore";
import { useLocationStore } from "../presentation/maps/store/useLocationStore";
import { useSafetyStore } from "../presentation/safety/store/useSafetyStore";
import { usePeerAlertStore } from "../presentation/safety/store/usePeerAlertStore";
import { useIssuedVouchersStore } from "../presentation/benefits/store/useIssuedVouchersStore";
import { useDriverTripStore } from "../presentation/trip/store/useDriverTripStore";
import { socket } from "../core/socket/socket";
import { pushNotificationService } from "../core/push/services/pushNotificationService";
import { stopBackgroundLocationTracking } from "../core/location/tasks/backgroundLocationTask";
import { driverOverlay } from "../core/overlay/driverOverlay";
import "../global.css";

const sentryDsn = process.env.EXPO_PUBLIC_SENTRY_DSN;

Sentry.init({
    dsn: sentryDsn,
    enabled: Boolean(sentryDsn),
    sendDefaultPii: false,
    tracesSampleRate: __DEV__ ? 0.2 : 0.25,
});

// Mantiene el splash nativo hasta que las fuentes e inicialización estén listas
void SplashScreen.preventAutoHideAsync();

// Pre-configura los canales de notificación en Android sin bloquear render
void ensureDefaultNotificationChannels();

registerLogoutCleanup(async () => {
    const trip = useDriverTripStore.getState().activeTrip;
    const isTripLive = !!trip && trip.status !== 'completed' && trip.status !== 'cancelled';

    useDriverTripStore.getState().setIsAvailable(false);
    if (!isTripLive) {
        await stopBackgroundLocationTracking();
    }
    await driverOverlay.hideOfferOverlay();
    await driverOverlay.hideFloatingBubble();
    if (socket.connected) {
        socket.disconnect();
    }
    await pushNotificationService.revoke();
    useWalletStore.getState().clearWallet();
    useDriverStatusStore.getState().resetDriverStatus();
    useDrivingTimeStore.getState().resetDrivingTime();
    useLocationStore.getState().clearLocationHistory();
    useSafetyStore.getState().clearBlockedPassengers();
    usePeerAlertStore.getState().resetPeerAlerts();
    useIssuedVouchersStore.getState().clearIssuedVouchers();
    if (!isTripLive) {
        useDriverTripStore.getState().setActiveTrip(null);
    }
});

function PushNotificationRoot() {
    usePushNotifications();
    return null;
}

const Layout = () => {
    const [fontsLoaded, fontError] = useFonts({
        // Legacy alias names are kept so every existing `fontFamily` resolves to the new DM Sans typography.
        Montserrat_400Regular: require('../../assets/fonts/DMSans_400Regular.ttf'),
        Montserrat_500Medium: require('../../assets/fonts/DMSans_500Medium.ttf'),
        Montserrat_600SemiBold: require('../../assets/fonts/DMSans_600SemiBold.ttf'),
        Montserrat_700Bold: require('../../assets/fonts/DMSans_700Bold.ttf'),
        Syne_700Bold: require('../../assets/fonts/Syne_700Bold.ttf'),
    });

    const fontsReady = fontsLoaded || fontError !== null;

    useEffect(() => {
        if (fontsReady) {
            SplashScreen.hideAsync().catch(() => {});
        }
    }, [fontsReady]);

    if (!fontsReady) {
        return null;
    }

    return (
        <GestureHandlerRootView style={{ flex: 1 }}>
            <QueryProvider>
                <PushNotificationRoot />
                <Stack
                    screenOptions={{
                        headerShown: false,
                    }}
                />
                <TopNotificationBanner />
                <OfflineBanner />
                <BackgroundLocationDisclosureModal />
            </QueryProvider>
        </GestureHandlerRootView>
    );
};

export default Sentry.wrap(Layout);

/**
 * ErrorBoundary de nivel raíz para evitar que cualquier excepción de render
 * o hook no atrapado cierre el proceso nativo de la aplicación en Release.
 */
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
    useEffect(() => {
        Sentry.captureException(error);
        console.error('Error de render en la raíz de la app:', error);
    }, [error]);

    return (
        <RouteErrorFallback
            onRetry={() => void retry()}
            onGoHome={() => router.replace('/auth/login' as any)}
        />
    );
}