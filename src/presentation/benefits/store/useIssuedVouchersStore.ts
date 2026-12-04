import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type {
  CatalogPromotionItem,
  IssuedVoucherData,
} from '@/core/benefits/interface/benefits.interface';

export interface StoredIssuedVoucher {
  userId: string;
  voucher: IssuedVoucherData;
  promotion: CatalogPromotionItem;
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
