import React from 'react';
import { View } from 'react-native';
import { SkeletonBox } from '@/presentation/components/ui/SkeletonBox';

export function ProfileSkeleton() {
  return (
    <View className="px-5 pt-3">
      {/* Identity Row Skeleton */}
      <View className="flex-row items-center pb-5">
        <SkeletonBox className="w-[82px] h-[82px] rounded-full mr-4" />
        <View className="flex-1 gap-2">
          <SkeletonBox className="h-3 w-28 rounded-md" />
          <SkeletonBox className="h-6 w-44 rounded-md" />
          <SkeletonBox className="h-3.5 w-48 rounded-md" />
        </View>
      </View>

      <SkeletonBox className="h-[1px] w-full mb-5" />

      {/* 2-Column Stats & Docs Grid Skeleton */}
      <View className="flex-row gap-3 mb-4">
        <View className="flex-1 rounded-3xl bg-surface border border-charcoal p-4 min-h-[132px] justify-between">
          <SkeletonBox className="h-3 w-20 rounded-md" />
          <SkeletonBox className="h-9 w-24 rounded-lg" />
          <SkeletonBox className="h-3 w-24 rounded-md" />
        </View>
        <View className="flex-1 rounded-3xl bg-surface border border-charcoal p-4 min-h-[132px] justify-between">
          <SkeletonBox className="h-3 w-24 rounded-md" />
          <SkeletonBox className="h-6 w-16 rounded-md" />
          <SkeletonBox className="h-6 w-28 rounded-md" />
        </View>
      </View>

      {/* Vehicle Card Skeleton */}
      <View className="rounded-3xl bg-surface border border-charcoal p-5 mb-4">
        <View className="flex-row items-center justify-between mb-4">
          <SkeletonBox className="h-3 w-28 rounded-md" />
          <SkeletonBox className="h-7 w-20 rounded-xl" />
        </View>
        <View className="flex-row items-center">
          <SkeletonBox className="w-12 h-12 rounded-2xl mr-3.5" />
          <View className="flex-1 gap-2">
            <SkeletonBox className="h-5 w-40 rounded-md" />
            <SkeletonBox className="h-3.5 w-32 rounded-md" />
          </View>
        </View>
      </View>

      {/* 2-Column Quick Actions Skeleton */}
      <View className="flex-row gap-3 mb-7">
        <View className="flex-1 rounded-3xl bg-surface border border-charcoal p-4 min-h-[136px] justify-between">
          <View className="flex-row items-center justify-between">
            <SkeletonBox className="w-6 h-6 rounded-full" />
            <SkeletonBox className="h-6 w-16 rounded-full" />
          </View>
          <View className="gap-1.5">
            <SkeletonBox className="h-4 w-28 rounded-md" />
            <SkeletonBox className="h-3 w-32 rounded-md" />
          </View>
        </View>
        <View className="flex-1 rounded-3xl bg-surface border border-charcoal p-4 min-h-[136px] justify-between">
          <View className="flex-row items-center justify-between">
            <SkeletonBox className="w-6 h-6 rounded-full" />
            <SkeletonBox className="h-6 w-12 rounded-full" />
          </View>
          <View className="gap-1.5">
            <SkeletonBox className="h-4 w-20 rounded-md" />
            <SkeletonBox className="h-3 w-28 rounded-md" />
          </View>
        </View>
      </View>

      {/* Logout Pill Skeleton */}
      <SkeletonBox className="h-14 w-full rounded-full" />
    </View>
  );
}
