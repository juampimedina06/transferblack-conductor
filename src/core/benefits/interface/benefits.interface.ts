export type PromotionTargetAudience = 'PASSENGER' | 'DRIVER' | 'BOTH';

export type PromotionDiscountType = 'PERCENTAGE' | 'FIXED_AMOUNT' | 'FREE_ITEM';

export type BenefitSortOption = 'recent' | 'expiring';

export type VoucherStatus = 'ISSUED' | 'REDEEMED' | 'EXPIRED' | 'CANCELLED';

export interface PromotionCategoriesResponse {
  data: {
    categories: string[];
  };
}

export interface CatalogMerchantSummary {
  id: string;
  name: string;
  slug: string;
  category: string | null;
  logoUrl: string | null;
  address: string | null;
}

export interface PromotionRulesJson {
  minTripsCompleted?: number;
  activityWindowDays?: number;
  minTripsLast15Days?: number;
  minTripsLast30Days?: number;
  minActivitiesInWindow?: {
    count: number;
    windowDays: number;
  };
  activityLabel?: {
    singular: string;
    plural: string;
  };
  minFareAmount?: number;
  daysOfWeek?: number[];
  timeWindow?: {
    start: string;
    end: string;
  };
  serviceTypeCodes?: string[];
  firstTripOnly?: boolean;
  [key: string]: unknown;
}

export interface CatalogPromotionItem {
  id: string;
  tenantId: string;
  merchantId: string;
  title: string;
  description: string | null;
  targetAudience: PromotionTargetAudience;
  discountType: PromotionDiscountType | string;
  discountValue: string;
  maxDiscountAmount: string | null;
  voucherTtlMinutes: number;
  remainingStock: number | null;
  validFrom: string;
  validUntil: string;
  terms: string | null;
  rulesJson: PromotionRulesJson | null;
  merchant: CatalogMerchantSummary;
}

export interface CatalogPagination {
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
}

export interface CatalogPromotionsResponse {
  data: CatalogPromotionItem[];
  pagination: CatalogPagination;
}

export interface EligibilityFailure {
  rule: string;
  code: string;
  reason: string;
}

export interface PromotionEligibilityData {
  promotionId: string;
  tenantId: string;
  eligible: boolean;
  reasons: string[];
  failures: EligibilityFailure[];
  evaluatedAt: string;
  contextSource: string;
}

export interface IssuedVoucherQrPayload {
  voucherId: string;
  code: string;
  tenantId: string;
  merchantId: string;
  promotionId: string;
  expiresAt: string;
}

export interface IssuedVoucherData {
  id: string;
  tenantId: string;
  merchantId: string;
  promotionId: string;
  userId: string | null;
  code: string;
  status: VoucherStatus;
  issuedAt: string;
  expiresAt: string;
  redeemedAt?: string | null;
  cancelledAt?: string | null;
  qrToken: string;
  qrPayload: IssuedVoucherQrPayload;
}

export interface UserVoucherPromotionSummary {
  id: string;
  title: string;
  description: string | null;
  discountType: PromotionDiscountType | string;
  discountValue: string;
  maxDiscountAmount: string | null;
  terms: string | null;
}

export interface UserVoucherItem {
  id: string;
  tenantId: string;
  merchantId: string;
  promotionId: string;
  userId: string | null;
  code: string;
  status: VoucherStatus;
  issuedAt: string;
  expiresAt: string;
  redeemedAt: string | null;
  cancelledAt: string | null;
  promotion?: UserVoucherPromotionSummary | null;
  merchant?: CatalogMerchantSummary | null;
}

export interface ListMyVouchersParams {
  status?: VoucherStatus;
  promotionId?: string;
}

export interface VoucherRedeemedSocketPayload {
  voucherId: string;
  promotionId: string;
  merchantId: string;
  code: string;
  status: 'REDEEMED';
  redeemedAt: string;
}
