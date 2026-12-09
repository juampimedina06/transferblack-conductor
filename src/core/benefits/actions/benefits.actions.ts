import { isAxiosError } from 'axios';
import { transferApi } from '../../api/transferApi';
import type {
  CatalogPromotionItem,
  CatalogPromotionsResponse,
  IssuedVoucherData,
  ListMyVouchersParams,
  PromotionEligibilityData,
  UserVoucherItem,
} from '../interface/benefits.interface';

export interface ListDriverBenefitsParams {
  category?: string;
  page?: number;
  limit?: number;
}

const extractApiErrorMessage = (error: unknown, fallback: string): string => {
  if (isAxiosError(error)) {
    const data = error.response?.data as
      | { error?: { message?: string; code?: string }; message?: string }
      | undefined;
    const msg = data?.error?.message || data?.message;
    if (typeof msg === 'string' && msg.trim().length > 0) {
      return msg.trim();
    }
    if (!error.response) {
      return 'Sin conexión con el servidor. Verificá tu internet e intentá nuevamente.';
    }
  }
  return error instanceof Error && error.message ? error.message : fallback;
};

/**
 * Obtiene las promociones vigentes del catálogo filtradas para conductores (`DRIVER` o `BOTH`).
 */
export const getDriverCatalogPromotions = async (
  params: ListDriverBenefitsParams = {}
): Promise<CatalogPromotionItem[]> => {
  try {
    const queryParams: Record<string, string | number> = {
      page: params.page ?? 1,
      limit: params.limit ?? 50,
    };

    if (params.category && params.category !== 'ALL') {
      queryParams.category = params.category;
    }

    const response = await transferApi.get<CatalogPromotionsResponse>('/catalog/promotions', {
      params: queryParams,
    });

    const rawItems = Array.isArray(response.data?.data) ? response.data.data : [];

    // Guard defensivo: en app conductor solo se muestran beneficios para chofer o ambos
    return rawItems.filter(
      (item) => item.targetAudience === 'DRIVER' || item.targetAudience === 'BOTH'
    );
  } catch (error) {
    throw new Error(
      extractApiErrorMessage(error, 'No se pudo cargar el catálogo de beneficios.')
    );
  }
};

/**
 * Consulta si el conductor autenticado cumple las reglas de elegibilidad para una promoción.
 */
export const getPromotionEligibility = async (
  promotionId: string
): Promise<PromotionEligibilityData> => {
  try {
    const response = await transferApi.get<{ data: PromotionEligibilityData }>(
      `/promotions/${promotionId}/eligibility`
    );
    return response.data.data;
  } catch (error) {
    throw new Error(
      extractApiErrorMessage(error, 'No se pudo verificar si cumplís las condiciones del beneficio.')
    );
  }
};

/**
 * Emite un cupón de un solo uso con código alfanumérico y token QR firmado.
 */
export const issueBenefitVoucher = async (promotionId: string): Promise<IssuedVoucherData> => {
  try {
    const response = await transferApi.post<{ data: IssuedVoucherData }>('/vouchers/issue', {
      promotionId,
    });
    return response.data.data;
  } catch (error) {
    throw new Error(
      extractApiErrorMessage(error, 'No se pudo emitir el cupón. Intentá nuevamente.')
    );
  }
};

/**
 * Lista los vouchers del conductor autenticado en el tenant activo con su estado efectivo.
 */
export const getMyVouchers = async (
  params: ListMyVouchersParams = {}
): Promise<UserVoucherItem[]> => {
  try {
    const queryParams: Record<string, string> = {};
    if (params.status) {
      queryParams.status = params.status;
    }
    if (params.promotionId) {
      queryParams.promotionId = params.promotionId;
    }

    const response = await transferApi.get<{ data: UserVoucherItem[] }>('/vouchers/me', {
      params: queryParams,
    });

    return Array.isArray(response.data?.data) ? response.data.data : [];
  } catch (error) {
    throw new Error(
      extractApiErrorMessage(error, 'No se pudieron obtener tus cupones emitidos.')
    );
  }
};

/**
 * Consulta el estado actualizado de un voucher puntual perteneciente al conductor autenticado.
 */
export const getMyVoucherById = async (voucherId: string): Promise<UserVoucherItem> => {
  try {
    const response = await transferApi.get<{ data: UserVoucherItem }>(`/vouchers/${voucherId}`);
    return response.data.data;
  } catch (error) {
    throw new Error(
      extractApiErrorMessage(error, 'No se pudo consultar el estado del cupón.')
    );
  }
};
