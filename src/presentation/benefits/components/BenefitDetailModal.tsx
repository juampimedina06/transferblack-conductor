import React, { useRef } from 'react';
import {
  Alert,
  Modal,
  Platform,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { THEME_COLORS } from '@/core/constants/theme';
import type {
  CatalogPromotionItem,
  IssuedVoucherData,
} from '@/core/benefits/interface/benefits.interface';
import {
  buildBenefitConditions,
  formatBenefitDate,
  formatDiscountBadge,
  formatVoucherTtl,
} from '@/core/benefits/utils/benefits.utils';
import {
  useIssueBenefitVoucher,
  usePromotionEligibility,
} from '../hooks/useDriverBenefits';
import { Button } from '@/presentation/components/ui/Button';
import { CircleIconButton } from '@/presentation/components/ui/CircleIconButton';
import { MetallicDivider } from '@/presentation/components/ui/MetallicDivider';
import { MineralSurface } from '@/presentation/components/ui/MineralSurface';
import { SkeletonBox } from '@/presentation/components/ui/SkeletonBox';

interface BenefitDetailModalProps {
  promotion: CatalogPromotionItem | null;
  existingVoucher?: IssuedVoucherData | null;
  visible: boolean;
  onClose: () => void;
  onVoucherIssued: (voucher: IssuedVoucherData, promotion: CatalogPromotionItem) => void;
}

export const BenefitDetailModal: React.FC<BenefitDetailModalProps> = ({
  promotion,
  existingVoucher = null,
  visible,
  onClose,
  onVoucherIssued,
}) => {
  const insets = useSafeAreaInsets();
  const isIssuingRef = useRef(false);
  const topPadding = Math.max(insets.top, Platform.OS === 'ios' ? 54 : 24) + 10;
  const bottomPadding = Math.max(insets.bottom, 16);
  const {
    data: eligibility,
    isLoading: isCheckingEligibility,
    error: eligibilityError,
    refetch: refetchEligibility,
  } = usePromotionEligibility(visible && promotion ? promotion.id : null);

  const issueMutation = useIssueBenefitVoucher();

  if (!promotion) {
    return null;
  }

  const discountBadge = formatDiscountBadge(promotion.discountType, promotion.discountValue);
  const conditions = buildBenefitConditions(promotion);
  const isSoldOut = promotion.remainingStock !== null && promotion.remainingStock <= 0;
  const isEligible = Boolean(eligibility?.eligible) && !isSoldOut;

  const ineligibleReasons: string[] = [];
  if (isSoldOut) {
    ineligibleReasons.push('No quedan cupones disponibles para esta promoción.');
  }
  if (eligibility && !eligibility.eligible) {
    const detailedReasons =
      eligibility.failures.length > 0
        ? eligibility.failures.map((f) => f.reason)
        : eligibility.reasons;
    for (const reason of detailedReasons) {
      if (reason && !ineligibleReasons.includes(reason)) {
        ineligibleReasons.push(reason);
      }
    }
    if (ineligibleReasons.length === 0) {
      ineligibleReasons.push('Todavía no cumplís con las condiciones de activación de este beneficio.');
    }
  }

  const handleIssuePress = async (): Promise<void> => {
    if (existingVoucher) {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      onVoucherIssued(existingVoucher, promotion);
      return;
    }

    if (isIssuingRef.current || issueMutation.isPending) return;

    if (isCheckingEligibility) return;

    if (eligibilityError) {
      void refetchEligibility();
      return;
    }

    if (!isEligible) {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      Alert.alert(
        'Aún no podés canjear este beneficio',
        ineligibleReasons.join('\n') || 'Revisá las condiciones requeridas para activarlo.'
      );
      return;
    }

    try {
      isIssuingRef.current = true;
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      const issued = await issueMutation.mutateAsync(promotion.id);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      onVoucherIssued(issued, promotion);
    } catch (err: unknown) {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      const msg =
        err instanceof Error ? err.message : 'No se pudo emitir el cupón. Intentá nuevamente.';
      Alert.alert('No se pudo canjear', msg);
    } finally {
      isIssuingRef.current = false;
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={false}
      onRequestClose={() => {
        if (!issueMutation.isPending) {
          onClose();
        }
      }}
    >
      <View className="flex-1 bg-obsidian" style={{ paddingTop: topPadding }}>
        {/* Header */}
        <View className="px-5 py-3 flex-row items-center justify-between">
          <CircleIconButton
            icon="arrow-back"
            accessibilityLabel="Volver al catálogo de beneficios"
            onPress={() => {
              if (!issueMutation.isPending) {
                void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                onClose();
              }
            }}
          />
          <Text className="text-platinum font-display text-xl flex-1 ml-4" numberOfLines={1}>
            Detalle del beneficio
          </Text>
        </View>

        <ScrollView
          className="flex-1 px-5"
          contentContainerStyle={{ flexGrow: 1, paddingTop: 8, paddingBottom: 24 }}
          showsVerticalScrollIndicator={false}
        >
          {/* Hero del comercio y descuento */}
          <MineralSurface tone="benefit" accent="gold" className="rounded-3xl p-5 mb-4">
            <View className="flex-row items-center mb-4">
              <View className="w-16 h-16 rounded-2xl bg-field border border-charcoal items-center justify-center overflow-hidden mr-4">
                {promotion.merchant.logoUrl ? (
                  <Image
                    source={{ uri: promotion.merchant.logoUrl }}
                    style={{ width: 64, height: 64 }}
                    contentFit="cover"
                    transition={180}
                  />
                ) : (
                  <Ionicons name="storefront-outline" size={28} color={THEME_COLORS.gold} />
                )}
              </View>
              <View className="flex-1">
                <Text className="text-ash font-montserrat-semibold text-[11px] uppercase tracking-[1.2px]">
                  {promotion.merchant.category || 'Comercio adherido'}
                </Text>
                <Text className="text-platinum font-display text-xl mt-0.5">
                  {promotion.merchant.name}
                </Text>
                {promotion.merchant.address && (
                  <View className="flex-row items-center mt-1">
                    <Ionicons name="location-outline" size={13} color={THEME_COLORS.ash} />
                    <Text className="text-ash font-montserrat text-xs ml-1 flex-1" numberOfLines={2}>
                      {promotion.merchant.address}
                    </Text>
                  </View>
                )}
              </View>
            </View>

            <View className="flex-row items-center justify-between flex-wrap gap-2 mb-3">
              <View className="px-4 py-1.5 rounded-full bg-gold">
                <Text
                  className="text-obsidian font-display text-base"
                  style={{ fontVariant: ['tabular-nums'] }}
                >
                  {discountBadge}
                </Text>
              </View>
              {promotion.remainingStock !== null && (
                <Text
                  className="text-ash font-montserrat-semibold text-xs"
                  style={{ fontVariant: ['tabular-nums'] }}
                >
                  {isSoldOut ? 'Sin cupos disponibles' : `${promotion.remainingStock} cupos disponibles`}
                </Text>
              )}
            </View>

            <Text className="text-platinum font-montserrat-bold text-lg leading-6">
              {promotion.title}
            </Text>

            {promotion.description && (
              <Text className="text-platinum/80 font-montserrat text-sm leading-5 mt-2">
                {promotion.description}
              </Text>
            )}

            <MetallicDivider tone="gold" className="my-4" />

            <View className="flex-row gap-3">
              <View className="flex-1 rounded-2xl bg-field border border-charcoal/80 p-3">
                <Text className="text-ash font-montserrat-semibold text-[10px] uppercase tracking-[1px]">
                  Vigencia
                </Text>
                <Text className="text-platinum font-montserrat-semibold text-xs mt-1">
                  Hasta {formatBenefitDate(promotion.validUntil)}
                </Text>
              </View>
              <View className="flex-1 rounded-2xl bg-field border border-charcoal/80 p-3">
                <Text className="text-ash font-montserrat-semibold text-[10px] uppercase tracking-[1px]">
                  Validez del QR
                </Text>
                <Text className="text-platinum font-montserrat-semibold text-xs mt-1">
                  {formatVoucherTtl(promotion.voucherTtlMinutes)}
                </Text>
              </View>
            </View>
          </MineralSurface>

          {/* Estado de elegibilidad en vivo */}
          <View className="mb-4">
            {existingVoucher ? (
              <MineralSurface tone="emerald" accent="rhodium" className="rounded-3xl p-4 flex-row items-center">
                <View className="w-10 h-10 rounded-full bg-success/20 items-center justify-center mr-3">
                  <Ionicons name="qr-code-outline" size={20} color={THEME_COLORS.success} />
                </View>
                <View className="flex-1">
                  <Text className="text-success font-montserrat-bold text-sm">
                    Ya tenés un cupón emitido
                  </Text>
                  <Text className="text-platinum/80 font-montserrat text-xs mt-0.5 leading-4">
                    Código {existingVoucher.code}. Tocá abajo para volver a ver tu QR y presentarlo en el comercio.
                  </Text>
                </View>
              </MineralSurface>
            ) : isCheckingEligibility ? (
              <SkeletonBox className="h-24 w-full rounded-3xl" />
            ) : eligibilityError ? (
              <MineralSurface tone="garnet" accent="rhodium" className="rounded-3xl p-4">
                <View className="flex-row items-center mb-1.5">
                  <Ionicons name="alert-circle" size={18} color={THEME_COLORS.danger} />
                  <Text className="text-danger font-montserrat-bold text-sm ml-2">
                    No pudimos validar tu elegibilidad
                  </Text>
                </View>
                <Text className="text-platinum/80 font-montserrat text-xs leading-5 mb-3">
                  {eligibilityError instanceof Error
                    ? eligibilityError.message
                    : 'Intentá nuevamente en unos segundos.'}
                </Text>
                <TouchableOpacity
                  onPress={() => void refetchEligibility()}
                  accessibilityRole="button"
                  accessibilityLabel="Reintentar validación de elegibilidad"
                  className="self-start px-4 py-2 rounded-full bg-danger/15 border border-danger/40"
                >
                  <Text className="text-danger font-montserrat-semibold text-xs">Reintentar</Text>
                </TouchableOpacity>
              </MineralSurface>
            ) : isEligible ? (
              <MineralSurface tone="emerald" accent="rhodium" className="rounded-3xl p-4 flex-row items-center">
                <View className="w-10 h-10 rounded-full bg-success/20 items-center justify-center mr-3">
                  <Ionicons name="checkmark-circle" size={22} color={THEME_COLORS.success} />
                </View>
                <View className="flex-1">
                  <Text className="text-success font-montserrat-bold text-sm">
                    Disponible para canjear
                  </Text>
                  <Text className="text-platinum/80 font-montserrat text-xs mt-0.5 leading-4">
                    Cumplís con todas las condiciones. Al canjear recibirás un código único y QR.
                  </Text>
                </View>
              </MineralSurface>
            ) : (
              <MineralSurface tone="garnet" accent="rhodium" className="rounded-3xl p-4">
                <View className="flex-row items-center mb-2">
                  <Ionicons name="lock-closed-outline" size={18} color={THEME_COLORS.danger} />
                  <Text className="text-danger font-montserrat-bold text-sm ml-2">
                    Todavía no cumplís los requisitos
                  </Text>
                </View>
                {ineligibleReasons.map((reason, idx) => (
                  <View key={`${reason}-${idx}`} className="flex-row items-start mt-1">
                    <Text className="text-danger font-montserrat-bold text-xs mr-2">•</Text>
                    <Text className="text-platinum/90 font-montserrat text-xs leading-5 flex-1">
                      {reason}
                    </Text>
                  </View>
                ))}
              </MineralSurface>
            )}
          </View>

          {/* Condiciones de uso */}
          <MineralSurface tone="surface" accent="rhodium" className="rounded-3xl p-5 mb-4">
            <Text className="text-platinum font-montserrat-bold text-sm mb-3">
              Condiciones de uso
            </Text>
            {conditions.map((item, idx) => (
              <View key={`${item}-${idx}`} className="flex-row items-start mb-2">
                <Ionicons
                  name="checkmark-outline"
                  size={15}
                  color={THEME_COLORS.gold}
                  style={{ marginTop: 2, marginRight: 8 }}
                />
                <Text className="text-ash font-montserrat text-xs leading-5 flex-1">
                  {item}
                </Text>
              </View>
            ))}

            {promotion.terms && (
              <View className="mt-3 pt-3 border-t border-charcoal/60">
                <Text className="text-ash font-montserrat-semibold text-[11px] uppercase tracking-[1px] mb-1.5">
                  Términos del comercio
                </Text>
                <Text className="text-ash font-montserrat text-xs leading-5">
                  {promotion.terms}
                </Text>
              </View>
            )}
          </MineralSurface>

          {/* Cómo usar este beneficio */}
          <MineralSurface tone="surface" accent="rhodium" className="rounded-3xl p-5">
            <Text className="text-platinum font-montserrat-bold text-sm mb-3.5">
              Cómo usar este beneficio
            </Text>
            {[
              {
                step: '1',
                title: 'Generá tu cupón',
                desc: 'Tocá "Canjear beneficio" para emitir tu código único y QR.',
              },
              {
                step: '2',
                title: 'Presentalo en el comercio',
                desc: 'Mostrá el QR o dictá el código antes de abonar tu compra.',
              },
              {
                step: '3',
                title: 'Descuento aplicado',
                desc: 'El comercio valida tu cupón al instante y aplica el beneficio.',
              },
            ].map((row, idx, arr) => (
              <View
                key={row.step}
                className={`flex-row items-start ${idx < arr.length - 1 ? 'mb-3.5' : ''}`}
              >
                <View className="w-7 h-7 rounded-full bg-field border border-gold/40 items-center justify-center mr-3 mt-0.5">
                  <Text
                    className="text-gold font-display text-xs"
                    style={{ fontVariant: ['tabular-nums'] }}
                  >
                    {row.step}
                  </Text>
                </View>
                <View className="flex-1">
                  <Text className="text-platinum font-montserrat-semibold text-xs">
                    {row.title}
                  </Text>
                  <Text className="text-ash font-montserrat text-xs leading-4 mt-0.5">
                    {row.desc}
                  </Text>
                </View>
              </View>
            ))}
          </MineralSurface>
        </ScrollView>

        {/* Sticky Footer CTA */}
        <View
          className="px-5 pt-3 border-t border-charcoal/70 bg-obsidian"
          style={{ paddingBottom: bottomPadding }}
        >
          {!existingVoucher && !isCheckingEligibility && !eligibilityError && !isEligible && ineligibleReasons[0] && (
            <Text className="text-danger font-montserrat text-xs text-center mb-2.5">
              {ineligibleReasons[0]}
            </Text>
          )}
          <Button
            label={
              existingVoucher
                ? 'Ver mi cupón y QR'
                : isCheckingEligibility
                  ? 'Verificando condiciones...'
                  : eligibilityError
                    ? 'Reintentar validación'
                    : isEligible
                      ? 'Canjear beneficio'
                      : 'No disponible aún'
            }
            variant={existingVoucher || isEligible || Boolean(eligibilityError) ? 'primary' : 'secondary'}
            isLoading={issueMutation.isPending}
            disabled={!existingVoucher && (isCheckingEligibility || issueMutation.isPending)}
            onPress={() => {
              void handleIssuePress();
            }}
          />
        </View>
      </View>
    </Modal>
  );
};
