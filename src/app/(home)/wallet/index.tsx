import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  RefreshControl,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { THEME_COLORS } from '../../../core/constants/theme';
import {
  MIN_IMMEDIATE_PAYOUT_AMOUNT,
  getDriverDebtAmount,
  getDriverDebtLimit,
  getNormalizedPayoutStatusMeta,
  isDriverDebtBlocked,
  parseMoneySafe,
} from '../../../core/wallet/utils/wallet.utils';
import { Button } from '../../../presentation/components/ui/Button';
import { CircleIconButton } from '../../../presentation/components/ui/CircleIconButton';
import { MetallicDivider } from '../../../presentation/components/ui/MetallicDivider';
import { MineralSurface } from '../../../presentation/components/ui/MineralSurface';
import { SkeletonBox } from '../../../presentation/components/ui/SkeletonBox';
import { StatusPill, type StatusPillVariant } from '../../../presentation/components/ui/StatusPill';
import { DebtWarningBanner } from '../../../presentation/components/wallet/DebtWarningBanner';
import { PayoutModal } from '../../../presentation/components/wallet/PayoutModal';
import { useDebtPaymentFlow } from '../../../presentation/wallet/hooks/useDebtPaymentFlow';
import { useWalletStore } from '../../../presentation/wallet/store/useWalletStore';

