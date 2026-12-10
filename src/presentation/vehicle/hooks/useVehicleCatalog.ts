import { useQuery } from '@tanstack/react-query';
import {
  getVehicleCatalog,
  type ResolvedVehicleCatalog,
} from '@/core/vehicle/actions/vehicleCatalog.actions';
import {
  DEFAULT_VEHICLE_CATALOG_MODELS,
  VEHICLE_COLOR_OPTIONS,
} from '@/core/vehicle/data/vehicleCatalog';

export const vehicleCatalogQueryKey = ['vehicles', 'catalog'] as const;

const FALLBACK_CATALOG: ResolvedVehicleCatalog = {
  cdnBaseUrl: null,
  models: DEFAULT_VEHICLE_CATALOG_MODELS,
  colors: VEHICLE_COLOR_OPTIONS,
  source: 'fallback',
};

export const useVehicleCatalog = () => {
  return useQuery({
    queryKey: vehicleCatalogQueryKey,
    queryFn: getVehicleCatalog,
    placeholderData: FALLBACK_CATALOG,
    staleTime: 10 * 60 * 1000,
    retry: 1,
  });
};
