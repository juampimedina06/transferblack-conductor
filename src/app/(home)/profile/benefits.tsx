import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  ScrollView,
  Text,
  TextInput,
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
  BenefitSortOption,
  CatalogPromotionItem,
  IssuedVoucherData,
  VoucherRedeemedSocketPayload,
} from '@/core/benefits/interface/benefits.interface';
import {
  driverBenefitsQueryKeys,
  useDriverBenefitsCatalog,
  useDriverBenefitsCategories,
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
const SEARCH_DEBOUNCE_MS = 350;

const EXPIRY_FILTER_OPTIONS: { days: number; label: string }[] = [
  { days: 7, label: 'Vencen en 7d' },
  { days: 30, label: 'En 30d' },
];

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
  const [searchInput, setSearchInput] = useState<string>('');
  const [debouncedQuery, setDebouncedQuery] = useState<string>('');
  const [selectedCategory, setSelectedCategory] = useState<string>(ALL_CATEGORY);
  const [expiresWithinDays, setExpiresWithinDays] = useState<number | undefined>(undefined);
  const [sortBy, setSortBy] = useState<BenefitSortOption>('recent');
  const [selectedPromotion, setSelectedPromotion] = useState<CatalogPromotionItem | null>(null);
  const [issuedVoucherState, setIssuedVoucherState] = useState<{
    voucher: IssuedVoucherData;
    promotion: CatalogPromotionItem;
  } | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(searchInput.trim());
    }, SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const catalogParams = useMemo(
    () => ({
      category: selectedCategory !== ALL_CATEGORY ? selectedCategory : undefined,
      q: debouncedQuery || undefined,
      expiresWithinDays,
      sort: sortBy,
    }),
    [selectedCategory, debouncedQuery, expiresWithinDays, sortBy]
  );

  const {
    data: promotions = [],
    isLoading,
    isFetching,
    isRefetching,
    error,
    refetch,
  } = useDriverBenefitsCatalog(catalogParams);

  const {
    data: remoteCategories = [],
    refetch: refetchCategories,
  } = useDriverBenefitsCategories();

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
    if (remoteCategories.length > 0) {
      return [ALL_CATEGORY, ...remoteCategories];
    }
    const unique = new Set<string>();
    for (const promo of promotions) {
      const cat = promo.merchant.category?.trim();
      if (cat) unique.add(cat);
    }
    return [ALL_CATEGORY, ...Array.from(unique).sort((a, b) => a.localeCompare(b, 'es'))];
  }, [remoteCategories, promotions]);

  const hasActiveFilters =
    selectedCategory !== ALL_CATEGORY ||
    debouncedQuery.length > 0 ||
    expiresWithinDays !== undefined ||
    sortBy !== 'recent';

  const handleResetFilters = (): void => {
    void Haptics.selectionAsync();
    setSearchInput('');
    setDebouncedQuery('');
    setSelectedCategory(ALL_CATEGORY);
    setExpiresWithinDays(undefined);
    setSortBy('recent');
  };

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

      {/* Buscador + Filtros de orden y vencimiento */}
      <View className="px-5 pb-2">
        <View className="flex-row items-center h-11 px-3.5 rounded-2xl bg-field border border-charcoal mb-3">
          <Ionicons name="search-outline" size={18} color={THEME_COLORS.ash} />
          <TextInput
            value={searchInput}
            onChangeText={setSearchInput}
            placeholder="Buscar comercio, rubro o beneficio..."
            placeholderTextColor={THEME_COLORS.ash}
            returnKeyType="search"
            autoCorrect={false}
            maxLength={80}
            className="flex-1 ml-2.5 text-platinum font-montserrat text-sm"
            style={{ paddingVertical: 0, textAlignVertical: 'center', includeFontPadding: false }}
            accessibilityLabel="Buscar beneficios por comercio, rubro o título"
          />
          {isFetching && !isLoading ? (
            <ActivityIndicator size="small" color={THEME_COLORS.gold} />
          ) : searchInput.length > 0 ? (
            <TouchableOpacity
              onPress={() => {
                setSearchInput('');
                setDebouncedQuery('');
              }}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              accessibilityRole="button"
              accessibilityLabel="Limpiar búsqueda"
            >
              <Ionicons name="close-circle" size={18} color={THEME_COLORS.ash} />
            </TouchableOpacity>
          ) : null}
        </View>

        {/* Controles compactos: Orden + Vencimiento */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 8, paddingRight: 8 }}
        >
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => {
              void Haptics.selectionAsync();
              setSortBy((prev) => (prev === 'recent' ? 'expiring' : 'recent'));
            }}
            accessibilityRole="button"
            accessibilityLabel="Cambiar orden de beneficios"
            className={`h-8 px-3 rounded-full border flex-row items-center ${
              sortBy === 'expiring'
                ? 'bg-gold/15 border-gold/55'
                : 'bg-surface border-charcoal'
            }`}
          >
            <Ionicons
              name="swap-vertical-outline"
              size={13}
              color={sortBy === 'expiring' ? THEME_COLORS.gold : THEME_COLORS.ash}
            />
            <Text
              className={`text-[11px] ml-1.5 ${
                sortBy === 'expiring'
                  ? 'text-gold font-montserrat-bold'
                  : 'text-platinum font-montserrat-medium'
              }`}
            >
              {sortBy === 'expiring' ? 'Vencen antes' : 'Más recientes'}
            </Text>
          </TouchableOpacity>

          {EXPIRY_FILTER_OPTIONS.map((opt) => {
            const isActive = expiresWithinDays === opt.days;
            return (
              <TouchableOpacity
                key={opt.days}
                activeOpacity={0.85}
                onPress={() => {
                  void Haptics.selectionAsync();
                  setExpiresWithinDays((prev) => (prev === opt.days ? undefined : opt.days));
                }}
                accessibilityRole="button"
                accessibilityState={{ selected: isActive }}
                accessibilityLabel={`Filtrar beneficios que ${opt.label}`}
                className={`h-8 px-3 rounded-full border flex-row items-center ${
                  isActive
                    ? 'bg-warning/15 border-warning/55'
                    : 'bg-surface border-charcoal'
                }`}
              >
                <Ionicons
                  name="time-outline"
                  size={13}
                  color={isActive ? THEME_COLORS.warning : THEME_COLORS.ash}
                />
                <Text
                  className={`text-[11px] ml-1.5 ${
                    isActive
                      ? 'text-warning font-montserrat-bold'
                      : 'text-platinum font-montserrat-medium'
                  }`}
                >
                  {opt.label}
                </Text>
              </TouchableOpacity>
            );
          })}

          {hasActiveFilters && (
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={handleResetFilters}
              accessibilityRole="button"
              accessibilityLabel="Limpiar todos los filtros"
              className="h-8 px-3 rounded-full border border-white/15 bg-field flex-row items-center"
            >
              <Ionicons name="close" size={13} color={THEME_COLORS.ash} />
              <Text className="text-ash font-montserrat-semibold text-[11px] ml-1">
                Limpiar
              </Text>
            </TouchableOpacity>
          )}
        </ScrollView>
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
          data={promotions}
          keyExtractor={(item) => item.id}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 6, paddingBottom: 36 }}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={isRefetching || isRefetchingVouchers}
              onRefresh={() => {
                setNowMs(Date.now());
                void Promise.all([refetch(), refetchCategories(), refetchMyVouchers()]);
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
                {hasActiveFilters
                  ? 'No encontramos beneficios con esos filtros'
                  : 'Todavía no hay beneficios activos'}
              </Text>
              <Text className="text-ash font-montserrat text-xs text-center mt-1.5 leading-5">
                {hasActiveFilters
                  ? 'Probá con otra búsqueda, otro rubro o ampliá el plazo de vencimiento.'
                  : 'Cuando se habiliten promociones para conductores aparecerán acá.'}
              </Text>
              {hasActiveFilters && (
                <TouchableOpacity
                  onPress={handleResetFilters}
                  accessibilityRole="button"
                  accessibilityLabel="Limpiar filtros de beneficios"
                  className="mt-4 px-5 py-2.5 rounded-full bg-gold"
                >
                  <Text className="text-obsidian font-montserrat-bold text-xs">
                    Limpiar filtros
                  </Text>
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
