import { create } from 'zustand';
import { queryClient } from '../../providers/QueryProvider';
import {
  getPayoutMethod,
  getPayoutsHistory,
  getWalletSummary,
  getWalletTransactions,
  requestPayout,
  savePayoutMethod,
} from '../../../core/wallet/actions/wallet.actions';
import type {
  DriverDebtBlockedSocketPayload,
  DriverDebtUnblockedSocketPayload,
  DriverPayoutMethod,
  DriverWalletSummary,
  Pagination,
  PayoutRequestItem,
  PayoutType,
  SavePayoutMethodPayload,
  WalletTransactionItemDto,
} from '../../../core/wallet/interface/wallet.interface';

interface WalletState {
  summary: DriverWalletSummary | null;
  transactions: WalletTransactionItemDto[];
  payoutMethod: DriverPayoutMethod | null;
  payoutsHistory: PayoutRequestItem[];
  payoutsPagination: Pagination | null;

  isLoading: boolean;
  isLoadingTransactions: boolean;
  isLoadingPayoutMethod: boolean;
  isLoadingPayouts: boolean;
  isSubmittingPayout: boolean;
  isSavingPayoutMethod: boolean;

  error: string | null;
  transactionsError: string | null;
  payoutMethodError: string | null;
  payoutsError: string | null;

  isDebtBlockModalVisible: boolean;
  debtBlockReason: string | null;

  fetchSummary: () => Promise<DriverWalletSummary | null>;
  fetchTransactions: () => Promise<void>;
  fetchPayoutMethod: () => Promise<DriverPayoutMethod | null>;
  savePayoutMethod: (payload: SavePayoutMethodPayload) => Promise<DriverPayoutMethod>;
  fetchPayoutsHistory: (page?: number, limit?: number) => Promise<void>;
  submitPayout: (
    amount: number | string,
    type?: PayoutType,
    idempotencyKey?: string
  ) => Promise<PayoutRequestItem>;
  openDebtBlockModal: (reason?: string | null) => void;
  closeDebtBlockModal: () => void;
  applyDebtBlockedEvent: (
    payload: Partial<DriverDebtBlockedSocketPayload>,
    options?: { openModal?: boolean }
  ) => void;
  applyDebtUnblockedEvent: (payload?: Partial<DriverDebtUnblockedSocketPayload>) => void;
  clearWallet: () => void;
}

