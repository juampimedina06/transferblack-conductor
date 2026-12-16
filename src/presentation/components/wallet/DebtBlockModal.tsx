import React from 'react';
import { ActivityIndicator, Modal, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';

import { THEME_COLORS } from '../../../core/constants/theme';
import {
  getDriverDebtAmount,
  getDriverDebtLimit,
} from '../../../core/wallet/utils/wallet.utils';
import { useDebtPaymentFlow } from '../../wallet/hooks/useDebtPaymentFlow';
import { useWalletStore } from '../../wallet/store/useWalletStore';
import { Button } from '../ui/Button';
import { MetallicDivider } from '../ui/MetallicDivider';
import { MineralSurface } from '../ui/MineralSurface';
import { StatusPill } from '../ui/StatusPill';

interface DebtBlockModalProps {
  visible: boolean;
  onClose: () => void;
  onUnblocked?: () => void;
}

const formatArs = (value: number): string => {
  return `$${Math.abs(value).toLocaleString('es-AR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
};

export const DebtBlockModal: React.FC<DebtBlockModalProps> = ({
  visible,
  onClose,
  onUnblocked,
}) => {
  const summary = useWalletStore((state) => state.summary);
  const debtAmount = getDriverDebtAmount(summary);
  const debtLimit = getDriverDebtLimit(summary);

  const {
    uiStatus,
    feedbackMessage,
    isBusy,
    startDebtPayment,
    verifyCurrentPayment,
    resetFeedback,
  } = useDebtPaymentFlow({
    onApproved: () => {
      onUnblocked?.();
      onClose();
    },
  });

  const handleClose = (): void => {
    if (isBusy) return;
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    resetFeedback();
    onClose();
  };

  const isErrorLike =
    uiStatus === 'rejected' ||
    uiStatus === 'cancelled' ||
    uiStatus === 'expired' ||
    uiStatus === 'error';

  const isPending = uiStatus === 'pending';
  const isVerifying = uiStatus === 'verifying';

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={handleClose}>
      <View className="flex-1 bg-black/85 justify-center items-center px-5">
        <MineralSurface
          tone="sheet"
          accent="gold"
          className="w-full max-w-sm rounded-3xl p-6 border-danger/35"
        >
          {/* Header Icon & Title */}
          <View className="items-center mb-5">
            <View className="w-16 h-16 rounded-2xl bg-danger-surface border border-danger/40 items-center justify-center mb-3">
              <Ionicons name="wallet-outline" size={30} color={THEME_COLORS.danger} />
            </View>
            <StatusPill label="Cuenta pausada" variant="garnet" className="mb-2.5" />
            <Text className="text-platinum font-display text-xl text-center">
              Cuenta Pausada por Deuda
            </Text>
            <Text className="text-ash font-montserrat text-xs text-center mt-1.5 leading-5">
              Acumulaste comisiones por viajes cobrados en efectivo que superaron el límite
              permitido. Regularizá tu saldo para volver a conectarte y recibir viajes.
            </Text>
          </View>

          {/* Breakdown de deuda vs límite */}
          <MineralSurface tone="surface" accent="rhodium" className="rounded-2xl p-4 mb-4">
            <View className="flex-row items-center justify-between py-1">
              <Text className="text-ash font-montserrat text-xs">Monto adeudado</Text>
              <Text
                className="text-danger font-display text-lg"
                style={{ fontVariant: ['tabular-nums'] }}
              >
                {formatArs(debtAmount)}
              </Text>
            </View>

            <MetallicDivider tone="mineral" className="my-2.5" />

            <View className="flex-row items-center justify-between py-1">
              <Text className="text-ash font-montserrat text-xs">Límite configurado</Text>
              <Text
                className="text-platinum font-montserrat-semibold text-sm"
                style={{ fontVariant: ['tabular-nums'] }}
              >
                {debtLimit > 0 ? formatArs(debtLimit) : '—'}
              </Text>
            </View>
          </MineralSurface>

          {/* Estado en tiempo real del pago / verificación / error */}
          {feedbackMessage ? (
            <View
              className={`rounded-2xl p-3.5 mb-4 border ${
                isVerifying || uiStatus === 'creating'
                  ? 'bg-warning-surface border-gold/40'
                  : isPending
                    ? 'bg-warning-surface border-warning/40'
                    : isErrorLike
                      ? 'bg-danger-surface border-danger/40'
                      : 'bg-success-surface border-success/40'
              }`}
            >
              <View className="flex-row items-center">
                {isBusy ? (
                  <ActivityIndicator
                    size="small"
                    color={THEME_COLORS.gold}
                    style={{ marginRight: 10 }}
                  />
                ) : (
                  <Ionicons
                    name={
                      isPending
                        ? 'time-outline'
                        : isErrorLike
                          ? 'alert-circle-outline'
                          : 'checkmark-circle-outline'
                    }
                    size={18}
                    color={
                      isPending
                        ? THEME_COLORS.warning
                        : isErrorLike
                          ? THEME_COLORS.danger
                          : THEME_COLORS.success
                    }
                    style={{ marginRight: 8 }}
                  />
                )}
                <Text className="text-platinum font-montserrat-medium text-xs flex-1 leading-4">
                  {feedbackMessage}
                </Text>
              </View>

              {(isPending || uiStatus === 'error') && (
                <TouchableOpacity
                  activeOpacity={0.75}
                  onPress={() => {
                    void verifyCurrentPayment();
                  }}
                  accessibilityRole="button"
                  accessibilityLabel="Verificar acreditación ahora"
                  className="self-start mt-2.5 px-3.5 py-1.5 rounded-full bg-field border border-gold/40"
                >
                  <Text className="text-gold font-montserrat-semibold text-xs">
                    Verificar ahora
                  </Text>
                </TouchableOpacity>
              )}
            </View>
          ) : null}

          {/* Acciones */}
          <View className="gap-3">
            <Button
              label={
                uiStatus === 'creating'
                  ? 'Abriendo Mercado Pago...'
                  : uiStatus === 'verifying'
                    ? 'Verificando acreditación...'
                    : isErrorLike
                      ? 'Reintentar con Mercado Pago'
                      : 'Regularizar Deuda con Mercado Pago'
              }
              variant="primary"
              isLoading={isBusy}
              disabled={isBusy || debtAmount <= 0}
              accessibilityLabel="Regularizar Deuda con Mercado Pago"
              onPress={() => {
                void startDebtPayment();
              }}
            />

            <TouchableOpacity
              activeOpacity={0.75}
              disabled={isBusy}
              onPress={handleClose}
              accessibilityRole="button"
              accessibilityLabel="Cerrar aviso de cuenta pausada por deuda"
              className={`w-full min-h-[48px] rounded-full bg-field border border-charcoal items-center justify-center ${
                isBusy ? 'opacity-50' : 'opacity-100'
              }`}
            >
              <Text className="text-platinum font-montserrat-semibold text-sm">
                Entendido, cerrar
              </Text>
            </TouchableOpacity>
          </View>
        </MineralSurface>
      </View>
    </Modal>
  );
};
