import React from 'react';
import { View } from 'react-native';
import { SkeletonBox } from '@/presentation/components/ui/SkeletonBox';

export const BenefitsSkeleton: React.FC = () => {
  return (
    <View className="px-5 pt-2 gap-4">
      <View className="flex-row gap-2">
        <SkeletonBox className="h-9 w-20 rounded-full" />
        <SkeletonBox className="h-9 w-28 rounded-full" />
        <SkeletonBox className="h-9 w-24 rounded-full" />
      </View>
      <SkeletonBox className="h-40 w-full rounded-3xl" />
      <SkeletonBox className="h-40 w-full rounded-3xl" />
      <SkeletonBox className="h-40 w-full rounded-3xl" />
    </View>
  );
};
