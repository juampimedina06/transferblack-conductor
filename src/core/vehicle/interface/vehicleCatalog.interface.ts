export type VehicleSegment = 'sedan' | 'suv' | 'premium' | 'van';

export type VehicleCategoryType = 'Sedán' | 'SUV' | 'Van' | 'Monovolumen' | 'Blindado';

export type VehicleColorValue =
  | 'Negro'
  | 'Gris Oscuro'
  | 'Gris Plata'
  | 'Blanco'
  | 'Azul Marino'
  | 'Bordó'
  | 'Amarillo'
  | 'Otro';

export interface VehicleColorOption {
  slug: string;
  value: VehicleColorValue;
  label: string;
  shortLabel: string;
  hex: string;
  borderHex?: string;
}

export interface VehicleCatalogModel {
  slug: string;
  brandSlug: string;
  brand: string;
  model: string;
  vehicleType: VehicleCategoryType;
  defaultSeats: number;
  segment: VehicleSegment;
  popular?: boolean;
  /** Optional map of colorSlug -> explicit S3/CDN image URL returned by backend catalog */
  imagesByColor?: Record<string, string>;
  /** Optional default S3/CDN image URL returned by backend catalog */
  defaultImageUrl?: string | null;
}

export interface RemoteVehicleCatalogColor {
  slug: string;
  name?: string;
  value?: string;
  label?: string;
  shortLabel?: string;
  hex: string;
}

export interface VehicleCatalogResponse {
  data: {
    cdnBaseUrl?: string | null;
    models: VehicleCatalogModel[];
    colors?: RemoteVehicleCatalogColor[];
  };
}