const formatArs = (value: number): string => {
  const abs = Math.abs(value);
  const formatted = abs.toLocaleString('es-AR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return value < 0 ? `-$${formatted}` : `$${formatted}`;
};

const getTransactionMeta = (type: string, amount: number): {
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  color: string;
} => {
  switch (type) {
    case 'manual_adjustment':
      return {
        label: 'Ajuste de Administración',
        icon: 'construct-outline',
        color: amount >= 0 ? THEME_COLORS.success : THEME_COLORS.danger,
      };
    case 'debt_settlement':
      return {
        label: 'Rendición de Comisiones',
        icon: 'checkmark-done-circle-outline',
        color: THEME_COLORS.success,
      };
    case 'trip_earning':
      return {
        label: 'Ganancia de Viaje Digital',
        icon: 'car-outline',
        color: THEME_COLORS.success,
      };
    case 'trip_commission_debt':
      return {
        label: 'Comisión Viaje en Efectivo',
        icon: 'cash-outline',
        color: THEME_COLORS.danger,
      };
    case 'payout':
      return {
        label: 'Retiro Bancario',
        icon: 'wallet-outline',
        color: THEME_COLORS.gold,
      };
    case 'cancellation_compensation':
      return {
        label: 'Compensación por Cancelación',
        icon: 'shield-checkmark-outline',
        color: THEME_COLORS.success,
      };
    case 'trip_refund':
    case 'trip_chargeback':
      return {
        label: 'Reverso / Contracargo',
        icon: 'refresh-outline',
        color: THEME_COLORS.gold,
      };
    default:
      return {
        label: 'Movimiento de Cuenta',
        icon: 'receipt-outline',
        color: amount >= 0 ? THEME_COLORS.success : THEME_COLORS.danger,
      };
  }
};

const formatDate = (dateStr: string) => {
  try {
    const d = new Date(dateStr);
    return d.toLocaleDateString('es-AR', {
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return dateStr;
  }
};

type TransactionFilter = 'all' | 'earnings' | 'commissions' | 'payouts';

export default function WalletScreen() {
  const {
    summary,
    transactions,
    payoutMethod,
    isLoading,
    isLoadingTransactions,
    error,
    transactionsError,
    fetchSummary,
    fetchTransactions,
    fetchPayoutMethod,
  } = useWalletStore();

  const [isPayoutModalVisible, setPayoutModalVisible] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [activeFilter, setActiveFilter] = useState<TransactionFilter>('all');

  const {
    uiStatus: debtPaymentStatus,
    feedbackMessage: debtPaymentMessage,
    isBusy: isDebtPaymentBusy,
    startDebtPayment,
    verifyCurrentPayment,
    resetFeedback: resetDebtPaymentFeedback,
  } = useDebtPaymentFlow();

  useEffect(() => {
    fetchSummary();
    fetchTransactions();
    fetchPayoutMethod();
  }, [fetchSummary, fetchTransactions, fetchPayoutMethod]);

  const onRefresh = async () => {
    setIsRefreshing(true);
    await Promise.all([fetchSummary(), fetchTransactions(), fetchPayoutMethod()]);
    setIsRefreshing(false);
  };

  const filteredTransactions = transactions.filter((tx) => {
    const numAmount = parseMoneySafe(tx.amount);
    if (activeFilter === 'earnings') {
      return numAmount > 0 && tx.entry_type !== 'payout';
    }
    if (activeFilter === 'commissions') {
      return (
        tx.entry_type === 'trip_commission_debt' ||
        (numAmount < 0 && tx.entry_type !== 'payout')
      );
    }
    if (activeFilter === 'payouts') {
      return tx.entry_type === 'payout';
    }
    return true;
  });

  if (isLoading && !summary && transactions.length === 0) {
    return (
      <SafeAreaView className="flex-1 bg-obsidian" edges={['top', 'bottom']}>
        <StatusBar style="light" />
        <View className="px-5 py-3 flex-row items-center justify-between">
          <View className="flex-row items-center">
            <SkeletonBox className="h-11 w-11 rounded-full" />
            <SkeletonBox className="h-7 w-28 rounded-lg ml-4" />
          </View>
          <SkeletonBox className="h-11 w-11 rounded-full" />
        </View>
        <View className="flex-1 px-5 pt-4 gap-4">
          <SkeletonBox className="h-44 w-full rounded-3xl" />
          <SkeletonBox className="h-32 w-full rounded-3xl" />
          <SkeletonBox className="h-28 w-full rounded-3xl" />
          <View className="mt-auto pb-4 gap-3">
            <SkeletonBox className="h-14 w-full rounded-full" />
            <SkeletonBox className="h-14 w-full rounded-full" />
          </View>
        </View>
      </SafeAreaView>
    );
  }

  const isRestricted = summary?.is_cash_restricted;
  const isDebtBlocked = isDriverDebtBlocked(summary);
  const balance = parseMoneySafe(summary?.balance);
  const availableBalance = parseMoneySafe(summary?.available_balance);
  const debtLimit = getDriverDebtLimit(summary) || 50000;
  const hasPendingPayout = !!summary?.pending_payout;
  const pendingDebtAmount = getDriverDebtAmount(summary);
  const hasDebt = pendingDebtAmount > 0 || isDebtBlocked || Boolean(isRestricted);
  const canWithdraw = availableBalance > MIN_IMMEDIATE_PAYOUT_AMOUNT && !hasPendingPayout;

  const pendingPayoutMeta = summary?.pending_payout
    ? getNormalizedPayoutStatusMeta(summary.pending_payout.status)
    : null;

  const pendingPayoutVariant: StatusPillVariant = pendingPayoutMeta?.isFailed
    ? 'garnet'
    : summary?.pending_payout?.status === 'completed' || summary?.pending_payout?.status === 'paid'
      ? 'emerald'
      : 'amber';

  const handleShowHowItWorks = () => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    Alert.alert(
      '¿Cómo se calcula tu saldo?',
      'Las comisiones por viajes en efectivo se descuentan de tu saldo contable. Las ganancias de viajes digitales compensan automáticamente cualquier deuda pendiente. Los retiros semanales automáticos se acreditan cada lunes a las 16:00 hs sin costo.',
      [{ text: 'Entendido' }]
    );
  };

  return (
    <SafeAreaView className="flex-1 bg-obsidian" edges={['top', 'bottom']}>
      <StatusBar style="light" />

      {/* Header */}
      <View className="px-5 py-3 flex-row items-center justify-between">
        <View className="flex-row items-center">
          <CircleIconButton
            icon="arrow-back"
            accessibilityLabel="Volver al inicio"
            onPress={() => {
              void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              router.back();
            }}
          />
          <Text className="text-platinum font-display text-2xl ml-4">
            Bóveda
          </Text>
        </View>

        <CircleIconButton
          icon="time-outline"
          accessibilityLabel="Ver historial de retiros"
          onPress={() => {
            void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            router.push('/(home)/wallet/payout-history' as any);
          }}
        />
      </View>

      <ScrollView
        className="flex-1 px-5 pt-3"
        contentContainerStyle={{ paddingBottom: 24 }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={onRefresh}
            tintColor={THEME_COLORS.gold}
            colors={[THEME_COLORS.gold]}
          />
        }
      >
        {/* Error Banner with Retry */}
        {error && !summary && (
          <MineralSurface
            tone="garnet"
            accent="rhodium"
            className="rounded-3xl p-5 mb-4 border-danger/40"
          >
            <View className="flex-row items-center mb-2">
              <Ionicons name="alert-circle" size={20} color={THEME_COLORS.danger} />
              <Text className="text-danger font-montserrat-bold text-sm ml-2">
                No se pudo cargar tu billetera
              </Text>
            </View>
            <Text className="text-platinum/80 font-montserrat text-xs mb-3 leading-5">
              {error}
            </Text>
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel="Reintentar carga de billetera"
              onPress={onRefresh}
              className="self-start px-4 py-2 rounded-full bg-danger/15 border border-danger/40"
            >
              <Text className="text-danger font-montserrat-semibold text-xs">
                Reintentar
              </Text>
            </TouchableOpacity>
          </MineralSurface>
        )}

        {/* Banner preventivo (80%) o pausa operativa por deuda */}
        <DebtWarningBanner
          summary={summary}
          className="mb-4"
          onPressRegularize={() => {
            void startDebtPayment();
          }}
        />

        {/* Estado en vivo del pago de deuda (Mercado Pago) */}
        {debtPaymentMessage && (
          <MineralSurface
            tone={
              debtPaymentStatus === 'rejected' ||
              debtPaymentStatus === 'cancelled' ||
              debtPaymentStatus === 'expired' ||
              debtPaymentStatus === 'error'
                ? 'garnet'
                : 'surface'
            }
            accent="gold"
            className={`rounded-3xl p-4 mb-4 ${
              debtPaymentStatus === 'approved'
                ? 'border-success/45'
                : debtPaymentStatus === 'verifying' ||
                    debtPaymentStatus === 'creating' ||
                    debtPaymentStatus === 'pending'
                  ? 'border-gold/45'
                  : 'border-danger/45'
            }`}
          >
            <View className="flex-row items-center">
              {isDebtPaymentBusy ? (
                <ActivityIndicator
                  size="small"
                  color={THEME_COLORS.gold}
                  style={{ marginRight: 10 }}
                />
              ) : (
                <Ionicons
                  name={
                    debtPaymentStatus === 'approved'
                      ? 'checkmark-circle'
                      : debtPaymentStatus === 'pending'
                        ? 'time-outline'
                        : 'alert-circle'
                  }
                  size={20}
                  color={
                    debtPaymentStatus === 'approved'
                      ? THEME_COLORS.success
                      : debtPaymentStatus === 'pending'
                        ? THEME_COLORS.warning
                        : THEME_COLORS.danger
                  }
                  style={{ marginRight: 10 }}
                />
              )}
              <Text className="text-platinum font-montserrat-medium text-xs flex-1 leading-5">
                {debtPaymentMessage}
              </Text>
              {!isDebtPaymentBusy && (
                <TouchableOpacity
                  onPress={resetDebtPaymentFeedback}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  accessibilityRole="button"
                  accessibilityLabel="Cerrar aviso de pago"
                  className="ml-2"
                >
                  <Ionicons name="close" size={16} color={THEME_COLORS.ash} />
                </TouchableOpacity>
              )}
            </View>

            {(debtPaymentStatus === 'pending' || debtPaymentStatus === 'error') && (
              <TouchableOpacity
                activeOpacity={0.75}
                onPress={() => {
                  void verifyCurrentPayment();
                }}
                accessibilityRole="button"
                accessibilityLabel="Verificar acreditación del pago ahora"
                className="self-start mt-3 px-4 py-1.5 rounded-full bg-field border border-gold/40"
              >
                <Text className="text-gold font-montserrat-semibold text-xs">
                  Verificar acreditación
                </Text>
              </TouchableOpacity>
            )}
          </MineralSurface>
        )}

        {/* Hero Balance / Debt Card */}
        <MineralSurface
          tone={hasDebt ? 'garnet' : 'benefit'}
          accent="gold"
          className={`rounded-3xl p-6 mb-4 ${
            hasDebt ? 'border-danger/35' : 'border-gold/30'
          }`}
        >
          <View className="flex-row items-center justify-between mb-3">
            <Text
              className={`font-montserrat-semibold text-[11px] uppercase tracking-[1.2px] ${
                hasDebt ? 'text-danger' : 'text-gold'
              }`}
            >
              {hasDebt ? 'SALDO ACTUAL · DEUDA' : 'SALDO DISPONIBLE'}
            </Text>

            <StatusPill
              label={
                isDebtBlocked
                  ? 'PAUSADA'
                  : hasDebt
                    ? isRestricted
                      ? 'BLOQUEANTE'
                      : 'PENDIENTE'
                    : 'AL DÍA'
              }
              variant={
                isDebtBlocked || isRestricted
                  ? 'garnet'
                  : hasDebt
                    ? 'amber'
                    : 'emerald'
              }
            />
          </View>

          <Text
            className={`font-display text-[38px] leading-[46px] mb-3 ${
              hasDebt ? 'text-danger' : 'text-gold'
            }`}
            style={{ fontVariant: ['tabular-nums'] }}
          >
            {hasDebt ? formatArs(balance) : formatArs(availableBalance)}
          </Text>

          <Text
            className="text-platinum/85 font-montserrat text-sm leading-5"
            style={{ fontVariant: ['tabular-nums'] }}
          >
            {hasDebt
              ? `Comisiones de viajes en efectivo. ${
                  isDebtBlocked
                    ? 'Tu cuenta está pausada por superar el límite. Regularizá con Mercado Pago para volver a conectarte.'
                    : isRestricted
                      ? 'Mientras tengas deuda no vas a recibir ofertas en efectivo.'
                      : 'Podés regularizarla al instante con Mercado Pago o compensarla con viajes digitales.'
                }`
              : `Saldo total contable ${formatArs(balance)} · Límite operativo ${formatArs(debtLimit)}.`}
          </Text>
        </MineralSurface>

        {/* Pending Payout Banner */}
        {summary?.pending_payout && pendingPayoutMeta && (
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => {
              void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              router.push('/(home)/wallet/payout-history' as any);
            }}
            className="mb-4"
          >
            <MineralSurface
              tone="surface"
              accent="gold"
              className="rounded-3xl p-5 border-gold/35"
            >
              <View className="flex-row items-center justify-between mb-2">
                <StatusPill
                  label={pendingPayoutMeta.label}
                  variant={pendingPayoutVariant}
                  icon={
                    <Ionicons
                      name={pendingPayoutMeta.iconName}
                      size={13}
                      color={pendingPayoutMeta.iconColor}
                    />
                  }
                />
                <Ionicons name="chevron-forward" size={16} color={THEME_COLORS.gold} />
              </View>

              <Text
                className="text-platinum font-display text-2xl my-1"
                style={{ fontVariant: ['tabular-nums'] }}
              >
                {formatArs(parseMoneySafe(summary.pending_payout.amount))}{' '}
                <Text className="text-ash text-xs font-montserrat">{summary.currency || 'ARS'}</Text>
              </Text>

              {summary.pending_payout.fee_amount && parseMoneySafe(summary.pending_payout.fee_amount) > 0 && (
                <Text
                  className="text-ash text-xs font-montserrat mb-1"
                  style={{ fontVariant: ['tabular-nums'] }}
                >
                  Comisión: {formatArs(parseMoneySafe(summary.pending_payout.fee_amount))} · Neto:{' '}
                  <Text className="text-success font-montserrat-semibold">
                    {formatArs(parseMoneySafe(summary.pending_payout.net_amount || summary.pending_payout.amount))}
                  </Text>
                </Text>
              )}

              {summary.pending_payout.is_outside_hours && (
                <View className="bg-warning-surface border border-warning/35 rounded-full px-3 py-1 my-1 self-start">
                  <Text className="text-warning font-montserrat-medium text-[11px]">
                    Agendado para las 08:00 hs (fuera de horario)
                  </Text>
                </View>
              )}

              <Text
                className="text-ash text-xs font-montserrat mt-1"
                style={{ fontVariant: ['tabular-nums'] }}
              >
                Solicitado el {formatDate(summary.pending_payout.requested_at || summary.pending_payout.created_at || '')}. Tocá para ver el historial.
              </Text>
            </MineralSurface>
          </TouchableOpacity>
        )}

        {/* Cómo se salda / Detalle de cuenta */}
        <MineralSurface tone="surface" accent="rhodium" className="rounded-3xl p-5 mb-5">
          <Text className="text-ash font-montserrat-semibold text-[11px] uppercase tracking-[1.2px] mb-3.5">
            {hasDebt ? 'CÓMO SE SALDA' : 'RESUMEN DE CUENTA'}
          </Text>

          <View className="gap-2.5">
            {hasDebt ? (
              <View className="flex-row justify-between items-center">
                <Text className="text-ash font-montserrat text-sm">Deuda pendiente</Text>
                <Text
                  className="text-platinum font-montserrat-bold text-sm"
                  style={{ fontVariant: ['tabular-nums'] }}
                >
                  {formatArs(pendingDebtAmount)}
                </Text>
              </View>
            ) : null}

            <View className="flex-row justify-between items-center">
              <Text className="text-ash font-montserrat text-sm">Saldo disponible para retiros</Text>
              <Text
                className="text-platinum font-montserrat-bold text-sm"
                style={{ fontVariant: ['tabular-nums'] }}
              >
                {formatArs(availableBalance)}
              </Text>
            </View>

            {summary?.breakdown && parseMoneySafe(summary.breakdown.trip_earnings) > 0 && (
              <View className="flex-row justify-between items-center">
                <Text className="text-ash font-montserrat text-sm">Ganancias digitales</Text>
                <Text
                  className="text-success font-montserrat-semibold text-sm"
                  style={{ fontVariant: ['tabular-nums'] }}
                >
                  +{formatArs(parseMoneySafe(summary.breakdown.trip_earnings))}
                </Text>
              </View>
            )}

            {summary?.breakdown && parseMoneySafe(summary.breakdown.cash_commission_debt) > 0 && (
              <View className="flex-row justify-between items-center">
                <Text className="text-ash font-montserrat text-sm">Comisiones en efectivo</Text>
                <Text
                  className="text-danger font-montserrat-semibold text-sm"
                  style={{ fontVariant: ['tabular-nums'] }}
                >
                  {formatArs(parseMoneySafe(summary.breakdown.cash_commission_debt))}
                </Text>
              </View>
            )}

            {summary?.breakdown && parseMoneySafe(summary.breakdown.paid_out) > 0 && (
              <View className="flex-row justify-between items-center">
                <Text className="text-ash font-montserrat text-sm">Retiros pagados</Text>
                <Text
                  className="text-platinum font-montserrat-semibold text-sm"
                  style={{ fontVariant: ['tabular-nums'] }}
                >
                  -{formatArs(parseMoneySafe(summary.breakdown.paid_out))}
                </Text>
              </View>
            )}
          </View>
        </MineralSurface>

        {/* Accesos directos: Cuenta de Cobro e Historial */}
        <View className="flex-row gap-3 mb-5">
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => {
              void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              router.push('/(home)/wallet/payout-method' as any);
            }}
            className="flex-1"
            accessibilityRole="button"
            accessibilityLabel="Configurar cuenta de cobro"
          >
            <MineralSurface
              tone="surface"
              accent="rhodium"
              className="flex-1 rounded-3xl p-4 justify-between min-h-[112px]"
            >
              <View className="flex-row items-center justify-between">
                <View className="w-9 h-9 rounded-2xl bg-field border border-charcoal items-center justify-center">
                  <Ionicons name="card-outline" size={18} color={THEME_COLORS.gold} />
                </View>
                {!payoutMethod ? (
                  <StatusPill label="Pendiente" variant="amber" className="px-2.5 py-0.5" />
                ) : (
                  <Ionicons name="chevron-forward" size={16} color={THEME_COLORS.ash} />
                )}
              </View>

              <View className="mt-3">
                <Text className="text-platinum font-montserrat-bold text-xs">
                  Cuenta de cobro
                </Text>
                <Text className="text-ash font-montserrat text-[11px] mt-0.5" numberOfLines={1}>
                  {payoutMethod
                    ? `${payoutMethod.account_type}: ${payoutMethod.alias || payoutMethod.cbu_cvu || 'Configurada'}`
                    : 'Sin configurar'}
                </Text>
              </View>
            </MineralSurface>
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => {
              void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              router.push('/(home)/wallet/payout-history' as any);
            }}
            className="flex-1"
            accessibilityRole="button"
            accessibilityLabel="Ver historial de retiros"
          >
            <MineralSurface
              tone="surface"
              accent="rhodium"
              className="flex-1 rounded-3xl p-4 justify-between min-h-[112px]"
            >
              <View className="flex-row items-center justify-between">
                <View className="w-9 h-9 rounded-2xl bg-field border border-charcoal items-center justify-center">
                  <Ionicons name="time-outline" size={18} color={THEME_COLORS.platinum} />
                </View>
                <Ionicons name="chevron-forward" size={16} color={THEME_COLORS.ash} />
              </View>

              <View className="mt-3">
                <Text className="text-platinum font-montserrat-bold text-xs">
                  Historial de retiros
                </Text>
                <Text className="text-ash font-montserrat text-[11px] mt-0.5">
                  Ver solicitudes y recibos
                </Text>
              </View>
            </MineralSurface>
          </TouchableOpacity>
        </View>

        {/* Movimientos */}
        <View className="mb-4">
          <Text className="text-ash font-montserrat-semibold text-[11px] uppercase tracking-[1.5px] mb-3 px-1">
            MOVIMIENTOS
          </Text>

          {transactions.length > 0 && (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              className="mb-3"
              contentContainerStyle={{ paddingRight: 8, gap: 8 }}
            >
              {[
                { id: 'all', label: 'Todos' },
                { id: 'earnings', label: 'Ingresos' },
                { id: 'commissions', label: 'Comisiones' },
                { id: 'payouts', label: 'Retiros CBU' },
              ].map((tab) => {
                const isActive = activeFilter === tab.id;
                return (
                  <TouchableOpacity
                    key={tab.id}
                    activeOpacity={0.8}
                    onPress={() => {
                      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                      setActiveFilter(tab.id as TransactionFilter);
                    }}
                    className={`h-9 px-4 rounded-full border items-center justify-center ${
                      isActive
                        ? 'bg-warning-surface border-gold'
                        : 'bg-field border-charcoal'
                    }`}
                    accessibilityRole="button"
                    accessibilityLabel={`Filtrar por ${tab.label}`}
                  >
                    <Text
                      className={`text-xs ${
                        isActive
                          ? 'text-gold font-montserrat-bold'
                          : 'text-ash font-montserrat-medium'
                      }`}
                    >
                      {tab.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          )}

          {isLoadingTransactions && transactions.length === 0 ? (
            <View className="gap-2.5">
              <SkeletonBox className="h-16 w-full rounded-2xl" />
              <SkeletonBox className="h-16 w-full rounded-2xl" />
            </View>
          ) : transactionsError && transactions.length === 0 ? (
            <MineralSurface
              tone="garnet"
              accent="rhodium"
              className="rounded-3xl p-5 border-danger/35"
            >
              <View className="flex-row items-center mb-2">
                <Ionicons name="alert-circle" size={20} color={THEME_COLORS.danger} />
                <Text className="text-danger font-montserrat-bold text-sm ml-2">
                  No se pudieron cargar los movimientos
                </Text>
              </View>
              <Text className="text-platinum/80 font-montserrat text-xs mb-3">
                {transactionsError}
              </Text>
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel="Reintentar carga de movimientos"
                onPress={() => {
                  void fetchTransactions();
                }}
                className="self-start px-4 py-2 rounded-full bg-danger/15 border border-danger/40"
              >
                <Text className="text-danger font-montserrat-semibold text-xs">
                  Reintentar
                </Text>
              </TouchableOpacity>
            </MineralSurface>
          ) : filteredTransactions.length === 0 ? (
            <MineralSurface
              tone="surface"
              accent="rhodium"
              className="rounded-3xl px-6 py-8 items-center justify-center"
            >
              {/* Image slot: Ilustración sutil de estado vacío de movimientos en Bóveda */}
              <Text className="text-ash font-montserrat text-sm text-center leading-5">
                {transactions.length === 0
                  ? 'Todavía no hay movimientos en este período.\nLos cobros en efectivo y comisiones aparecen acá, en orden cronológico.'
                  : 'No hay movimientos registrados en esta categoría.'}
              </Text>
            </MineralSurface>
          ) : (
            <MineralSurface tone="surface" accent="rhodium" className="rounded-3xl">
              {transactionsError && (
                <View className="p-3.5 bg-danger-surface border-b border-danger/30 flex-row items-center justify-between">
                  <View className="flex-row items-center flex-1 pr-3">
                    <Ionicons name="alert-circle" size={18} color={THEME_COLORS.danger} />
                    <Text className="text-platinum/85 font-montserrat text-xs ml-2 flex-1">
                      {transactionsError}
                    </Text>
                  </View>
                  <TouchableOpacity
                    accessibilityRole="button"
                    accessibilityLabel="Reintentar carga de movimientos"
                    onPress={() => {
                      void fetchTransactions();
                    }}
                    className="px-3 py-1.5 rounded-full bg-danger/15 border border-danger/40"
                  >
                    <Text className="text-danger font-montserrat-semibold text-xs">
                      Reintentar
                    </Text>
                  </TouchableOpacity>
                </View>
              )}
              {filteredTransactions.map((tx, index) => {
                const numAmount = parseMoneySafe(tx.amount);
                const isPositive = numAmount > 0;
                const meta = getTransactionMeta(tx.entry_type, numAmount);
                const isLast = index === filteredTransactions.length - 1;

                return (
                  <View key={tx.id}>
                    <View className="p-4 flex-row items-center justify-between">
                      <View className="flex-row items-center flex-1 mr-3">
                        <View
                          style={{ backgroundColor: `${meta.color}18` }}
                          className="w-10 h-10 rounded-2xl items-center justify-center mr-3 border border-charcoal"
                        >
                          <Ionicons name={meta.icon} size={18} color={meta.color} />
                        </View>
                        <View className="flex-1">
                          <Text
                            className="text-platinum font-montserrat-semibold text-sm"
                            numberOfLines={1}
                          >
                            {meta.label}
                          </Text>
                          <Text
                            className="text-ash font-montserrat text-xs mt-0.5"
                            style={{ fontVariant: ['tabular-nums'] }}
                          >
                            {formatDate(tx.created_at)}
                            {tx.notes ? ` · ${tx.notes}` : ''}
                          </Text>
                        </View>
                      </View>

                      <Text
                        className={`font-montserrat-bold text-sm ${
                          isPositive ? 'text-success' : 'text-danger'
                        }`}
                        style={{ fontVariant: ['tabular-nums'] }}
                      >
                        {isPositive
                          ? `+${formatArs(numAmount)}`
                          : `-${formatArs(Math.abs(numAmount))}`}
                      </Text>
                    </View>
                    {!isLast ? <MetallicDivider tone="mineral" className="my-0" /> : null}
                  </View>
                );
              })}
            </MineralSurface>
          )}
        </View>
      </ScrollView>

      {/* Bottom Action Dock */}
      <View className="px-5 pt-3 pb-4 bg-obsidian border-t border-charcoal/60 gap-3">
        {pendingDebtAmount > 0 ? (
          <Button
            label={
              debtPaymentStatus === 'creating'
                ? 'Abriendo Mercado Pago...'
                : debtPaymentStatus === 'verifying'
                  ? 'Verificando acreditación...'
                  : 'Regularizar Deuda'
            }
            variant="primary"
            isLoading={isDebtPaymentBusy}
            disabled={isDebtPaymentBusy}
            accessibilityLabel="Regularizar Deuda con Mercado Pago"
            onPress={() => {
              void startDebtPayment();
            }}
          />
        ) : hasPendingPayout ? (
          <View className="w-full rounded-full py-3.5 px-5 bg-surface border border-charcoal items-center justify-center">
            <Text className="text-ash font-montserrat-semibold text-sm">
              Solicitud de retiro en curso
            </Text>
          </View>
        ) : (
          <Button
            label={
              availableBalance <= 0
                ? 'Sin saldo disponible'
                : availableBalance <= MIN_IMMEDIATE_PAYOUT_AMOUNT
                  ? 'Mínimo para retiro: > $500'
                  : 'Solicitar retiro inmediato'
            }
            disabled={!canWithdraw}
            onPress={() => {
              void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
              setPayoutModalVisible(true);
            }}
          />
        )}

        <TouchableOpacity
          activeOpacity={0.8}
          onPress={handleShowHowItWorks}
          accessibilityRole="button"
          accessibilityLabel="Ver cómo se calcula el saldo"
          className="w-full min-h-[54px] rounded-full bg-field border border-charcoal items-center justify-center"
        >
          <Text className="text-platinum font-montserrat-bold text-base">
            Ver cómo se calcula
          </Text>
        </TouchableOpacity>
      </View>

      {/* Payout Modal */}
      <PayoutModal
        visible={isPayoutModalVisible}
        onClose={() => setPayoutModalVisible(false)}
        availableBalance={canWithdraw ? availableBalance : 0}
      />
    </SafeAreaView>
  );
}
