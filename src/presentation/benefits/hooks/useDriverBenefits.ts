import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  getDriverCatalogPromotions,
  getMyVoucherById,
  getMyVouchers,
  getPromotionEligibility,
  issueBenefitVoucher,
} from '@/core/benefits/actions/benefits.actions';
import type { ListMyVouchersParams } from '@/core/benefits/interface/benefits.interface';

export const driverBenefitsQueryKeys = {
  all: ['driver', 'benefits'] as const,
  catalog: (category?: string) => ['driver', 'benefits', 'catalog', category ?? 'ALL'] as const,
  eligibility: (promotionId: string) =>
    ['driver', 'benefits', 'eligibility', promotionId] as const,
  myVouchers: (params?: ListMyVouchersParams) =>
    ['driver', 'benefits', 'my-vouchers', params?.status ?? 'ALL', params?.promotionId ?? 'ALL'] as const,
  voucherDetail: (voucherId: string) => ['driver', 'benefits', 'voucher', voucherId] as const,
};

export const useDriverBenefitsCatalog = (category?: string) => {
  return useQuery({
    queryKey: driverBenefitsQueryKeys.catalog(category),
    queryFn: () => getDriverCatalogPromotions({ category }),
    staleTime: 60_000,
  });
};

export const usePromotionEligibility = (promotionId: string | null) => {
  return useQuery({
    queryKey: driverBenefitsQueryKeys.eligibility(promotionId ?? 'none'),
    queryFn: () => getPromotionEligibility(promotionId as string),
    enabled: Boolean(promotionId),
    staleTime: 15_000,
  });
};

export const useMyVouchers = (params?: ListMyVouchersParams, enabled: boolean = true) => {
  return useQuery({
    queryKey: driverBenefitsQueryKeys.myVouchers(params),
    queryFn: () => getMyVouchers(params),
    enabled,
    staleTime: 15_000,
  });
};

export const useVoucherStatus = (
  voucherId: string | null,
  options: { enabled: boolean; pollIntervalMs?: number | false }
) => {
  return useQuery({
    queryKey: driverBenefitsQueryKeys.voucherDetail(voucherId ?? 'none'),
    queryFn: () => getMyVoucherById(voucherId as string),
    enabled: options.enabled && Boolean(voucherId),
    refetchInterval: options.pollIntervalMs ?? false,
    staleTime: 0,
  });
};

export const useIssueBenefitVoucher = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (promotionId: string) => issueBenefitVoucher(promotionId),
    onSuccess: (_data, promotionId) => {
      void queryClient.invalidateQueries({
        queryKey: driverBenefitsQueryKeys.eligibility(promotionId),
      });
      void queryClient.invalidateQueries({
        queryKey: driverBenefitsQueryKeys.all,
      });
    },
  });
};
