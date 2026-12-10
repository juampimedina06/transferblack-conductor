import { transferApi } from '@/core/api/transferApi';
import {
  DEFAULT_VEHICLE_CATALOG_MODELS,
  VEHICLE_COLOR_OPTIONS,
  findVehicleColorOption,
} from '../data/vehicleCatalog';
import type {
  RemoteVehicleCatalogColor,
  VehicleCatalogModel,
  VehicleCatalogResponse,
  VehicleColorOption,
  VehicleColorValue,
} from '../interface/vehicleCatalog.interface';

export interface ResolvedVehicleCatalog {
  cdnBaseUrl: string | null;
  models: VehicleCatalogModel[];
  colors: VehicleColorOption[];
  source: 'remote' | 'fallback';
}

/**
 * Normaliza los colores del backend (`{ slug, name, hex }`) al formato completo
 * esperado por la UI (`{ slug, value, label, shortLabel, hex, borderHex }`).
 */
export const normalizeRemoteVehicleColors = (
  remoteColors?: RemoteVehicleCatalogColor[] | null
): VehicleColorOption[] => {
  if (!Array.isArray(remoteColors) || remoteColors.length === 0) {
    return VEHICLE_COLOR_OPTIONS;
  }

  return remoteColors.map((raw) => {
    const known = findVehicleColorOption(raw.slug || raw.name || raw.value);
    const matchesKnown = known.slug === raw.slug;
    const displayName = raw.name?.trim() || raw.label?.trim() || known.label;
    const resolvedValue = (raw.value?.trim() ||
      (matchesKnown ? known.value : displayName)) as VehicleColorValue;
    const resolvedShortLabel =
      raw.shortLabel?.trim() || (matchesKnown ? known.shortLabel : displayName);

    return {
      slug: raw.slug || known.slug,
      value: resolvedValue,
      label: raw.label?.trim() || (matchesKnown ? known.label : displayName),
      shortLabel: resolvedShortLabel,
      hex: raw.hex || known.hex,
      ...(known.borderHex && matchesKnown ? { borderHex: known.borderHex } : {}),
    };
  });
};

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
        colors: normalizeRemoteVehicleColors(remoteColors),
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
