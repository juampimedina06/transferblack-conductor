import React, { useState } from 'react';
import { View, Text, StyleSheet, LayoutChangeEvent } from 'react-native';
import { GestureDetector, Gesture } from 'react-native-gesture-handler';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  runOnJS,
} from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { THEME_COLORS } from '../../../core/constants/theme';
import { VisualGradient } from '../ui/VisualGradient';

interface SwipeToArriveButtonProps {
  onArrive: () => void;
  isLoading?: boolean;
}

const BUTTON_HEIGHT = 60;
const SWIPEABLE_WIDTH = BUTTON_HEIGHT - 8;

/**
 * Brushed Rhodium swipe-action rail matching the Design System V2.1 Visual Assets Board
 * ("LLEGUÉ AL ORIGEN"). Rail turns Esmeralda Mineral (#0F2922) with #34D399 check on completion.
 */
export const SwipeToArriveButton = ({ onArrive, isLoading = false }: SwipeToArriveButtonProps) => {
  const [containerWidth, setContainerWidth] = useState<number>(320);
  const translateX = useSharedValue(0);
  const contextX = useSharedValue(0);
  const [isCompleted, setIsCompleted] = useState(false);

  const maxTranslate = Math.max(0, containerWidth - SWIPEABLE_WIDTH - 8);

  const handleComplete = () => {
    setIsCompleted(true);
    onArrive();
  };

  const panGesture = Gesture.Pan()
    .activeOffsetX([-10, 10])
    .failOffsetY([-10, 10])
    .onStart(() => {
      contextX.value = translateX.value;
    })
    .onUpdate((event) => {
      if (isCompleted || isLoading) return;
      let nextTranslate = contextX.value + event.translationX;
      if (nextTranslate < 0) {
        nextTranslate = 0;
      } else if (nextTranslate > maxTranslate) {
        nextTranslate = maxTranslate;
      }
      translateX.value = nextTranslate;
    })
    .onEnd(() => {
      if (isCompleted || isLoading) return;
      if (translateX.value > maxTranslate * 0.75) {
        translateX.value = withSpring(maxTranslate, { damping: 20, stiffness: 220 });
        runOnJS(handleComplete)();
      } else {
        translateX.value = withSpring(0, { damping: 20, stiffness: 220 });
      }
    });

  const animatedThumbStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value }],
  }));

  const animatedFillStyle = useAnimatedStyle(() => ({
    width: translateX.value + SWIPEABLE_WIDTH + 6,
  }));

  const onLayout = (e: LayoutChangeEvent) => {
    setContainerWidth(e.nativeEvent.layout.width);
  };

  return (
    <View
      onLayout={onLayout}
      style={styles.container}
      className={`w-full relative justify-center overflow-hidden rounded-full border my-2 ${
        isCompleted
          ? 'border-success/50 bg-success-surface'
          : 'border-charcoal bg-surface'
      }`}
    >
      <VisualGradient tone={isCompleted ? 'emerald' : 'field'} />
      <View pointerEvents="none" style={styles.railTopShadow} />

      {!isCompleted ? (
        <Animated.View style={[styles.fillTrack, animatedFillStyle]} pointerEvents="none" />
      ) : null}

      <Text
        className={`absolute self-center font-montserrat-semibold text-xs tracking-[1.2px] uppercase pl-8 ${
          isCompleted ? 'text-success' : 'text-platinum'
        }`}
      >
        {isCompleted ? 'Llegada confirmada' : isLoading ? 'Notificando llegada...' : 'Llegué al origen'}
      </Text>

      <GestureDetector gesture={panGesture}>
        <Animated.View
          style={[styles.swipeable, animatedThumbStyle]}
          className={`overflow-hidden rounded-full items-center justify-center border ${
            isCompleted ? 'border-success/60 bg-success-surface' : 'border-platinum/60 bg-platinum'
          }`}
        >
          <VisualGradient tone={isCompleted ? 'emerald' : 'rhodium'} />
          <View pointerEvents="none" style={styles.thumbSheen} />
          <Ionicons
            name={isCompleted ? 'checkmark-circle' : 'play-forward'}
            size={20}
            color={isCompleted ? THEME_COLORS.success : THEME_COLORS.obsidian}
          />
        </Animated.View>
      </GestureDetector>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    height: BUTTON_HEIGHT,
    paddingHorizontal: 4,
  },
  railTopShadow: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.35)',
  },
  fillTrack: {
    position: 'absolute',
    top: 2,
    bottom: 2,
    left: 2,
    borderRadius: 999,
    backgroundColor: 'rgba(241, 242, 246, 0.10)',
  },
  swipeable: {
    width: SWIPEABLE_WIDTH,
    height: SWIPEABLE_WIDTH,
    position: 'absolute',
    left: 4,
    top: 4,
    zIndex: 10,
    elevation: 3,
    shadowColor: '#000',
    shadowOpacity: 0.35,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
  },
  thumbSheen: {
    position: 'absolute',
    top: 0,
    left: 10,
    right: 10,
    height: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.55)',
  },
});
