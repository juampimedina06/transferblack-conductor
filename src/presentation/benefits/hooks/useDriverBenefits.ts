import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  getDriverCatalogPromotions,
  getPromotionEligibility,
  issueBenefitVoucher,
} from '@/core/benefits/actions/benefits.actions';

export const driverBenefitsQueryKeys = {
  all: ['driver', 'benefits'] as const,
  catalog: (category?: string) => ['driver', 'benefits', 'catalog', category ?? 'ALL'] as const,
  eligibility: (promotionId: string) =>
    ['driver', 'benefits', 'eligibility', promotionId] as const,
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
