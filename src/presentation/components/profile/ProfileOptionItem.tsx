import React from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { THEME_COLORS } from '@/core/constants/theme';

interface ProfileOptionItemProps {
  title: string;
  subtitle?: string;
  iconName: keyof typeof Ionicons.glyphMap;
  onPress: () => void;
  badge?: string;
  showDivider?: boolean;
}

export function ProfileOptionItem({
  title,
  subtitle,
  iconName,
  onPress,
  badge,
  showDivider = false,
}: ProfileOptionItemProps) {
  return (
    <TouchableOpacity
      activeOpacity={0.7}
      onPress={() => {
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        onPress();
      }}
      accessibilityRole="button"
      accessibilityLabel={title}
      className="px-4 py-3.5 flex-row items-center justify-between"
      style={
        showDivider
          ? { borderBottomWidth: 1, borderBottomColor: THEME_COLORS.charcoal }
          : undefined
      }
    >
      <View className="flex-row items-center flex-1 mr-3">
        <View className="w-9 h-9 rounded-xl bg-field border border-charcoal items-center justify-center mr-3.5">
          <Ionicons name={iconName} size={18} color={THEME_COLORS.gold} />
        </View>
        <View className="flex-1">
          <Text className="text-platinum font-montserrat-semibold text-sm">
            {title}
          </Text>
          {subtitle ? (
            <Text className="text-ash font-montserrat text-xs mt-0.5" numberOfLines={1}>
              {subtitle}
            </Text>
          ) : null}
        </View>
      </View>

      <View className="flex-row items-center">
        {badge ? (
          <View className="px-2.5 py-0.5 rounded-full bg-success/10 border border-success/30 mr-2">
            <Text className="text-success font-montserrat-semibold text-[11px]">
              {badge}
            </Text>
          </View>
        ) : null}
        <Ionicons name="chevron-forward" size={16} color={THEME_COLORS.ashMuted} />
      </View>
    </TouchableOpacity>
  );
}
