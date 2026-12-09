import React, { useEffect, useRef, useState } from 'react';
import { Modal, Platform, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { THEME_COLORS } from '@/core/constants/theme';
import type {
  CatalogPromotionItem,
  IssuedVoucherData,
  VoucherStatus,
} from '@/core/benefits/interface/benefits.interface';
import {
  formatDiscountBadge,
  formatExpirationDateTime,
  formatRemainingCountdown,
} from '@/core/benefits/utils/benefits.utils';
import { useVoucherStatus } from '@/presentation/benefits/hooks/useDriverBenefits';
import { Button } from '@/presentation/components/ui/Button';
import { CircleIconButton } from '@/presentation/components/ui/CircleIconButton';
import { MetallicDivider } from '@/presentation/components/ui/MetallicDivider';
import { MineralSurface } from '@/presentation/components/ui/MineralSurface';
import { StatusPill, type StatusPillVariant } from '@/presentation/components/ui/StatusPill';
import { QrCodeSvg } from './QrCodeSvg';

export interface VoucherStatusUpdate {
  voucherId: string;
  promotionId: string;
  status: VoucherStatus;
  redeemedAt: string | null;
  cancelledAt: string | null;
}

interface IssuedVoucherModalProps {
  voucher: IssuedVoucherData | null;
  promotion: CatalogPromotionItem | null;
  visible: boolean;
  isSocketConnected?: boolean;
  onStatusResolved?: (update: VoucherStatusUpdate) => void;
  onClose: () => void;
}

const POLL_INTERVAL_SOCKET_CONNECTED_MS = 15_000;
const POLL_INTERVAL_SOCKET_OFFLINE_MS = 4_000;

export const IssuedVoucherModal: React.FC<IssuedVoucherModalProps> = ({
  voucher,
  promotion,
  visible,
  isSocketConnected = false,
  onStatusResolved,
  onClose,
}) => {
  const insets = useSafeAreaInsets();
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const celebratedVoucherIdRef = useRef<string | null>(null);
  const topPadding = Math.max(insets.top, Platform.OS === 'ios' ? 54 : 24) + 10;
  const bottomPadding = Math.max(insets.bottom, 16);

  const isLocalTerminal =
    voucher?.status === 'REDEEMED' ||
    voucher?.status === 'EXPIRED' ||
    voucher?.status === 'CANCELLED';

  const { data: serverVoucher } = useVoucherStatus(voucher?.id ?? null, {
    enabled: visible && Boolean(voucher?.id) && !isLocalTerminal,
    pollIntervalMs: isSocketConnected
      ? POLL_INTERVAL_SOCKET_CONNECTED_MS
      : POLL_INTERVAL_SOCKET_OFFLINE_MS,
  });

  useEffect(() => {
    if (!visible || !voucher?.expiresAt || isLocalTerminal) return;
    const interval = setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => clearInterval(interval);
  }, [visible, voucher?.expiresAt, isLocalTerminal]);

  useEffect(() => {
    if (!voucher || !serverVoucher || !onStatusResolved) return;
    if (serverVoucher.id !== voucher.id) return;

    const statusChanged = serverVoucher.status !== voucher.status;
    const redeemedAtChanged = (serverVoucher.redeemedAt ?? null) !== (voucher.redeemedAt ?? null);
    const cancelledAtChanged = (serverVoucher.cancelledAt ?? null) !== (voucher.cancelledAt ?? null);

    if (statusChanged || redeemedAtChanged || cancelledAtChanged) {
      onStatusResolved({
        voucherId: serverVoucher.id,
        promotionId: serverVoucher.promotionId,
        status: serverVoucher.status,
        redeemedAt: serverVoucher.redeemedAt,
        cancelledAt: serverVoucher.cancelledAt,
      });
    }
  }, [voucher, serverVoucher, onStatusResolved]);

  const rawStatus: VoucherStatus = serverVoucher?.status ?? voucher?.status ?? 'ISSUED';
  const countdown = voucher
    ? formatRemainingCountdown(voucher.expiresAt, nowMs)
    : { label: '', isExpired: false, remainingSeconds: 0 };

  const effectiveStatus: VoucherStatus =
    rawStatus === 'ISSUED' && countdown.isExpired ? 'EXPIRED' : rawStatus;

  const redeemedAt = serverVoucher?.redeemedAt ?? voucher?.redeemedAt ?? null;

  useEffect(() => {
    if (!visible || !voucher?.id) return;
    if (effectiveStatus === 'REDEEMED' && celebratedVoucherIdRef.current !== voucher.id) {
      celebratedVoucherIdRef.current = voucher.id;
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }
  }, [visible, voucher?.id, effectiveStatus]);

  if (!voucher) {
    return null;
  }

  const discountBadge = promotion
    ? formatDiscountBadge(promotion.discountType, promotion.discountValue)
    : null;

  const isRedeemed = effectiveStatus === 'REDEEMED';
  const isCancelled = effectiveStatus === 'CANCELLED';
  const isExpired = effectiveStatus === 'EXPIRED';

  const headerTitle = isRedeemed
    ? 'Cupón canjeado'
    : isCancelled
      ? 'Cupón cancelado'
      : isExpired
        ? 'Cupón vencido'
        : 'Tu cupón listo';

  const pillConfig: { label: string; variant: StatusPillVariant } = isRedeemed
    ? { label: 'Canjeado', variant: 'emerald' }
    : isCancelled
      ? { label: 'Cancelado', variant: 'garnet' }
      : isExpired
        ? { label: 'Vencido', variant: 'garnet' }
        : { label: 'Activo', variant: 'emerald' };

  const surfaceTone = isRedeemed ? 'emerald' : isCancelled || isExpired ? 'garnet' : 'benefit';
  const surfaceAccent = isCancelled || isExpired ? 'rhodium' : 'gold';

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
            {headerTitle}
          </Text>
          <StatusPill label={pillConfig.label} variant={pillConfig.variant} />
        </View>

        <ScrollView
          className="flex-1 px-5"
          contentContainerStyle={{ paddingTop: 10, paddingBottom: 32 }}
          showsVerticalScrollIndicator={false}
        >
          <MineralSurface
            tone={surfaceTone}
            accent={surfaceAccent}
            className="rounded-3xl p-5 items-center"
          >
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

            {isRedeemed ? (
              <View className="w-full items-center py-5">
                <View className="w-20 h-20 rounded-full bg-success/20 border border-success/50 items-center justify-center mb-4">
                  <Ionicons name="checkmark-circle" size={48} color={THEME_COLORS.success} />
                </View>
                <Text className="text-success font-display text-2xl text-center">
                  ¡Cupón canjeado!
                </Text>
                <Text className="text-platinum/85 font-montserrat text-sm text-center mt-2 leading-5 px-2">
                  El comercio validó tu cupón y el beneficio ya fue utilizado.
                </Text>
              </View>
            ) : isCancelled || isExpired ? (
              <View className="w-full items-center py-5">
                <View className="w-20 h-20 rounded-full bg-danger/15 border border-danger/40 items-center justify-center mb-4">
                  <Ionicons
                    name={isCancelled ? 'close-circle-outline' : 'time-outline'}
                    size={44}
                    color={THEME_COLORS.danger}
                  />
                </View>
                <Text className="text-danger font-display text-xl text-center">
                  {isCancelled ? 'Cupón cancelado' : 'Cupón vencido'}
                </Text>
                <Text className="text-platinum/85 font-montserrat text-sm text-center mt-2 leading-5 px-2">
                  {isCancelled
                    ? 'Este cupón fue cancelado y ya no puede utilizarse.'
                    : 'Este cupón venció y ya no es válido para presentar en el comercio.'}
                </Text>
              </View>
            ) : (
              <>
                {/* Código QR escaneable */}
                <View className="my-2">
                  <QrCodeSvg value={voucher.qrToken} size={220} />
                </View>

                <Text className="text-ash font-montserrat text-xs text-center mt-3 leading-5">
                  Presentá este código QR o dictá el código en el comercio físico. Al validarlo,
                  esta pantalla se actualizará automáticamente.
                </Text>
              </>
            )}

            <MetallicDivider tone={isCancelled || isExpired ? 'rhodium' : 'gold'} className="my-4 w-full" />

            {/* Código alfanumérico legible */}
            <Text className="text-ash font-montserrat-semibold text-[10px] uppercase tracking-[1.5px] mb-1.5">
              {isRedeemed ? 'Código utilizado' : 'Código de canje único'}
            </Text>
            <View
              className={`w-full rounded-2xl bg-field py-3.5 px-4 items-center border ${
                isRedeemed
                  ? 'border-success/35 opacity-75'
                  : isCancelled || isExpired
                    ? 'border-danger/35 opacity-60'
                    : 'border-gold/40'
              }`}
            >
              <Text
                selectable={!isRedeemed && !isCancelled && !isExpired}
                className={`font-display text-2xl tracking-[3px] ${
                  isRedeemed
                    ? 'text-success line-through'
                    : isCancelled || isExpired
                      ? 'text-ash line-through'
                      : 'text-gold'
                }`}
                style={{ fontVariant: ['tabular-nums'] }}
              >
                {voucher.code}
              </Text>
            </View>

            {/* Metadata de estado / vencimiento */}
            {isRedeemed ? (
              <View className="w-full flex-row items-center justify-between mt-4 pt-3 border-t border-charcoal/60">
                <View className="flex-row items-center">
                  <Ionicons name="checkmark-done-outline" size={16} color={THEME_COLORS.success} />
                  <Text className="text-ash font-montserrat text-xs ml-1.5">Canjeado el</Text>
                </View>
                <Text
                  className="text-platinum font-montserrat-semibold text-xs"
                  style={{ fontVariant: ['tabular-nums'] }}
                >
                  {redeemedAt ? formatExpirationDateTime(redeemedAt) : 'Recién'}
                </Text>
              </View>
            ) : (
              <>
                <View className="w-full flex-row items-center justify-between mt-4 pt-3 border-t border-charcoal/60">
                  <View className="flex-row items-center">
                    <Ionicons
                      name="time-outline"
                      size={16}
                      color={isExpired || isCancelled ? THEME_COLORS.danger : THEME_COLORS.gold}
                    />
                    <Text className="text-ash font-montserrat text-xs ml-1.5">Tiempo restante</Text>
                  </View>
                  <Text
                    className={`font-display text-sm ${
                      isExpired || isCancelled ? 'text-danger' : 'text-platinum'
                    }`}
                    style={{ fontVariant: ['tabular-nums'] }}
                  >
                    {isCancelled ? 'Cancelado' : countdown.label}
                  </Text>
                </View>

                <View className="w-full flex-row items-center justify-between mt-2">
                  <Text className="text-ash font-montserrat text-xs">
                    {isExpired ? 'Venció el' : 'Vence el'}
                  </Text>
                  <Text
                    className="text-platinum/90 font-montserrat-semibold text-xs"
                    style={{ fontVariant: ['tabular-nums'] }}
                  >
                    {formatExpirationDateTime(voucher.expiresAt)}
                  </Text>
                </View>
              </>
            )}
          </MineralSurface>
        </ScrollView>

        <View
          className="px-5 pt-3 border-t border-charcoal/70 bg-obsidian"
          style={{ paddingBottom: bottomPadding }}
        >
          <Button
            label={isRedeemed ? 'Listo, volver a beneficios' : 'Volver a beneficios'}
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
