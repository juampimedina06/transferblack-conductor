import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  FlatList,
  RefreshControl,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useQueryClient } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as Haptics from 'expo-haptics';
import { THEME_COLORS } from '@/core/constants/theme';
import type {
  CatalogPromotionItem,
  IssuedVoucherData,
  VoucherRedeemedSocketPayload,
} from '@/core/benefits/interface/benefits.interface';
import {
  driverBenefitsQueryKeys,
  useDriverBenefitsCatalog,
  useMyVouchers,
} from '@/presentation/benefits/hooks/useDriverBenefits';
import { useVoucherRealtimeStatus } from '@/presentation/benefits/hooks/useVoucherRealtimeStatus';
import { useIssuedVouchersStore } from '@/presentation/benefits/store/useIssuedVouchersStore';
import { useAuthStore } from '@/presentation/auth/store/useAuthStore';
import { BenefitCard } from '@/presentation/benefits/components/BenefitCard';
import { BenefitDetailModal } from '@/presentation/benefits/components/BenefitDetailModal';
import { BenefitsSkeleton } from '@/presentation/benefits/components/BenefitsSkeleton';
import {
  IssuedVoucherModal,
  type VoucherStatusUpdate,
} from '@/presentation/benefits/components/IssuedVoucherModal';
import { CircleIconButton } from '@/presentation/components/ui/CircleIconButton';
import { MineralSurface } from '@/presentation/components/ui/MineralSurface';

const ALL_CATEGORY = 'ALL';

