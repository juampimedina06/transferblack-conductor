import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type {
  CatalogPromotionItem,
  IssuedVoucherData,
  UserVoucherItem,
  VoucherStatus,
} from '@/core/benefits/interface/benefits.interface';

export interface StoredIssuedVoucher {
  userId: string;
  voucher: IssuedVoucherData;
  promotion: CatalogPromotionItem;
}

interface UpdateVoucherStatusParams {
  voucherId?: string;
  promotionId?: string;
  status: VoucherStatus;
  redeemedAt?: string | null;
  cancelledAt?: string | null;
}

interface IssuedVouchersState {
  vouchersByPromotionId: Record<string, StoredIssuedVoucher>;
  saveIssuedVoucher: (
    userId: string,
    voucher: IssuedVoucherData,
    promotion: CatalogPromotionItem
  ) => void;
  getActiveVoucherForPromotion: (
    userId: string | null | undefined,
    promotionId: string
  ) => StoredIssuedVoucher | null;
  markVoucherStatus: (params: UpdateVoucherStatusParams) => void;
  syncVouchersFromServer: (userId: string, serverVouchers: UserVoucherItem[]) => void;
  removeVoucher: (promotionId: string) => void;
  clearIssuedVouchers: () => void;
}

const isVoucherStillActive = (voucher: IssuedVoucherData): boolean => {
  if (voucher.status !== 'ISSUED') return false;
  const expiresMs = new Date(voucher.expiresAt).getTime();
  if (Number.isNaN(expiresMs)) return true;
  return expiresMs > Date.now();
};

export const useIssuedVouchersStore = create<IssuedVouchersState>()(
  persist(
    (set, get) => ({
      vouchersByPromotionId: {},

      saveIssuedVoucher: (userId, voucher, promotion) => {
        set((state) => ({
          vouchersByPromotionId: {
            ...state.vouchersByPromotionId,
            [promotion.id]: {
              userId,
              voucher,
              promotion,
            },
          },
        }));
      },

      getActiveVoucherForPromotion: (userId, promotionId) => {
        if (!userId) return null;
        const entry = get().vouchersByPromotionId[promotionId];
        if (!entry || entry.userId !== userId) return null;
        if (!isVoucherStillActive(entry.voucher)) return null;
        return entry;
      },

      markVoucherStatus: ({ voucherId, promotionId, status, redeemedAt, cancelledAt }) => {
        set((state) => {
          let changed = false;
          const next: Record<string, StoredIssuedVoucher> = { ...state.vouchersByPromotionId };

          for (const [key, entry] of Object.entries(state.vouchersByPromotionId)) {
            const matchesVoucher = Boolean(voucherId && entry.voucher.id === voucherId);
            const matchesPromotion = Boolean(
              !voucherId && promotionId && entry.voucher.promotionId === promotionId
            );

            if (!matchesVoucher && !matchesPromotion) continue;

            const nextRedeemedAt =
              redeemedAt !== undefined ? redeemedAt : (entry.voucher.redeemedAt ?? null);
            const nextCancelledAt =
              cancelledAt !== undefined ? cancelledAt : (entry.voucher.cancelledAt ?? null);

            if (
              entry.voucher.status === status &&
              (entry.voucher.redeemedAt ?? null) === nextRedeemedAt &&
              (entry.voucher.cancelledAt ?? null) === nextCancelledAt
            ) {
              continue;
            }

            changed = true;
            next[key] = {
              ...entry,
              voucher: {
                ...entry.voucher,
                status,
                redeemedAt: nextRedeemedAt,
                cancelledAt: nextCancelledAt,
              },
            };
          }

          return changed ? { vouchersByPromotionId: next } : state;
        });
      },

      syncVouchersFromServer: (userId, serverVouchers) => {
        if (!userId || serverVouchers.length === 0) return;

        const byVoucherId = new Map<string, UserVoucherItem>();
        for (const item of serverVouchers) {
          byVoucherId.set(item.id, item);
        }

        set((state) => {
          let changed = false;
          const next: Record<string, StoredIssuedVoucher> = { ...state.vouchersByPromotionId };

          for (const [key, entry] of Object.entries(state.vouchersByPromotionId)) {
            if (entry.userId !== userId) continue;
            const serverMatch = byVoucherId.get(entry.voucher.id);
            if (!serverMatch) continue;

            if (
              entry.voucher.status === serverMatch.status &&
              entry.voucher.expiresAt === serverMatch.expiresAt &&
              (entry.voucher.redeemedAt ?? null) === serverMatch.redeemedAt &&
              (entry.voucher.cancelledAt ?? null) === serverMatch.cancelledAt
            ) {
              continue;
            }

            changed = true;
            next[key] = {
              ...entry,
              voucher: {
                ...entry.voucher,
                status: serverMatch.status,
                expiresAt: serverMatch.expiresAt,
                redeemedAt: serverMatch.redeemedAt,
                cancelledAt: serverMatch.cancelledAt,
              },
            };
          }

          return changed ? { vouchersByPromotionId: next } : state;
        });
      },

      removeVoucher: (promotionId) => {
        set((state) => {
          const next = { ...state.vouchersByPromotionId };
          delete next[promotionId];
          return { vouchersByPromotionId: next };
        });
      },

      clearIssuedVouchers: () => {
        set({ vouchersByPromotionId: {} });
      },
    }),
    {
      name: 'driver-issued-vouchers-storage',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({
        vouchersByPromotionId: state.vouchersByPromotionId,
      }),
    }
  )
);
