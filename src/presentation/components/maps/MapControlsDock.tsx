import React, { useEffect } from 'react';
import { Dimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { Gesture, GestureDetector, TouchableOpacity } from 'react-native-gesture-handler';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { THEME_COLORS } from '../../../core/constants/theme';
import { MineralSurface } from '../ui/MineralSurface';

interface MapControlsDockProps {
  isPolyline: boolean;
  onTogglePolyline: () => void;
  showRedZones: boolean;
  onToggleRedZones: () => void;
  redZonesCount?: number;
  isFollowingUser: boolean;
  onToggleFollowUser: () => void;
  onRecenter: () => void;
  bottomOffset?: number;
}

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

export const MapControlsDock = ({
  isPolyline,
  onTogglePolyline,
  showRedZones,
  onToggleRedZones,
  redZonesCount = 0,
  isFollowingUser,
  onToggleFollowUser,
  onRecenter,
  bottomOffset,
}: MapControlsDockProps) => {
  const targetBottom = (bottomOffset && bottomOffset > 0 ? bottomOffset : 90) + 16;
  const animatedBottom = useSharedValue(targetBottom);

  const translateX = useSharedValue(0);
  const translateY = useSharedValue(0);
  const contextX = useSharedValue(0);
  const contextY = useSharedValue(0);

  useEffect(() => {
    animatedBottom.value = withSpring(targetBottom, {
      damping: 18,
      stiffness: 150,
      mass: 0.8,
    });
  }, [targetBottom, animatedBottom]);

  const panGesture = Gesture.Pan()
    .activeOffsetX([-8, 8])
    .activeOffsetY([-8, 8])
    .onStart(() => {
      contextX.value = translateX.value;
      contextY.value = translateY.value;
    })
    .onUpdate((event) => {
      translateX.value = contextX.value + event.translationX;
      translateY.value = contextY.value + event.translationY;
    })
    .onEnd(() => {
      // Boundaries: right=16, bottom=animatedBottom
      const minX = -(SCREEN_WIDTH - 54 - 28);
      const maxX = 6;
      const minY = -(SCREEN_HEIGHT - targetBottom - 160);
      const maxY = 20;

      if (translateX.value < minX) {
        translateX.value = withSpring(minX, { damping: 18, stiffness: 200 });
      } else if (translateX.value > maxX) {
        translateX.value = withSpring(maxX, { damping: 18, stiffness: 200 });
      }

      if (translateY.value < minY) {
        translateY.value = withSpring(minY, { damping: 18, stiffness: 200 });
      } else if (translateY.value > maxY) {
        translateY.value = withSpring(maxY, { damping: 18, stiffness: 200 });
      }
    });

  const animatedStyle = useAnimatedStyle(() => ({
    bottom: animatedBottom.value,
    transform: [
      { translateX: translateX.value },
      { translateY: translateY.value },
    ],
  }));

  return (
    <GestureDetector gesture={panGesture}>
      <Animated.View
        className="absolute right-4 z-40 items-center"
        style={animatedStyle}
      >
        <MineralSurface
          tone="surface"
          accent="rhodium"
          className="w-[50px] rounded-full items-center py-2.5"
        >
          {/* Button 1: Toggle Red Zones Layer */}
          <TouchableOpacity
            activeOpacity={0.75}
            onPress={() => {
              void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              onToggleRedZones();
            }}
            className="w-11 h-11 rounded-full items-center justify-center mb-1"
            accessibilityRole="button"
            accessibilityLabel={
              showRedZones
                ? `Ocultar capa de zonas rojas (${redZonesCount} activas)`
                : 'Mostrar capa de zonas rojas'
            }
          >
            <Ionicons
              name={showRedZones ? 'warning' : 'warning-outline'}
              size={20}
              color={showRedZones ? '#EF4444' : THEME_COLORS.ash}
            />
          </TouchableOpacity>

          {/* Button 2: Toggle Route Polyline */}
          <TouchableOpacity
            activeOpacity={0.75}
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              onTogglePolyline();
            }}
            className="w-11 h-11 rounded-full items-center justify-center"
            accessibilityRole="button"
            accessibilityLabel={isPolyline ? 'Ocultar ruta' : 'Mostrar ruta'}
          >
            <Ionicons
              name={isPolyline ? 'eye-outline' : 'eye-off-outline'}
              size={20}
              color={isPolyline ? THEME_COLORS.gold : THEME_COLORS.ash}
            />
          </TouchableOpacity>

          {/* Button 2: Toggle Follow Driver */}
          <TouchableOpacity
            activeOpacity={0.75}
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              onToggleFollowUser();
            }}
            className="w-11 h-11 rounded-full items-center justify-center my-1"
            accessibilityRole="button"
            accessibilityLabel={isFollowingUser ? 'Desactivar seguimiento' : 'Activar seguimiento'}
          >
            <Ionicons
              name={isFollowingUser ? 'navigate' : 'navigate-outline'}
              size={20}
              color={isFollowingUser ? THEME_COLORS.gold : THEME_COLORS.ash}
            />
          </TouchableOpacity>

          {/* Button 3: Recenter Map */}
          <TouchableOpacity
            activeOpacity={0.75}
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              onRecenter();
            }}
            className="w-11 h-11 rounded-full items-center justify-center"
            accessibilityRole="button"
            accessibilityLabel="Centrar mapa en mi ubicación"
          >
            <Ionicons
              name="locate-outline"
              size={20}
              color={THEME_COLORS.gold}
            />
          </TouchableOpacity>
        </MineralSurface>
      </Animated.View>
    </GestureDetector>
  );
};
