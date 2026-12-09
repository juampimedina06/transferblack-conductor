import React from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { THEME_COLORS } from '@/core/constants/theme';
import type { CatalogPromotionItem } from '@/core/benefits/interface/benefits.interface';
import {
  formatBenefitDate,
  formatDiscountBadge,
} from '@/core/benefits/utils/benefits.utils';
import { MineralSurface } from '@/presentation/components/ui/MineralSurface';
import { StatusPill } from '@/presentation/components/ui/StatusPill';

interface BenefitCardProps {
  promotion: CatalogPromotionItem;
  hasActiveVoucher?: boolean;
  hasRedeemedVoucher?: boolean;
  onPress: (promotion: CatalogPromotionItem) => void;
}

export const BenefitCard: React.FC<BenefitCardProps> = ({
  promotion,
  hasActiveVoucher = false,
  hasRedeemedVoucher = false,
  onPress,
}) => {
  const discountBadge = formatDiscountBadge(promotion.discountType, promotion.discountValue);
  const categoryLabel = promotion.merchant.category || 'Beneficio';
  const isSoldOut = promotion.remainingStock !== null && promotion.remainingStock <= 0;

  return (
    <TouchableOpacity
      activeOpacity={0.85}
      onPress={() => {
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        onPress(promotion);
      }}
      accessibilityRole="button"
      accessibilityLabel={`${promotion.merchant.name}: ${promotion.title}, ${discountBadge}`}
      className="mb-3.5"
    >
      <MineralSurface
        tone="benefit"
        accent={promotion.targetAudience === 'DRIVER' ? 'gold' : 'rhodium'}
        className="rounded-3xl p-4"
      >
        <View className="flex-row items-start justify-between">
          {/* Logo comercio + datos principales */}
          <View className="flex-row items-center flex-1 mr-3">
            <View className="w-14 h-14 rounded-2xl bg-field border border-charcoal items-center justify-center overflow-hidden mr-3.5">
              {promotion.merchant.logoUrl ? (
                <Image
                  source={{ uri: promotion.merchant.logoUrl }}
                  style={{ width: 56, height: 56 }}
                  contentFit="cover"
                  transition={180}
                />
              ) : (
                <Ionicons name="storefront-outline" size={24} color={THEME_COLORS.gold} />
              )}
            </View>

            <View className="flex-1">
              <Text
                className="text-ash font-montserrat-semibold text-[11px] uppercase tracking-[1.2px]"
                numberOfLines={1}
              >
                {categoryLabel}
              </Text>
              <Text
                className="text-platinum font-montserrat-bold text-[15px] mt-0.5"
                numberOfLines={1}
              >
                {promotion.merchant.name}
              </Text>
              <Text
                className="text-platinum/85 font-montserrat text-xs mt-1 leading-4"
                numberOfLines={2}
              >
                {promotion.title}
              </Text>
            </View>
          </View>

          {/* Descuento destacado */}
          <View className="items-end">
            <View className="px-3 py-1.5 rounded-full bg-gold">
              <Text
                className="text-obsidian font-display text-xs"
                style={{ fontVariant: ['tabular-nums'] }}
              >
                {discountBadge}
              </Text>
            </View>
          </View>
        </View>

        {/* Footer metadata */}
        <View className="flex-row items-center justify-between mt-3.5 pt-3 border-t border-charcoal/60">
          <View className="flex-row items-center gap-2 flex-wrap flex-1 mr-2">
            {hasActiveVoucher ? (
              <StatusPill label="Cupón listo" variant="emerald" className="px-2.5 py-0.5" />
            ) : hasRedeemedVoucher ? (
              <StatusPill label="Canjeado" variant="rhodium" className="px-2.5 py-0.5" />
            ) : null}
            {isSoldOut ? (
              <StatusPill label="Agotado" variant="garnet" className="px-2.5 py-0.5" />
            ) : promotion.remainingStock !== null && promotion.remainingStock <= 15 ? (
              <Text className="text-gold font-montserrat-semibold text-[11px]">
                Quedan {promotion.remainingStock} cupos
              </Text>
            ) : !hasActiveVoucher && !hasRedeemedVoucher ? (
              <Text className="text-ash font-montserrat text-[11px]">
                Ver condiciones y canjear
              </Text>
            ) : null}
          </View>

          <View className="flex-row items-center">
            <Text className="text-ash font-montserrat text-[11px] mr-1">
              Hasta {formatBenefitDate(promotion.validUntil)}
            </Text>
            <Ionicons name="chevron-forward" size={14} color={THEME_COLORS.gold} />
          </View>
        </View>
      </MineralSurface>
    </TouchableOpacity>
  );
};
