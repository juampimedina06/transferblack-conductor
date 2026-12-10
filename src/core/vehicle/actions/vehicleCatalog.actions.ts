import { transferApi } from '@/core/api/transferApi';
import {
  DEFAULT_VEHICLE_CATALOG_MODELS,
  VEHICLE_COLOR_OPTIONS,
} from '../data/vehicleCatalog';
import type {
  VehicleCatalogModel,
  VehicleCatalogResponse,
  VehicleColorOption,
} from '../interface/vehicleCatalog.interface';

export interface ResolvedVehicleCatalog {
  cdnBaseUrl: string | null;
  models: VehicleCatalogModel[];
  colors: VehicleColorOption[];
  source: 'remote' | 'fallback';
}

/**
 * Obtiene el catálogo dinámico de modelos/colores desde `GET /vehicles/catalog`.
 * Si el endpoint aún no está disponible o falla la red, devuelve el catálogo curado local
 * para no bloquear el registro de conductores.
 */
export const getVehicleCatalog = async (): Promise<ResolvedVehicleCatalog> => {
  try {
    const response = await transferApi.get<VehicleCatalogResponse>('/vehicles/catalog', {
      timeout: 6000,
    });
    const remoteModels = response.data?.data?.models;
    const remoteColors = response.data?.data?.colors;
    const cdnBaseUrl = response.data?.data?.cdnBaseUrl ?? null;

    if (Array.isArray(remoteModels) && remoteModels.length > 0) {
      return {
        cdnBaseUrl,
        models: remoteModels,
        colors:
          Array.isArray(remoteColors) && remoteColors.length > 0
            ? remoteColors
            : VEHICLE_COLOR_OPTIONS,
        source: 'remote',
      };
    }
  } catch {
    // Graceful fallback al catálogo curado hasta que el backend exponga GET /vehicles/catalog
  }

  return {
    cdnBaseUrl: null,
    models: DEFAULT_VEHICLE_CATALOG_MODELS,
    colors: VEHICLE_COLOR_OPTIONS,
    source: 'fallback',
  };
};
