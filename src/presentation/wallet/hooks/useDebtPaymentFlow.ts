import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import * as Crypto from 'expo-crypto';
import * as Haptics from 'expo-haptics';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';

import { socket } from '../../../core/socket/socket';
import { authStorage } from '../../auth/store/authStorage';
import {
  createDebtPaymentCheckout,
  getDebtPaymentStatus,
} from '../../../core/wallet/actions/wallet.actions';
import type {
  DriverDebtPaymentStatus,
  DriverDebtUnblockedSocketPayload,
} from '../../../core/wallet/interface/wallet.interface';
import {
  getDriverDebtAmount,
  isDriverDebtBlocked,
  parseMercadoPagoReturnStatus,
} from '../../../core/wallet/utils/wallet.utils';
import {
  hideProgressToast,
  showBannerNotification,
  showProgressToast,
} from '../../notifications/store/useBannerNotificationStore';
import { useWalletStore } from '../store/useWalletStore';

export type DebtPaymentUiStatus =
  | 'idle'
  | 'creating'
  | 'verifying'
  | 'approved'
  | 'pending'
  | 'rejected'
  | 'cancelled'
  | 'expired'
  | 'error';

export interface DebtPaymentFlowState {
  uiStatus: DebtPaymentUiStatus;
  feedbackMessage: string | null;
  activeDebtPaymentId: string | null;
  isBusy: boolean;
  startDebtPayment: () => Promise<void>;
  verifyCurrentPayment: () => Promise<void>;
  resetFeedback: () => void;
}

const POLL_INTERVAL_MS = 2500;
const MAX_POLL_ATTEMPTS = 12;

