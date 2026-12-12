import React, { useCallback, useEffect, useId, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { THEME_COLORS } from '../../../core/constants/theme';
import {
  BannerNotificationType,
  useBannerNotificationStore,
} from '../../notifications/store/useBannerNotificationStore';

interface TopNotificationBannerProps {
  /**
   * Pasar `true` cuando se monta dentro de un `<Modal>` nativo para que el banner
   * quede visible por encima del modal sin duplicarse con el host raíz.
   */
  isModalHost?: boolean;
}

interface BannerVisualConfig {
  icon: keyof typeof Ionicons.glyphMap;
  accentColor: string;
  iconBg: string;
  borderColor: string;
  gradStart: string;
  gradEnd: string;
  topBevelColor: string;
  shadowColor: string;
  ctaMode: 'full-gold' | 'inline-pill';
}

const VISUAL_CONFIG: Record<BannerNotificationType, BannerVisualConfig> = {
  trip: {
    icon: 'checkmark',
    accentColor: '#DFBE73',
    iconBg: 'rgba(223, 190, 115, 0.16)',
    borderColor: 'rgba(223, 190, 115, 0.42)',
    gradStart: '#241F13',
    gradEnd: '#121115',
    topBevelColor: '#DFBE73',
    shadowColor: '#000000',
    ctaMode: 'full-gold',
  },
  payment: {
    icon: 'wallet-outline',
    accentColor: '#2EE68F',
    iconBg: 'rgba(46, 230, 143, 0.14)',
    borderColor: 'rgba(46, 230, 143, 0.36)',
    gradStart: '#0D2B1E',
    gradEnd: '#091A13',
    topBevelColor: '#2EE68F',
    shadowColor: '#000000',
    ctaMode: 'inline-pill',
  },
  success: {
    icon: 'checkmark',
    accentColor: '#2EE68F',
    iconBg: 'rgba(46, 230, 143, 0.14)',
    borderColor: 'rgba(46, 230, 143, 0.34)',
    gradStart: '#0D291D',
    gradEnd: '#0A1913',
    topBevelColor: '#2EE68F',
    shadowColor: '#000000',
    ctaMode: 'inline-pill',
  },
  error: {
    icon: 'warning-outline',
    accentColor: '#F06464',
    iconBg: 'rgba(240, 100, 100, 0.16)',
    borderColor: 'rgba(240, 100, 100, 0.42)',
    gradStart: '#2C1418',
    gradEnd: '#180E11',
    topBevelColor: '#F06464',
    shadowColor: '#000000',
    ctaMode: 'inline-pill',
  },
  warning: {
    icon: 'alert-circle-outline',
    accentColor: '#F5B942',
    iconBg: 'rgba(245, 185, 66, 0.15)',
    borderColor: 'rgba(245, 185, 66, 0.4)',
    gradStart: '#261E10',
    gradEnd: '#141216',
    topBevelColor: '#F5B942',
    shadowColor: '#000000',
    ctaMode: 'inline-pill',
  },
  chat: {
    icon: 'chatbubble-ellipses-outline',
    accentColor: '#60A5FA',
    iconBg: 'rgba(96, 165, 250, 0.15)',
    borderColor: 'rgba(96, 165, 250, 0.38)',
    gradStart: '#121D30',
    gradEnd: '#101219',
    topBevelColor: '#60A5FA',
    shadowColor: '#000000',
    ctaMode: 'inline-pill',
  },
  info: {
    icon: 'information-circle-outline',
    accentColor: '#DFBE73',
    iconBg: 'rgba(223, 190, 115, 0.14)',
    borderColor: 'rgba(255, 255, 255, 0.14)',
    gradStart: '#1A1922',
    gradEnd: '#121217',
    topBevelColor: '#F1F2F6',
    shadowColor: '#000000',
    ctaMode: 'inline-pill',
  },
};

const HIDDEN_Y = -180;
const DISMISS_TRANSLATION_THRESHOLD = -28;
const DISMISS_VELOCITY_THRESHOLD = -350;

export const TopNotificationBanner: React.FC<TopNotificationBannerProps> = ({
  isModalHost = false,
}) => {
  const insets = useSafeAreaInsets();
  const current = useBannerNotificationStore((state) => state.current);
  const microToast = useBannerNotificationStore((state) => state.microToast);
  const progressToast = useBannerNotificationStore((state) => state.progressToast);
  const modalHostCount = useBannerNotificationStore((state) => state.modalHostCount);
  const dismissCurrent = useBannerNotificationStore((state) => state.dismissCurrent);
  const dismissMicroToast = useBannerNotificationStore((state) => state.dismissMicroToast);
  const registerModalHost = useBannerNotificationStore((state) => state.registerModalHost);
  const unregisterModalHost = useBannerNotificationStore((state) => state.unregisterModalHost);

  const bgGradId = `banner-bg-${useId().replace(/[^\w-]/g, '-')}`;
  const bevelGradId = `banner-bevel-${useId().replace(/[^\w-]/g, '-')}`;

  const [isPaused, setIsPaused] = useState(false);
  const translateY = useSharedValue(HIDDEN_Y);
  const opacity = useSharedValue(0);
  const microOpacity = useSharedValue(0);
  const microTranslateY = useSharedValue(16);

  useEffect(() => {
    if (!isModalHost) return;
    registerModalHost();
    return () => {
      unregisterModalHost();
    };
  }, [isModalHost, registerModalHost, unregisterModalHost]);

  const shouldRenderHere = isModalHost || modalHostCount === 0;

  const animateOutAndDismiss = useCallback(() => {
    setIsPaused(false);
    opacity.set(withTiming(0, { duration: 150 }));
    translateY.set(
      withTiming(HIDDEN_Y, { duration: 180 }, (finished) => {
        if (finished) {
          runOnJS(dismissCurrent)();
        }
      })
    );
  }, [dismissCurrent, opacity, translateY]);

  useEffect(() => {
    if (!current || !shouldRenderHere) return;

    translateY.set(HIDDEN_Y);
    opacity.set(0);

    translateY.set(
      withSpring(0, {
        damping: 22,
        stiffness: 250,
        mass: 0.8,
      })
    );
    opacity.set(withTiming(1, { duration: 170 }));
  }, [current, opacity, shouldRenderHere, translateY]);

  useEffect(() => {
    if (!current || !shouldRenderHere || isPaused) return;
    const timer = setTimeout(() => {
      animateOutAndDismiss();
    }, current.durationMs);
    return () => clearTimeout(timer);
  }, [animateOutAndDismiss, current, isPaused, shouldRenderHere]);

  // Micro-toast animado inferior
  useEffect(() => {
    if (!microToast || !shouldRenderHere) return;

    microOpacity.set(0);
    microTranslateY.set(14);
    microOpacity.set(withTiming(1, { duration: 180 }));
    microTranslateY.set(withSpring(0, { damping: 20, stiffness: 260 }));

    const timer = setTimeout(() => {
      microOpacity.set(withTiming(0, { duration: 160 }));
      microTranslateY.set(
        withTiming(12, { duration: 160 }, (finished) => {
          if (finished) {
            runOnJS(dismissMicroToast)();
          }
        })
      );
    }, microToast.durationMs);

    return () => clearTimeout(timer);
  }, [dismissMicroToast, microOpacity, microToast, microTranslateY, shouldRenderHere]);

  const panGesture = useMemo(
    () =>
      Gesture.Pan()
        .onBegin(() => {
          runOnJS(setIsPaused)(true);
        })
        .onUpdate((event) => {
          if (event.translationY < 0) {
            translateY.set(event.translationY);
          } else {
            translateY.set(event.translationY * 0.18);
          }
        })
        .onEnd((event) => {
          const shouldDismiss =
            event.translationY <= DISMISS_TRANSLATION_THRESHOLD ||
            event.velocityY <= DISMISS_VELOCITY_THRESHOLD;

          if (shouldDismiss) {
            runOnJS(animateOutAndDismiss)();
          } else {
            translateY.set(withSpring(0, { damping: 20, stiffness: 260 }));
            runOnJS(setIsPaused)(false);
          }
        })
        .onFinalize(() => {
          runOnJS(setIsPaused)(false);
        }),
    [animateOutAndDismiss, translateY]
  );

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }],
    opacity: opacity.value,
  }));

  const microAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: microTranslateY.value }],
    opacity: microOpacity.value,
  }));

  if (!shouldRenderHere) {
    return null;
  }

  const handleBannerAction = () => {
    if (!current) return;
    const action = current.onPress;
    animateOutAndDismiss();
    if (action) {
      action();
    }
  };

  const visual = current ? VISUAL_CONFIG[current.type] : null;
  const hasAction = Boolean(current?.actionLabel && current?.onPress);
  const showFullWidthCta = Boolean(visual?.ctaMode === 'full-gold' && hasAction);

  return (
    <>
      {/* Top Floating Notification Banner */}
      {current && visual && (
        <View
          pointerEvents="box-none"
          style={[
            styles.topHost,
            { top: Math.max(insets.top, 12) + 8 },
          ]}
        >
          <GestureDetector gesture={panGesture}>
            <Animated.View style={animatedStyle}>
              <Pressable
                onPress={current.onPress && !hasAction ? handleBannerAction : undefined}
                accessibilityRole="alert"
                accessibilityLabel={
                  current.message ? `${current.title}. ${current.message}` : current.title
                }
                style={[
                  styles.bannerShadow,
                  {
                    borderColor: visual.borderColor,
                    shadowColor: visual.shadowColor,
                  },
                ]}
                className="relative overflow-hidden rounded-[22px] border px-4 py-3.5"
              >
                {/* Fondo mineral degradado */}
                <View pointerEvents="none" style={StyleSheet.absoluteFill}>
                  <Svg width="100%" height="100%" preserveAspectRatio="none">
                    <Defs>
                      <LinearGradient id={bgGradId} x1="0%" y1="0%" x2="0%" y2="100%">
                        <Stop offset="0%" stopColor={visual.gradStart} />
                        <Stop offset="100%" stopColor={visual.gradEnd} />
                      </LinearGradient>
                    </Defs>
                    <Rect width="100%" height="100%" fill={`url(#${bgGradId})`} />
                  </Svg>
                </View>

                {/* Bisel especular superior */}
                <View pointerEvents="none" style={styles.topBevel}>
                  <Svg width="100%" height="1.5">
                    <Defs>
                      <LinearGradient id={bevelGradId} x1="0%" y1="0%" x2="100%" y2="0%">
                        <Stop offset="0%" stopColor={visual.topBevelColor} stopOpacity="0" />
                        <Stop offset="50%" stopColor={visual.topBevelColor} stopOpacity="0.65" />
                        <Stop offset="100%" stopColor={visual.topBevelColor} stopOpacity="0" />
                      </LinearGradient>
                    </Defs>
                    <Rect width="100%" height="1.5" fill={`url(#${bevelGradId})`} />
                  </Svg>
                </View>

                <View className="flex-row items-center">
                  {/* Ícono circular */}
                  <View
                    className="w-10 h-10 rounded-full items-center justify-center mr-3"
                    style={{
                      backgroundColor: visual.iconBg,
                      borderWidth: 1,
                      borderColor: visual.borderColor,
                    }}
                  >
                    <Ionicons name={visual.icon} size={19} color={visual.accentColor} />
                  </View>

                  {/* Contenido principal */}
                  <View className="flex-1 pr-2">
                    {current.categoryLabel ? (
                      <Text
                        className="font-montserrat-bold text-[10px] uppercase tracking-[1.3px] mb-0.5"
                        style={{ color: visual.accentColor }}
                        numberOfLines={1}
                      >
                        {current.categoryLabel}
                      </Text>
                    ) : null}

                    {current.categoryLabel || !current.message ? (
                      <Text
                        className="text-platinum font-montserrat-bold text-[14px] leading-5"
                        numberOfLines={2}
                      >
                        {current.title}
                      </Text>
                    ) : (
                      <Text
                        className="text-platinum/85 font-montserrat text-[13px] leading-[19px]"
                        numberOfLines={2}
                      >
                        <Text className="text-platinum font-montserrat-bold">{current.title}</Text>
                        {` · ${current.message}`}
                      </Text>
                    )}

                    {current.categoryLabel && current.message ? (
                      <Text
                        className="text-platinum/75 font-montserrat text-xs mt-0.5 leading-4"
                        numberOfLines={2}
                      >
                        {current.message}
                      </Text>
                    ) : null}
                  </View>

                  {/* Acción inline (ej. "Reintentar") o botón cerrar circular */}
                  {hasAction && !showFullWidthCta ? (
                    <TouchableOpacity
                      onPress={handleBannerAction}
                      activeOpacity={0.85}
                      className="px-3.5 py-2 rounded-full border ml-1"
                      style={{
                        borderColor: visual.borderColor,
                        backgroundColor: visual.iconBg,
                      }}
                      accessibilityRole="button"
                      accessibilityLabel={current.actionLabel}
                    >
                      <Text
                        className="font-montserrat-bold text-xs"
                        style={{ color: visual.accentColor }}
                      >
                        {current.actionLabel}
                      </Text>
                    </TouchableOpacity>
                  ) : (
                    <TouchableOpacity
                      onPress={animateOutAndDismiss}
                      hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                      className="w-7 h-7 rounded-full bg-white/10 items-center justify-center ml-1"
                      accessibilityRole="button"
                      accessibilityLabel="Cerrar notificación"
                    >
                      <Ionicons name="close" size={14} color={THEME_COLORS.ash} />
                    </TouchableOpacity>
                  )}
                </View>

                {/* CTA full-width dorado para avisos accionables de viaje (ej. "Ver ruta") */}
                {showFullWidthCta && current.actionLabel ? (
                  <TouchableOpacity
                    onPress={handleBannerAction}
                    activeOpacity={0.9}
                    className="w-full h-11 rounded-full bg-[#DFBE73] items-center justify-center mt-3.5"
                    accessibilityRole="button"
                    accessibilityLabel={current.actionLabel}
                  >
                    <Text className="text-[#08080A] font-montserrat-bold text-[13px]">
                      {current.actionLabel}
                    </Text>
                  </TouchableOpacity>
                ) : null}
              </Pressable>
            </Animated.View>
          </GestureDetector>
        </View>
      )}

      {/* Barra de progreso inferior para operaciones multi-paso */}
      {progressToast && (
        <View
          pointerEvents="none"
          style={[
            styles.bottomProgressHost,
            { bottom: Math.max(insets.bottom, 12) + (microToast ? 68 : 16) },
          ]}
        >
          <View
            style={styles.bannerShadow}
            className="rounded-2xl bg-[#15141C] border border-white/10 px-4 py-3.5"
          >
            <View className="flex-row items-center justify-between mb-2.5">
              <Text className="text-platinum font-montserrat-bold text-[13px] flex-1 pr-3">
                {progressToast.label}
              </Text>
              {progressToast.stepText ? (
                <Text
                  className="text-ash font-montserrat-semibold text-xs"
                  style={{ fontVariant: ['tabular-nums'] }}
                >
                  {progressToast.stepText}
                </Text>
              ) : null}
            </View>
            <View className="h-1 w-full rounded-full bg-white/10 overflow-hidden">
              <View
                className="h-full rounded-full bg-[#DFBE73]"
                style={{ width: `${Math.max(6, Math.round(progressToast.progress * 100))}%` }}
              />
            </View>
          </View>
        </View>
      )}

      {/* Micro-toast inferior minimalista (ej. "✓ Ubicación compartida") */}
      {microToast && (
        <View
          pointerEvents="none"
          style={[
            styles.microHost,
            { bottom: Math.max(insets.bottom, 12) + 16 },
          ]}
        >
          <Animated.View
            style={[microAnimatedStyle, styles.microShadow]}
            className="flex-row items-center px-4 py-2.5 rounded-full bg-[#181720] border border-white/15"
          >
            <Ionicons
              name={microToast.icon === 'information-circle' ? 'information-circle' : 'checkmark'}
              size={15}
              color={microToast.icon === 'information-circle' ? THEME_COLORS.gold : '#2EE68F'}
            />
            <Text className="text-platinum font-montserrat-semibold text-[13px] ml-2">
              {microToast.text}
            </Text>
          </Animated.View>
        </View>
      )}
    </>
  );
};

const styles = StyleSheet.create({
  topHost: {
    position: 'absolute',
    left: 16,
    right: 16,
    zIndex: 9999,
    elevation: 30,
  },
  bottomProgressHost: {
    position: 'absolute',
    left: 16,
    right: 16,
    zIndex: 9998,
    elevation: 28,
  },
  microHost: {
    position: 'absolute',
    left: 16,
    right: 16,
    alignItems: 'center',
    zIndex: 9998,
    elevation: 28,
  },
  topBevel: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 1.5,
    zIndex: 2,
  },
  bannerShadow: {
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.48,
    shadowRadius: 18,
    elevation: 14,
  },
  microShadow: {
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.42,
    shadowRadius: 12,
    elevation: 10,
  },
});
