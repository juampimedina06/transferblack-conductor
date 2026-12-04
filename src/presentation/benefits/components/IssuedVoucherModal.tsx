import React, { useEffect, useState } from 'react';
import { Modal, Platform, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { THEME_COLORS } from '@/core/constants/theme';
import type {
  CatalogPromotionItem,
  IssuedVoucherData,
} from '@/core/benefits/interface/benefits.interface';
import {
  formatDiscountBadge,
  formatExpirationDateTime,
  formatRemainingCountdown,
} from '@/core/benefits/utils/benefits.utils';
import { Button } from '@/presentation/components/ui/Button';
import { CircleIconButton } from '@/presentation/components/ui/CircleIconButton';
import { MetallicDivider } from '@/presentation/components/ui/MetallicDivider';
import { MineralSurface } from '@/presentation/components/ui/MineralSurface';
import { StatusPill } from '@/presentation/components/ui/StatusPill';
import { QrCodeSvg } from './QrCodeSvg';

interface IssuedVoucherModalProps {
  voucher: IssuedVoucherData | null;
  promotion: CatalogPromotionItem | null;
  visible: boolean;
  onClose: () => void;
}

export const IssuedVoucherModal: React.FC<IssuedVoucherModalProps> = ({
  voucher,
  promotion,
  visible,
  onClose,
}) => {
  const insets = useSafeAreaInsets();
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const topPadding = Math.max(insets.top, Platform.OS === 'ios' ? 54 : 24) + 10;
  const bottomPadding = Math.max(insets.bottom, 16);

  useEffect(() => {
    if (!visible || !voucher?.expiresAt) return;
    const interval = setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => clearInterval(interval);
  }, [visible, voucher?.expiresAt]);

  if (!voucher) {
    return null;
  }

  const countdown = formatRemainingCountdown(voucher.expiresAt, nowMs);
  const discountBadge = promotion
    ? formatDiscountBadge(promotion.discountType, promotion.discountValue)
    : null;

  return (
    <Modal visible={visible} animationType="fade" transparent={false} onRequestClose={onClose}>
      <View className="flex-1 bg-obsidian" style={{ paddingTop: topPadding }}>
        {/* Header */}
        <View className="px-5 py-3 flex-row items-center justify-between">
          <CircleIconButton
            icon="close"
            accessibilityLabel="Cerrar cupón emitido"
            onPress={() => {
              void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              onClose();
            }}
          />
          <Text className="text-platinum font-display text-xl flex-1 ml-4">
            Tu cupón listo
          </Text>
          <StatusPill
            label={countdown.isExpired ? 'Vencido' : 'Activo'}
            variant={countdown.isExpired ? 'garnet' : 'emerald'}
          />
        </View>

        <ScrollView
          className="flex-1 px-5"
          contentContainerStyle={{ paddingTop: 10, paddingBottom: 32 }}
          showsVerticalScrollIndicator={false}
        >
          <MineralSurface tone="benefit" accent="gold" className="rounded-3xl p-5 items-center">
            {promotion && (
              <>
                <Text className="text-ash font-montserrat-semibold text-[11px] uppercase tracking-[1.4px]">
                  {promotion.merchant.name}
                </Text>
                <Text className="text-platinum font-montserrat-bold text-lg text-center mt-1">
                  {promotion.title}
                </Text>
                {discountBadge && (
                  <View className="px-4 py-1 rounded-full bg-gold mt-2.5 mb-4">
                    <Text className="text-obsidian font-display text-sm">{discountBadge}</Text>
                  </View>
                )}
              </>
            )}

            {/* Código QR escaneable */}
            <View className="my-2">
              <QrCodeSvg value={voucher.qrToken} size={220} />
            </View>

            <Text className="text-ash font-montserrat text-xs text-center mt-3">
              Presentá este código QR o dictá el código en el comercio físico
            </Text>

            <MetallicDivider tone="gold" className="my-4 w-full" />

            {/* Código alfanumérico legible */}
            <Text className="text-ash font-montserrat-semibold text-[10px] uppercase tracking-[1.5px] mb-1.5">
              Código de canje único
            </Text>
            <View className="w-full rounded-2xl bg-field border border-gold/40 py-3.5 px-4 items-center">
              <Text
                selectable
                className="text-gold font-display text-2xl tracking-[3px]"
                style={{ fontVariant: ['tabular-nums'] }}
              >
                {voucher.code}
              </Text>
            </View>

            {/* Cuenta regresiva + vencimiento */}
            <View className="w-full flex-row items-center justify-between mt-4 pt-3 border-t border-charcoal/60">
              <View className="flex-row items-center">
                <Ionicons
                  name="time-outline"
                  size={16}
                  color={countdown.isExpired ? THEME_COLORS.danger : THEME_COLORS.gold}
                />
                <Text className="text-ash font-montserrat text-xs ml-1.5">Tiempo restante</Text>
              </View>
              <Text
                className={`font-display text-sm ${
                  countdown.isExpired ? 'text-danger' : 'text-platinum'
                }`}
                style={{ fontVariant: ['tabular-nums'] }}
              >
                {countdown.label}
              </Text>
            </View>

            <View className="w-full flex-row items-center justify-between mt-2">
              <Text className="text-ash font-montserrat text-xs">Vence el</Text>
              <Text
                className="text-platinum/90 font-montserrat-semibold text-xs"
                style={{ fontVariant: ['tabular-nums'] }}
              >
                {formatExpirationDateTime(voucher.expiresAt)}
              </Text>
            </View>
          </MineralSurface>
        </ScrollView>

        <View
          className="px-5 pt-3 border-t border-charcoal/70 bg-obsidian"
          style={{ paddingBottom: bottomPadding }}
        >
          <Button
            label="Volver a beneficios"
            variant="primary"
            onPress={() => {
              void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              onClose();
            }}
          />
        </View>
      </View>
    </Modal>
  );
};