export function useDebtPaymentFlow(options?: {
  onApproved?: () => void;
}): DebtPaymentFlowState {
  const [uiStatus, setUiStatus] = useState<DebtPaymentUiStatus>('idle');
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);
  const [activeDebtPaymentId, setActiveDebtPaymentId] = useState<string | null>(null);

  const inFlightRef = useRef(false);
  const isMountedRef = useRef(true);
  const pollTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const activePaymentIdRef = useRef<string | null>(null);
  const onApprovedRef = useRef(options?.onApproved);

  useEffect(() => {
    onApprovedRef.current = options?.onApproved;
  }, [options?.onApproved]);

  const stopPolling = useCallback((): void => {
    if (pollTimerRef.current) {
      clearTimeout(pollTimerRef.current);
      pollTimerRef.current = null;
    }
    hideProgressToast();
  }, []);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      stopPolling();
    };
  }, [stopPolling]);

  const handlePaymentApproved = useCallback(
    async (optionsOverride?: { silentBanner?: boolean }): Promise<void> => {
      stopPolling();
      activePaymentIdRef.current = null;
      inFlightRef.current = false;

      const store = useWalletStore.getState();
      store.applyDebtUnblockedEvent();
      await Promise.allSettled([store.fetchSummary(), store.fetchTransactions()]);

      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);

      if (!optionsOverride?.silentBanner) {
        showBannerNotification({
          type: 'payment',
          title: 'Pago acreditado',
          message: 'Tu saldo fue regularizado y ya podés conectarte para recibir viajes.',
          durationMs: 5500,
        });
      }

      if (isMountedRef.current) {
        setActiveDebtPaymentId(null);
        setUiStatus('approved');
        setFeedbackMessage(
          'Pago acreditado. Tu cuenta ya está habilitada para volver a recibir viajes.'
        );
      }

      onApprovedRef.current?.();
    },
    [stopPolling]
  );

  // Escucha en tiempo real del webhook vía Socket.IO mientras se verifica la acreditación
  useEffect(() => {
    const handleUnblocked = (payload: DriverDebtUnblockedSocketPayload) => {
      const currentPaymentId = activePaymentIdRef.current;
      if (!currentPaymentId && uiStatus !== 'verifying' && uiStatus !== 'pending') {
        return;
      }
      if (
        currentPaymentId &&
        payload?.debtPaymentId &&
        payload.debtPaymentId !== currentPaymentId
      ) {
        return;
      }
      void handlePaymentApproved({ silentBanner: true });
    };

    const handleWalletUpdated = (payload: { debtPaymentId?: string }) => {
      const currentPaymentId = activePaymentIdRef.current;
      if (!currentPaymentId) return;
      if (payload?.debtPaymentId && payload.debtPaymentId !== currentPaymentId) return;
      void handlePaymentApproved();
    };

    socket.on('driver:debt-unblocked', handleUnblocked);
    socket.on('wallet:updated', handleWalletUpdated);

    const appStateSub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active' && activePaymentIdRef.current && !inFlightRef.current) {
        const pendingId = activePaymentIdRef.current;
        void (async () => {
          try {
            const [paymentRes, walletSummary] = await Promise.all([
              getDebtPaymentStatus(pendingId),
              useWalletStore.getState().fetchSummary(),
            ]);
            const walletCleared =
              walletSummary !== null &&
              !isDriverDebtBlocked(walletSummary) &&
              getDriverDebtAmount(walletSummary) <= 0;
            if (paymentRes.status === 'approved' || walletCleared) {
              await handlePaymentApproved();
            }
          } catch {
            // Ignorar error transitorio al volver a foco
          }
        })();
      }
    });

    return () => {
      socket.off('driver:debt-unblocked', handleUnblocked);
      socket.off('wallet:updated', handleWalletUpdated);
      appStateSub.remove();
    };
  }, [handlePaymentApproved, uiStatus]);

  const pollPaymentStatus = useCallback(
    async (
      debtPaymentId: string,
      maxAttempts: number,
      fallbackStatusOnPending: 'pending' | 'cancelled' = 'pending'
    ): Promise<void> => {
      stopPolling();
      activePaymentIdRef.current = debtPaymentId;

      if (isMountedRef.current) {
        setActiveDebtPaymentId(debtPaymentId);
        setUiStatus('verifying');
        setFeedbackMessage('Verificando acreditación del pago...');
      }

      showProgressToast({
        label: 'Verificando acreditación...',
        progress: 0.25,
      });

      const checkOnce = async (attempt: number): Promise<void> => {
        if (!isMountedRef.current || activePaymentIdRef.current !== debtPaymentId) {
          return;
        }

        showProgressToast({
          label: 'Verificando acreditación...',
          progress: Math.min(0.92, attempt / Math.max(1, maxAttempts)),
        });

        try {
          const [paymentRes, walletSummary] = await Promise.all([
            getDebtPaymentStatus(debtPaymentId),
            useWalletStore.getState().fetchSummary(),
          ]);

          if (!isMountedRef.current || activePaymentIdRef.current !== debtPaymentId) {
            return;
          }

          const status: DriverDebtPaymentStatus = paymentRes.status;
          const walletDebtCleared =
            walletSummary !== null &&
            !isDriverDebtBlocked(walletSummary) &&
            getDriverDebtAmount(walletSummary) <= 0;

          if (status === 'approved' || walletDebtCleared) {
            await handlePaymentApproved();
            return;
          }

          if (status === 'rejected') {
            stopPolling();
            inFlightRef.current = false;
            const msg =
              'El pago fue rechazado por Mercado Pago. Probá con otro medio de pago o reintentá.';
            showBannerNotification({
              type: 'error',
              title: 'Pago rechazado',
              message: msg,
              durationMs: 5000,
            });
            setUiStatus('rejected');
            setFeedbackMessage(msg);
            return;
          }

          if (status === 'cancelled') {
            stopPolling();
            inFlightRef.current = false;
            const msg =
              'El pago fue cancelado antes de completarse. Podés reintentar cuando quieras.';
            showBannerNotification({
              type: 'warning',
              title: 'Pago cancelado',
              message: msg,
              durationMs: 4500,
            });
            setUiStatus('cancelled');
            setFeedbackMessage(msg);
            return;
          }

          if (status === 'expired') {
            stopPolling();
            inFlightRef.current = false;
            const msg = 'El link de pago venció. Tocá "Regularizar Deuda" para generar uno nuevo.';
            showBannerNotification({
              type: 'warning',
              title: 'Link de pago vencido',
              message: msg,
              durationMs: 4800,
            });
            setUiStatus('expired');
            setFeedbackMessage(msg);
            return;
          }

          if (attempt < maxAttempts) {
            pollTimerRef.current = setTimeout(() => {
              void checkOnce(attempt + 1);
            }, POLL_INTERVAL_MS);
            return;
          }

          hideProgressToast();
          inFlightRef.current = false;
          if (fallbackStatusOnPending === 'cancelled') {
            const msg =
              'No se completó el pago en Mercado Pago. Podés reintentar cuando quieras.';
            showBannerNotification({
              type: 'warning',
              title: 'Pago no completado',
              message: msg,
              durationMs: 4500,
            });
            setUiStatus('cancelled');
            setFeedbackMessage(msg);
          } else {
            const msg =
              'Tu pago está pendiente de acreditación. Apenas se confirme, tu cuenta se habilitará automáticamente.';
            showBannerNotification({
              type: 'info',
              title: 'Pago en proceso',
              message: msg,
              actionLabel: 'Verificar',
              durationMs: 6000,
              onPress: () => {
                void checkOnce(1);
              },
            });
            setUiStatus('pending');
            setFeedbackMessage(msg);
          }
        } catch (err) {
          if (!isMountedRef.current) return;
          if (attempt < maxAttempts) {
            pollTimerRef.current = setTimeout(() => {
              void checkOnce(attempt + 1);
            }, POLL_INTERVAL_MS);
            return;
          }
          hideProgressToast();
          inFlightRef.current = false;
          const msg =
            err instanceof Error
              ? err.message
              : 'No pudimos verificar la acreditación. Intentá nuevamente.';
          showBannerNotification({
            type: 'error',
            title: 'No se pudo verificar el pago',
            message: msg,
            actionLabel: 'Verificar',
            durationMs: 5500,
            onPress: () => {
              void checkOnce(1);
            },
          });
          setUiStatus('error');
          setFeedbackMessage(msg);
        }
      };

      await checkOnce(1);
    },
    [handlePaymentApproved, stopPolling]
  );

  const startDebtPayment = useCallback(async (): Promise<void> => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    stopPolling();

    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    if (isMountedRef.current) {
      setUiStatus('creating');
      setFeedbackMessage(null);
    }

    try {
      const idempotencyKey = Crypto.randomUUID();
      const checkout = await createDebtPaymentCheckout(idempotencyKey);

      if (!isMountedRef.current) {
        inFlightRef.current = false;
        return;
      }

      activePaymentIdRef.current = checkout.debt_payment_id;
      setActiveDebtPaymentId(checkout.debt_payment_id);

      // Si el conductor estaba offline o pausado por deuda, reconectamos el socket
      // para recibir `driver:debt-unblocked` / `wallet:updated` en tiempo real.
      if (!socket.connected) {
        const token = await authStorage.getAccessToken();
        if (token) {
          socket.connect();
        }
      }

      const returnUrl = Linking.createURL('wallet');
      const browserResult = await WebBrowser.openAuthSessionAsync(
        checkout.checkout_url,
        returnUrl
      );

      if (!isMountedRef.current) {
        inFlightRef.current = false;
        return;
      }

      if (browserResult.type === 'success' && 'url' in browserResult) {
        const mpStatus = parseMercadoPagoReturnStatus(browserResult.url);

        if (mpStatus === 'rejected') {
          await pollPaymentStatus(checkout.debt_payment_id, 2, 'pending');
          if (isMountedRef.current && activePaymentIdRef.current === checkout.debt_payment_id) {
            inFlightRef.current = false;
            setUiStatus('rejected');
            setFeedbackMessage(
              'El pago fue rechazado por Mercado Pago. Probá con otro medio de pago o reintentá.'
            );
          }
          return;
        }

        if (mpStatus === 'cancelled') {
          await pollPaymentStatus(checkout.debt_payment_id, 2, 'cancelled');
          return;
        }

        await pollPaymentStatus(checkout.debt_payment_id, MAX_POLL_ATTEMPTS, 'pending');
        return;
      }

      // Aunque el usuario haya cerrado el navegador manualmente (o la página puente no redirigió
      // todavía al esquema de esta app), consultamos durante la ventana completa para captar el webhook.
      await pollPaymentStatus(checkout.debt_payment_id, MAX_POLL_ATTEMPTS, 'pending');
    } catch (error) {
      inFlightRef.current = false;
      const msg =
        error instanceof Error
          ? error.message
          : 'No se pudo iniciar el pago con Mercado Pago. Reintentá.';
      showBannerNotification({
        type: 'error',
        title: 'No se pudo iniciar el pago',
        message: msg,
        durationMs: 5000,
      });
      if (isMountedRef.current) {
        setUiStatus('error');
        setFeedbackMessage(msg);
      }
    }
  }, [pollPaymentStatus, stopPolling]);

  const verifyCurrentPayment = useCallback(async (): Promise<void> => {
    const paymentId = activePaymentIdRef.current;
    if (!paymentId || inFlightRef.current) {
      await useWalletStore.getState().fetchSummary();
      return;
    }
    inFlightRef.current = true;
    await pollPaymentStatus(paymentId, 4, 'pending');
  }, [pollPaymentStatus]);

  const resetFeedback = useCallback((): void => {
    stopPolling();
    inFlightRef.current = false;
    setUiStatus('idle');
    setFeedbackMessage(null);
  }, [stopPolling]);

  return {
    uiStatus,
    feedbackMessage,
    activeDebtPaymentId,
    isBusy: uiStatus === 'creating' || uiStatus === 'verifying',
    startDebtPayment,
    verifyCurrentPayment,
    resetFeedback,
  };
}
