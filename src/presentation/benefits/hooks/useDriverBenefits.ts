import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  getDriverCatalogPromotions,
  getDriverPromotionCategories,
  getMyVoucherById,
  getMyVouchers,
  getPromotionEligibility,
  issueBenefitVoucher,
  type ListDriverBenefitsParams,
} from '@/core/benefits/actions/benefits.actions';
import type { ListMyVouchersParams } from '@/core/benefits/interface/benefits.interface';

export const driverBenefitsQueryKeys = {
  all: ['driver', 'benefits'] as const,
  categories: () => ['driver', 'benefits', 'categories'] as const,
  catalog: (params?: ListDriverBenefitsParams) =>
    [
      'driver',
      'benefits',
      'catalog',
      params?.category ?? 'ALL',
      params?.q?.trim() ?? '',
      params?.expiresWithinDays ?? 'ANY',
      params?.sort ?? 'recent',
    ] as const,
  eligibility: (promotionId: string) =>
    ['driver', 'benefits', 'eligibility', promotionId] as const,
  myVouchers: (params?: ListMyVouchersParams) =>
    ['driver', 'benefits', 'my-vouchers', params?.status ?? 'ALL', params?.promotionId ?? 'ALL'] as const,
  voucherDetail: (voucherId: string) => ['driver', 'benefits', 'voucher', voucherId] as const,
};

export const useDriverBenefitsCategories = () => {
  return useQuery({
    queryKey: driverBenefitsQueryKeys.categories(),
    queryFn: () => getDriverPromotionCategories(),
    staleTime: 120_000,
  });
};

export const useDriverBenefitsCatalog = (params?: ListDriverBenefitsParams) => {
  return useQuery({
    queryKey: driverBenefitsQueryKeys.catalog(params),
    queryFn: () => getDriverCatalogPromotions(params),
    placeholderData: keepPreviousData,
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