export const useWalletStore = create<WalletState>((set, get) => ({
  summary: null,
  transactions: [],
  payoutMethod: null,
  payoutsHistory: [],
  payoutsPagination: null,

  isLoading: false,
  isLoadingTransactions: false,
  isLoadingPayoutMethod: false,
  isLoadingPayouts: false,
  isSubmittingPayout: false,
  isSavingPayoutMethod: false,

  error: null,
  transactionsError: null,
  payoutMethodError: null,
  payoutsError: null,

  isDebtBlockModalVisible: false,
  debtBlockReason: null,

  fetchSummary: async () => {
    set({ isLoading: true, error: null });
    try {
      const summary = await getWalletSummary();
      set((state) => ({
        summary,
        isLoading: false,
        isDebtBlockModalVisible: summary.is_debt_blocked ? state.isDebtBlockModalVisible : false,
        debtBlockReason: summary.is_debt_blocked ? state.debtBlockReason : null,
      }));
      void queryClient.invalidateQueries({ queryKey: ['driver', 'dashboard-stats'] });
      return summary;
    } catch (error) {
      set({
        error: error instanceof Error ? error.message : 'Error al obtener datos de la billetera',
        isLoading: false,
      });
      return null;
    }
  },

  fetchTransactions: async () => {
    set({ isLoadingTransactions: true, transactionsError: null });
    try {
      const data = await getWalletTransactions(1, 20);
      set({ transactions: data.transactions, isLoadingTransactions: false });
    } catch (error) {
      set({
        transactionsError:
          error instanceof Error ? error.message : 'Error al consultar los movimientos de la billetera',
        isLoadingTransactions: false,
      });
    }
  },

  fetchPayoutMethod: async () => {
    set({ isLoadingPayoutMethod: true, payoutMethodError: null });
    try {
      const payoutMethod = await getPayoutMethod();
      set({ payoutMethod, isLoadingPayoutMethod: false });
      return payoutMethod;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Error al obtener el medio de cobro';
      set({ payoutMethodError: errorMessage, isLoadingPayoutMethod: false });
      return null;
    }
  },

  savePayoutMethod: async (payload: SavePayoutMethodPayload) => {
    set({ isSavingPayoutMethod: true, payoutMethodError: null });
    try {
      const payoutMethod = await savePayoutMethod(payload);
      set({ payoutMethod, isSavingPayoutMethod: false });
      return payoutMethod;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Error al guardar el medio de cobro';
      set({ payoutMethodError: errorMessage, isSavingPayoutMethod: false });
      throw error;
    }
  },

  fetchPayoutsHistory: async (page = 1, limit = 20) => {
    set({ isLoadingPayouts: true, payoutsError: null });
    try {
      const data = await getPayoutsHistory(page, limit);
      set((state) => {
        if (page === 1) {
          return {
            payoutsHistory: data.payouts,
            payoutsPagination: data.pagination,
            isLoadingPayouts: false,
          };
        }
        const existingIds = new Set(state.payoutsHistory.map((item) => item.id));
        const uniqueNew = data.payouts.filter((item) => !existingIds.has(item.id));
        return {
          payoutsHistory: [...state.payoutsHistory, ...uniqueNew],
          payoutsPagination: data.pagination,
          isLoadingPayouts: false,
        };
      });
    } catch (error) {
      set({
        payoutsError: error instanceof Error ? error.message : 'Error al consultar el historial de retiros',
        isLoadingPayouts: false,
      });
    }
  },

  submitPayout: async (
    amount: number | string,
    type: PayoutType = 'immediate',
    idempotencyKey?: string
  ) => {
    if (get().isSubmittingPayout) {
      return Promise.reject(new Error('Ya hay una solicitud de retiro en curso.'));
    }
    set({ isSubmittingPayout: true, error: null });
    try {
      const payoutItem = await requestPayout(amount, type, idempotencyKey);

      // Refresh wallet summary, transactions and history in parallel
      const [summaryRes, txData, payoutsData] = await Promise.allSettled([
        getWalletSummary(),
        getWalletTransactions(1, 20),
        getPayoutsHistory(1, 20),
      ]);

      set((state) => ({
        summary: summaryRes.status === 'fulfilled' ? summaryRes.value : state.summary,
        transactions: txData.status === 'fulfilled' ? txData.value.transactions : state.transactions,
        payoutsHistory: payoutsData.status === 'fulfilled' ? payoutsData.value.payouts : state.payoutsHistory,
        payoutsPagination: payoutsData.status === 'fulfilled' ? payoutsData.value.pagination : state.payoutsPagination,
        isSubmittingPayout: false,
      }));

      return payoutItem;
    } catch (error) {
      set({
        isSubmittingPayout: false,
        error: error instanceof Error ? error.message : 'Error al solicitar el retiro',
      });
      throw error;
    }
  },

  openDebtBlockModal: (reason?: string | null) => {
    set((state) => ({
      isDebtBlockModalVisible: true,
      debtBlockReason: reason !== undefined ? reason : state.debtBlockReason,
    }));
  },

  closeDebtBlockModal: () => {
    set({ isDebtBlockModalVisible: false });
  },

  applyDebtBlockedEvent: (
    payload: Partial<DriverDebtBlockedSocketPayload>,
    options?: { openModal?: boolean }
  ) => {
    set((state) => {
      const nextSummary = state.summary
        ? {
            ...state.summary,
            is_debt_blocked: true,
            can_accept_trips: false,
            ...(payload.debtAmount !== undefined ? { debt_amount: payload.debtAmount } : {}),
            ...(payload.debtLimit !== undefined ? { debt_limit: payload.debtLimit } : {}),
            ...(payload.blockedAt !== undefined ? { debt_blocked_at: payload.blockedAt } : {}),
          }
        : state.summary;

      return {
        summary: nextSummary,
        debtBlockReason: payload.reason ?? state.debtBlockReason,
        isDebtBlockModalVisible:
          options?.openModal !== undefined ? options.openModal : state.isDebtBlockModalVisible,
      };
    });
  },

  applyDebtUnblockedEvent: (payload?: Partial<DriverDebtUnblockedSocketPayload>) => {
    set((state) => {
      const nextSummary = state.summary
        ? {
            ...state.summary,
            is_debt_blocked: false,
            debt_blocked_at: null,
            can_accept_trips: true,
            is_cash_restricted: false,
            ...(payload?.newDebt !== undefined ? { debt_amount: payload.newDebt } : {}),
          }
        : state.summary;

      return {
        summary: nextSummary,
        isDebtBlockModalVisible: false,
        debtBlockReason: null,
      };
    });
  },

  clearWallet: () => {
    set({
      summary: null,
      transactions: [],
      payoutMethod: null,
      payoutsHistory: [],
      payoutsPagination: null,
      error: null,
      transactionsError: null,
      payoutMethodError: null,
      payoutsError: null,
      isLoading: false,
      isLoadingTransactions: false,
      isLoadingPayoutMethod: false,
      isLoadingPayouts: false,
      isSubmittingPayout: false,
      isSavingPayoutMethod: false,
      isDebtBlockModalVisible: false,
      debtBlockReason: null,
    });
  },
}));
