import React, { useState } from 'react';
import { View, Text, StyleSheet, LayoutChangeEvent } from 'react-native';
import { GestureDetector, Gesture } from 'react-native-gesture-handler';
import Animated, { 
  useAnimatedStyle, 
  useSharedValue, 
  withSpring, 
  runOnJS 
} from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { THEME_COLORS } from '../../../core/constants/theme';

interface SwipeToArriveButtonProps {
  onArrive: () => void;
  isLoading?: boolean;
}

const BUTTON_HEIGHT = 60;
const SWIPEABLE_WIDTH = BUTTON_HEIGHT - 6;

export const SwipeToArriveButton = ({ onArrive, isLoading = false }: SwipeToArriveButtonProps) => {
  const [containerWidth, setContainerWidth] = useState<number>(320);
  const translateX = useSharedValue(0);
  const contextX = useSharedValue(0);
  const [isCompleted, setIsCompleted] = useState(false);

  const maxTranslate = Math.max(0, containerWidth - SWIPEABLE_WIDTH - 6);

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
        translateX.value = withSpring(maxTranslate);
        runOnJS(handleComplete)();
      } else {
        translateX.value = withSpring(0);
      }
    });

  const animatedStyle = useAnimatedStyle(() => {
    return {
      transform: [{ translateX: translateX.value }],
    };
  });

  const onLayout = (e: LayoutChangeEvent) => {
    setContainerWidth(e.nativeEvent.layout.width);
  };

  return (
    <View 
      onLayout={onLayout}
      style={styles.container} 
      className="bg-surface border border-charcoal rounded-full justify-center shadow-xl shadow-black w-full relative overflow-hidden my-2"
    >
      <Text className="absolute self-center text-platinum font-montserrat-bold text-xs tracking-[1.2px] uppercase pl-6">
        {isLoading ? 'Notificando llegada...' : 'Deslizar al llegar'}
      </Text>
      
      <GestureDetector gesture={panGesture}>
        <Animated.View 
          style={[styles.swipeable, animatedStyle]} 
          className="bg-gold rounded-full items-center justify-center shadow-lg shadow-black"
        >
          <Ionicons name="arrow-forward" size={22} color={THEME_COLORS.obsidian} />
        </Animated.View>
      </GestureDetector>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    height: BUTTON_HEIGHT,
    overflow: 'hidden',
    paddingHorizontal: 3,
  },
  swipeable: {
    width: SWIPEABLE_WIDTH,
    height: SWIPEABLE_WIDTH,
    position: 'absolute',
    left: 3,
    top: 3,
    zIndex: 10,
  }
});