export default function DriverBenefitsScreen() {
  const queryClient = useQueryClient();
  const userId = useAuthStore((state) => state.user?.id ?? null);
  const vouchersByPromotionId = useIssuedVouchersStore((state) => state.vouchersByPromotionId);
  const saveIssuedVoucher = useIssuedVouchersStore((state) => state.saveIssuedVoucher);
  const getActiveVoucherForPromotion = useIssuedVouchersStore(
    (state) => state.getActiveVoucherForPromotion
  );
  const markVoucherStatus = useIssuedVouchersStore((state) => state.markVoucherStatus);
  const syncVouchersFromServer = useIssuedVouchersStore((state) => state.syncVouchersFromServer);

  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [selectedCategory, setSelectedCategory] = useState<string>(ALL_CATEGORY);
  const [selectedPromotion, setSelectedPromotion] = useState<CatalogPromotionItem | null>(null);
  const [issuedVoucherState, setIssuedVoucherState] = useState<{
    voucher: IssuedVoucherData;
    promotion: CatalogPromotionItem;
  } | null>(null);

  const {
    data: promotions = [],
    isLoading,
    isRefetching,
    error,
    refetch,
  } = useDriverBenefitsCatalog();

  const {
    data: myVouchers = [],
    isRefetching: isRefetchingVouchers,
    refetch: refetchMyVouchers,
  } = useMyVouchers(undefined, Boolean(userId));

  useEffect(() => {
    if (!userId || myVouchers.length === 0) return;
    syncVouchersFromServer(userId, myVouchers);
  }, [userId, myVouchers, syncVouchersFromServer]);

  const handleVoucherStatusResolved = useCallback(
    (update: VoucherStatusUpdate): void => {
      markVoucherStatus(update);

      setIssuedVoucherState((current) => {
        if (!current || current.voucher.id !== update.voucherId) return current;
        return {
          ...current,
          voucher: {
            ...current.voucher,
            status: update.status,
            redeemedAt: update.redeemedAt,
            cancelledAt: update.cancelledAt,
          },
        };
      });

      void queryClient.invalidateQueries({
        queryKey: driverBenefitsQueryKeys.myVouchers(),
      });
      void queryClient.invalidateQueries({
        queryKey: driverBenefitsQueryKeys.eligibility(update.promotionId),
      });
    },
    [markVoucherStatus, queryClient]
  );

  const handleVoucherRedeemedSocket = useCallback(
    (payload: VoucherRedeemedSocketPayload): void => {
      handleVoucherStatusResolved({
        voucherId: payload.voucherId,
        promotionId: payload.promotionId,
        status: payload.status,
        redeemedAt: payload.redeemedAt,
        cancelledAt: null,
      });
    },
    [handleVoucherStatusResolved]
  );

  const activeModalVoucherId = issuedVoucherState?.voucher.id ?? null;

  const handleRealtimeSyncNeeded = useCallback((): void => {
    void refetchMyVouchers();
    if (activeModalVoucherId) {
      void queryClient.invalidateQueries({
        queryKey: driverBenefitsQueryKeys.voucherDetail(activeModalVoucherId),
      });
    }
  }, [refetchMyVouchers, activeModalVoucherId, queryClient]);

  const { isSocketConnected } = useVoucherRealtimeStatus({
    enabled: Boolean(userId),
    onVoucherRedeemed: handleVoucherRedeemedSocket,
    onSyncNeeded: handleRealtimeSyncNeeded,
  });

  const redeemedPromotionIds = useMemo(() => {
    const ids = new Set<string>();
    for (const item of myVouchers) {
      if (item.status === 'REDEEMED') {
        ids.add(item.promotionId);
      }
    }
    if (userId) {
      for (const entry of Object.values(vouchersByPromotionId)) {
        if (entry.userId === userId && entry.voucher.status === 'REDEEMED') {
          ids.add(entry.voucher.promotionId);
        }
      }
    }
    return ids;
  }, [myVouchers, vouchersByPromotionId, userId]);

  const categories = useMemo(() => {
    const unique = new Set<string>();
    for (const promo of promotions) {
      const cat = promo.merchant.category?.trim();
      if (cat) unique.add(cat);
    }
    return [ALL_CATEGORY, ...Array.from(unique).sort((a, b) => a.localeCompare(b, 'es'))];
  }, [promotions]);

  const filteredPromotions = useMemo(() => {
    if (selectedCategory === ALL_CATEGORY) return promotions;
    return promotions.filter(
      (promo) => (promo.merchant.category?.trim() || '') === selectedCategory
    );
  }, [promotions, selectedCategory]);

  const handleVoucherIssued = (
    voucher: IssuedVoucherData,
    promotion: CatalogPromotionItem
  ): void => {
    if (userId) {
      saveIssuedVoucher(userId, voucher, promotion);
    }
    setSelectedPromotion(null);
    setIssuedVoucherState({ voucher, promotion });
  };

  const selectedExistingVoucher = selectedPromotion
    ? getActiveVoucherForPromotion(userId, selectedPromotion.id)?.voucher ?? null
    : null;

  return (
    <SafeAreaView className="flex-1 bg-obsidian" edges={['top', 'bottom']}>
      <StatusBar style="light" />

      {/* Header */}
      <View className="px-5 py-3 flex-row items-center justify-between">
        <View className="flex-row items-center flex-1">
          <CircleIconButton
            icon="arrow-back"
            accessibilityLabel="Volver a mi perfil"
            onPress={() => {
              void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              router.back();
            }}
          />
          <View className="ml-4 flex-1">
            <Text className="text-platinum font-display text-2xl">Beneficios</Text>
            <Text className="text-ash font-montserrat text-xs mt-0.5">
              Descuentos exclusivos para conductores
            </Text>
          </View>
        </View>
      </View>

      {isLoading && promotions.length === 0 ? (
        <BenefitsSkeleton />
      ) : error && promotions.length === 0 ? (
        <View className="flex-1 px-5 justify-center">
          <MineralSurface tone="garnet" accent="rhodium" className="rounded-3xl p-5">
            <View className="flex-row items-center mb-2">
              <Ionicons name="alert-circle" size={20} color={THEME_COLORS.danger} />
              <Text className="text-danger font-montserrat-bold text-sm ml-2">
                No se pudo cargar el catálogo
              </Text>
            </View>
            <Text className="text-platinum/85 font-montserrat text-xs leading-5 mb-4">
              {error instanceof Error
                ? error.message
                : 'Revisá tu conexión e intentá nuevamente.'}
            </Text>
            <TouchableOpacity
              onPress={() => void refetch()}
              accessibilityRole="button"
              accessibilityLabel="Reintentar carga de beneficios"
              className="self-start px-5 py-2.5 rounded-full bg-danger/15 border border-danger/40"
            >
              <Text className="text-danger font-montserrat-semibold text-xs">Reintentar</Text>
            </TouchableOpacity>
          </MineralSurface>
        </View>
      ) : (
        <FlatList
          data={filteredPromotions}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 6, paddingBottom: 36 }}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={isRefetching || isRefetchingVouchers}
              onRefresh={() => {
                setNowMs(Date.now());
                void Promise.all([refetch(), refetchMyVouchers()]);
              }}
              tintColor={THEME_COLORS.gold}
              colors={[THEME_COLORS.gold]}
            />
          }
          ListHeaderComponent={
            categories.length > 1 ? (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                className="mb-4"
                contentContainerStyle={{ gap: 8, paddingRight: 8 }}
              >
                {categories.map((cat) => {
                  const isActive = selectedCategory === cat;
                  const label = cat === ALL_CATEGORY ? 'Todos' : cat;
                  return (
                    <TouchableOpacity
                      key={cat}
                      activeOpacity={0.85}
                      onPress={() => {
                        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                        setSelectedCategory(cat);
                      }}
                      accessibilityRole="button"
                      accessibilityLabel={`Filtrar beneficios por ${label}`}
                      accessibilityState={{ selected: isActive }}
                      className={`h-9 px-4 rounded-full border items-center justify-center ${
                        isActive
                          ? 'bg-gold border-gold'
                          : 'bg-field border-charcoal'
                      }`}
                    >
                      <Text
                        className={`text-xs ${
                          isActive
                            ? 'text-obsidian font-montserrat-bold'
                            : 'text-platinum font-montserrat-medium'
                        }`}
                      >
                        {label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            ) : undefined
          }
          renderItem={({ item }) => {
            const activeEntry = vouchersByPromotionId[item.id];
            const hasActiveVoucher =
              Boolean(userId) &&
              activeEntry?.userId === userId &&
              activeEntry.voucher.status === 'ISSUED' &&
              new Date(activeEntry.voucher.expiresAt).getTime() > nowMs;
            return (
              <BenefitCard
                promotion={item}
                hasActiveVoucher={hasActiveVoucher}
                hasRedeemedVoucher={!hasActiveVoucher && redeemedPromotionIds.has(item.id)}
                onPress={(promo) => setSelectedPromotion(promo)}
              />
            );
          }}
          ListEmptyComponent={
            <MineralSurface
              tone="surface"
              accent="rhodium"
              className="rounded-3xl p-8 items-center justify-center mt-4"
            >
              <View className="w-14 h-14 rounded-2xl bg-field border border-charcoal items-center justify-center mb-3">
                <Ionicons name="gift-outline" size={28} color={THEME_COLORS.gold} />
              </View>
              <Text className="text-platinum font-montserrat-bold text-base text-center">
                {selectedCategory === ALL_CATEGORY
                  ? 'Todavía no hay beneficios activos'
                  : 'Sin beneficios en este rubro'}
              </Text>
              <Text className="text-ash font-montserrat text-xs text-center mt-1.5 leading-5">
                {selectedCategory === ALL_CATEGORY
                  ? 'Cuando se habiliten promociones para conductores aparecerán acá.'
                  : 'Probá eligiendo otro rubro o volvé a ver todos los beneficios disponibles.'}
              </Text>
              {selectedCategory !== ALL_CATEGORY && (
                <TouchableOpacity
                  onPress={() => setSelectedCategory(ALL_CATEGORY)}
                  accessibilityRole="button"
                  accessibilityLabel="Ver todos los rubros"
                  className="mt-4 px-5 py-2.5 rounded-full bg-gold"
                >
                  <Text className="text-obsidian font-montserrat-bold text-xs">Ver todos</Text>
                </TouchableOpacity>
              )}
            </MineralSurface>
          }
        />
      )}

      <BenefitDetailModal
        promotion={selectedPromotion}
        existingVoucher={selectedExistingVoucher}
        visible={Boolean(selectedPromotion)}
        onClose={() => setSelectedPromotion(null)}
        onVoucherIssued={handleVoucherIssued}
      />

      <IssuedVoucherModal
        voucher={issuedVoucherState?.voucher ?? null}
        promotion={issuedVoucherState?.promotion ?? null}
        visible={Boolean(issuedVoucherState)}
        isSocketConnected={isSocketConnected}
        onStatusResolved={handleVoucherStatusResolved}
        onClose={() => setIssuedVoucherState(null)}
      />
    </SafeAreaView>
  );
}
