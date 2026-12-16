import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  Linking,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRootNavigationState, useRouter, type Href } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { THEME_COLORS } from '../../../core/constants/theme';
import { useWalletStore } from '../../../presentation/wallet/store/useWalletStore';
import * as Haptics from 'expo-haptics';
import { CircleIconButton } from '../../../presentation/components/ui/CircleIconButton';
import { Button } from '../../../presentation/components/ui/Button';
import { MetallicDivider } from '../../../presentation/components/ui/MetallicDivider';
import { MineralSurface } from '../../../presentation/components/ui/MineralSurface';
import { SkeletonBox } from '../../../presentation/components/ui/SkeletonBox';
import { StatusPill, type StatusPillVariant } from '../../../presentation/components/ui/StatusPill';
import type { PayoutRequestItem } from '../../../core/wallet/interface/wallet.interface';
import {
  getNormalizedPayoutStatusMeta,
  parseMoneySafe,
} from '../../../core/wallet/utils/wallet.utils';

const formatDate = (dateStr?: string | null) => {
  if (!dateStr) return '';
  try {
    const d = new Date(dateStr);
    return d.toLocaleDateString('es-AR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return dateStr;
  }
};

export default function PayoutHistoryScreen() {
  const router = useRouter();
  const rootNavigationState = useRootNavigationState();
  const isNavigationReady = Boolean(rootNavigationState?.key);

  const safeBack = useCallback((): void => {
    if (!isNavigationReady) return;
    try {
      if (router.canGoBack()) {
        router.back();
      } else {
        router.replace('/(home)/wallet' as Href);
      }
    } catch {
      // Evitar crash de Expo Router SDK 58 si el router aún inicializa
    }
  }, [isNavigationReady, router]);

  const {
    payoutsHistory,
    payoutsPagination,
    isLoadingPayouts,
    payoutsError,
    fetchPayoutsHistory,
  } = useWalletStore();

  const [isRefreshing, setIsRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);

  useEffect(() => {
    fetchPayoutsHistory(1, 20);
  }, [fetchPayoutsHistory]);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await fetchPayoutsHistory(1, 20);
    setIsRefreshing(false);
  };

  const handleLoadMore = async () => {
    if (
      loadingMore ||
      isLoadingPayouts ||
      !payoutsPagination ||
      payoutsPagination.page >= payoutsPagination.total_pages
    ) {
      return;
    }

    setLoadingMore(true);
    await fetchPayoutsHistory(payoutsPagination.page + 1, 20);
    setLoadingMore(false);
  };

  const handleOpenReceipt = async (url?: string | null) => {
    if (!url) return;
    const trimmedUrl = url.trim();
    if (!/^https:\/\//i.test(trimmedUrl)) {
      Alert.alert('Enlace inválido', 'El comprobante no tiene una dirección segura válida.');
      return;
    }
    try {
      const supported = await Linking.canOpenURL(trimmedUrl);
      if (supported) {
        await Linking.openURL(trimmedUrl);
      } else {
        Alert.alert('Error', 'No se puede abrir el enlace del comprobante.');
      }
    } catch {
      Alert.alert('Error', 'No se pudo abrir el comprobante. Intentá nuevamente.');
    }
  };

  const renderPayoutItem = useCallback(
    ({ item }: { item: PayoutRequestItem }) => {
      const badge = getNormalizedPayoutStatusMeta(item.status);
      const grossAmount = parseMoneySafe(item.amount);
      const feeAmount = item.fee_amount ? parseMoneySafe(item.fee_amount) : 0;
      const netAmount = item.net_amount
        ? parseMoneySafe(item.net_amount)
        : feeAmount > 0
        ? grossAmount - feeAmount
        : grossAmount;
      const isFailed = badge.isFailed;
      const isPaid = item.status === 'completed' || item.status === 'paid';
      const isPending = item.status === 'pending' || item.status === 'requested';
      const isImmediate = item.type === 'immediate';
      const statusVariant: StatusPillVariant = isFailed
        ? 'garnet'
        : isPaid
          ? 'emerald'
          : isPending
            ? 'amber'
            : 'rhodium';

      return (
        <MineralSurface tone="surface" accent="rhodium" className="rounded-3xl p-5 mb-4">
          {/* Header Card: Fecha, Tipo y Status Normalizado */}
          <View className="flex-row justify-between items-center mb-3">
            <View className="flex-row items-center flex-1 mr-2">
              <Text
                className="text-ash font-montserrat text-xs"
                style={{ fontVariant: ['tabular-nums'] }}
              >
                {formatDate(item.requested_at || item.created_at)}
              </Text>
              {item.type && (
                <View
                  className={`ml-2 px-2.5 py-0.5 rounded-full border ${
                    isImmediate
                      ? 'bg-warning-surface border-gold/40'
                      : 'bg-field border-charcoal'
                  }`}
                >
                  <Text
                    className={`font-montserrat-semibold text-[10px] ${
                      isImmediate ? 'text-gold' : 'text-platinum'
                    }`}
                  >
                    {isImmediate ? 'Inmediato' : 'Semanal'}
                  </Text>
                </View>
              )}
            </View>

            {/* Badge de Estado Normalizado */}
            <StatusPill
              label={badge.label}
              variant={statusVariant}
              icon={
                <Ionicons
                  name={badge.iconName}
                  size={13}
                  color={badge.iconColor}
                />
              }
              className="px-2.5 py-0.5"
            />
          </View>

          {/* Monto Principal */}
          <View className="mb-3">
            <Text
              className="text-platinum font-display text-3xl"
              style={{ fontVariant: ['tabular-nums'] }}
            >
              ${grossAmount.toFixed(2)}{' '}
              <Text className="text-ash text-sm font-montserrat">{item.currency || 'ARS'}</Text>
            </Text>

            {/* Desglose de Comisión y Neto si existe comisión */}
            {feeAmount > 0 ? (
              <MineralSurface tone="field" accent="none" className="mt-2.5 rounded-2xl p-3">
                <View className="flex-row justify-between items-center mb-1">
                  <Text className="text-ash text-[11px] font-montserrat">Comisión por retiro inmediato:</Text>
                  <Text
                    className="text-danger font-montserrat-semibold text-[11px]"
                    style={{ fontVariant: ['tabular-nums'] }}
                  >
                    -${feeAmount.toFixed(2)} ARS
                  </Text>
                </View>
                <View className="flex-row justify-between items-center">
                  <Text className="text-platinum font-montserrat-medium text-xs">Monto neto acreditado:</Text>
                  <Text
                    className="text-success font-montserrat-bold text-xs"
                    style={{ fontVariant: ['tabular-nums'] }}
                  >
                    ${netAmount.toFixed(2)} ARS
                  </Text>
                </View>
              </MineralSurface>
            ) : null}
          </View>

          {/* Aviso si fue fuera de horario y está pendiente */}
          {isPending && (item.is_outside_hours || item.scheduled_for) && (
            <View className="bg-warning-surface border border-warning/35 rounded-2xl p-3 mb-3 flex-row items-center">
              <Ionicons name="time-outline" size={16} color={THEME_COLORS.warning} />
              <Text className="text-warning font-montserrat-medium text-xs ml-2 flex-1">
                Agendado para procesamiento a partir de las 08:00 hs.
              </Text>
            </View>
          )}

          {/* Destino */}
          <View className="pt-1 mb-2">
            <Text className="text-ash font-montserrat-semibold text-[10px] uppercase tracking-[1.2px] mb-0.5">
              Destino
            </Text>
            <Text className="text-platinum font-montserrat-medium text-xs">
              {item.account_holder_name ? `${item.account_holder_name} · ` : ''}
              {item.destination_alias ? `Alias: ${item.destination_alias}` : item.destination_cbu_cvu || 'Cuenta Bancaria'}
            </Text>
            {item.destination_cbu_cvu && item.destination_alias && (
              <Text
                className="text-ash font-montserrat text-[11px] mt-0.5"
                style={{ fontVariant: ['tabular-nums'] }}
              >
                {item.payment_method || 'CBU/CVU'}: {item.destination_cbu_cvu}
              </Text>
            )}
          </View>

          {/* Motivo de rechazo y aclaración de reintegro de saldo */}
          {isFailed && (
            <MineralSurface
              tone="garnet"
              accent="none"
              className="border-danger/35 rounded-2xl p-3.5 mt-2"
            >
              <View className="flex-row items-center mb-1">
                <Ionicons name="close-circle" size={17} color={THEME_COLORS.danger} />
                <Text className="text-danger font-montserrat-bold text-xs ml-1.5">
                  Solicitud rechazada
                </Text>
              </View>
              {item.rejection_reason && (
                <Text className="text-platinum/85 font-montserrat text-xs leading-relaxed mb-2">
                  Motivo: {item.rejection_reason}
                </Text>
              )}
              <View className="flex-row items-center bg-danger/10 border border-danger/25 px-2.5 py-1.5 rounded-xl">
                <Ionicons name="refresh-outline" size={14} color={THEME_COLORS.danger} />
                <Text className="text-platinum/90 font-montserrat-semibold text-[11px] ml-1.5 flex-1">
                  El saldo fue reintegrado a tu saldo disponible.
                </Text>
              </View>
            </MineralSurface>
          )}

          {/* Referencia de transferencia y comprobante para pagados */}
          {isPaid && (
            <View className="mt-2">
              <MetallicDivider tone="mineral" className="my-3" />
              {item.transfer_reference && (
                <View className="flex-row items-center justify-between mb-2">
                  <Text className="text-ash text-xs font-montserrat">Referencia bancaria:</Text>
                  <Text
                    className="text-platinum font-montserrat-semibold text-xs"
                    style={{ fontVariant: ['tabular-nums'] }}
                  >
                    {item.transfer_reference}
                  </Text>
                </View>
              )}

              {item.receipt_url && (
                <TouchableOpacity
                  activeOpacity={0.85}
                  onPress={() => {
                    void handleOpenReceipt(item.receipt_url);
                  }}
                  className="flex-row items-center justify-center bg-warning-surface border border-gold/40 rounded-full py-2.5 mt-1"
                >
                  <Ionicons name="document-text-outline" size={16} color={THEME_COLORS.gold} />
                  <Text className="text-gold font-montserrat-semibold text-xs ml-2">
                    Ver comprobante
                  </Text>
                </TouchableOpacity>
              )}
            </View>
          )}
        </MineralSurface>
      );
    },
    []
  );

  return (
    <SafeAreaView className="flex-1 bg-obsidian" edges={['top', 'bottom']}>
      <StatusBar style="light" />

      {/* Header */}
      <View className="px-5 py-3 flex-row items-center">
        <CircleIconButton
          icon="arrow-back"
          accessibilityLabel="Volver a la bóveda"
          onPress={() => {
            void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            safeBack();
          }}
        />
        <Text className="text-platinum font-display text-2xl ml-4">
          Retiros
        </Text>
      </View>

      {isLoadingPayouts && payoutsHistory.length === 0 ? (
        <View className="flex-1 px-5 pt-3 gap-4">
          <SkeletonBox className="h-36 w-full rounded-3xl" />
          <SkeletonBox className="h-36 w-full rounded-3xl" />
          <SkeletonBox className="h-36 w-full rounded-3xl" />
        </View>
      ) : payoutsError && payoutsHistory.length === 0 ? (
        <View className="flex-1 items-center justify-center px-6">
          <MineralSurface
            tone="surface"
            accent="rhodium"
            className="w-full max-w-[340px] rounded-3xl p-6 items-center"
          >
            <View className="w-14 h-14 rounded-2xl bg-danger-surface border border-danger/35 items-center justify-center mb-4">
              <Ionicons name="alert-circle-outline" size={28} color={THEME_COLORS.danger} />
            </View>
            <Text className="text-platinum font-display text-lg text-center mb-1.5">
              No se pudo cargar el historial
            </Text>
            <Text className="text-ash font-montserrat text-xs text-center leading-5 mb-5">
              {payoutsError}
            </Text>
            <Button
              label="Reintentar"
              onPress={() => {
                void fetchPayoutsHistory(1, 20);
              }}
            />
          </MineralSurface>
        </View>
      ) : (
        <FlatList
          data={payoutsHistory}
          keyExtractor={(item) => item.id}
          renderItem={renderPayoutItem}
          contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 12, paddingBottom: 40 }}
          refreshControl={
            <RefreshControl
              refreshing={isRefreshing}
              onRefresh={handleRefresh}
              tintColor={THEME_COLORS.gold}
              colors={[THEME_COLORS.gold]}
            />
          }
          onEndReached={handleLoadMore}
          onEndReachedThreshold={0.3}
          ListFooterComponent={
            loadingMore ? (
              <View className="py-4 items-center">
                <ActivityIndicator size="small" color={THEME_COLORS.gold} />
              </View>
            ) : undefined
          }
          ListEmptyComponent={
            <MineralSurface
              tone="surface"
              accent="rhodium"
              className="mt-8 rounded-3xl p-8 items-center justify-center"
            >
              {/* Image slot: Ilustración para estado vacío del historial de retiros */}
              <View className="w-16 h-16 rounded-2xl bg-field border border-charcoal items-center justify-center mb-4">
                <Ionicons name="wallet-outline" size={28} color={THEME_COLORS.gold} />
              </View>
              <Text className="text-platinum font-display text-lg text-center mb-1.5">
                Sin solicitudes de retiro
              </Text>
              <Text className="text-ash font-montserrat text-xs text-center leading-5">
                Cuando solicites el retiro de tus ganancias, vas a poder realizar el seguimiento y ver los comprobantes acá.
              </Text>
            </MineralSurface>
          }
        />
      )}
    </SafeAreaView>
  );
}
