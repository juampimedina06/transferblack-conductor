import type {
  VehicleCatalogModel,
  VehicleCategoryType,
  VehicleColorOption,
} from '../interface/vehicleCatalog.interface';

export const VEHICLE_COLOR_OPTIONS: VehicleColorOption[] = [
  {
    slug: 'negro',
    value: 'Negro',
    label: 'Negro Obsidian',
    shortLabel: 'Negro',
    hex: '#141418',
    borderHex: '#3F3F46',
  },
  {
    slug: 'gris-oscuro',
    value: 'Gris Oscuro',
    label: 'Gris Oscuro / Plomo',
    shortLabel: 'Gris Osc.',
    hex: '#4A4E57',
  },
  {
    slug: 'gris-plata',
    value: 'Gris Plata',
    label: 'Gris Plata',
    shortLabel: 'Plata',
    hex: '#B8BEC7',
  },
  {
    slug: 'blanco',
    value: 'Blanco',
    label: 'Blanco Perla / Puro',
    shortLabel: 'Blanco',
    hex: '#F4F5F7',
  },
  {
    slug: 'azul-marino',
    value: 'Azul Marino',
    label: 'Azul Noche / Marino',
    shortLabel: 'Azul',
    hex: '#1B2A4A',
  },
  {
    slug: 'bordo',
    value: 'Bordó',
    label: 'Bordó / Rojo Oscuro',
    shortLabel: 'Bordó',
    hex: '#5C1A24',
  },
  {
    slug: 'amarillo',
    value: 'Amarillo',
    label: 'Amarillo',
    shortLabel: 'Amarillo',
    hex: '#D9A404',
  },
  {
    slug: 'otro',
    value: 'Otro',
    label: 'Otro Color',
    shortLabel: 'Otro',
    hex: '#71717A',
  },
];

export const POPULAR_VEHICLE_BRANDS: string[] = [
  'Toyota',
  'Volkswagen',
  'Mercedes-Benz',
  'BMW',
  'Audi',
  'Jeep',
  'Honda',
  'Chevrolet',
  'Peugeot',
  'Ford',
];

/**
 * Curated Argentina executive / mid-high / luxury vehicle catalog.
 * Used as instant placeholder data and offline fallback while `GET /vehicles/catalog` loads.
 */
export const DEFAULT_VEHICLE_CATALOG_MODELS: VehicleCatalogModel[] = [
  // Sedán Media-Alta
  { slug: 'toyota-corolla', brandSlug: 'toyota', brand: 'Toyota', model: 'Corolla', vehicleType: 'Sedán', defaultSeats: 4, segment: 'sedan', popular: true },
  { slug: 'toyota-corolla-hybrid', brandSlug: 'toyota', brand: 'Toyota', model: 'Corolla Hybrid', vehicleType: 'Sedán', defaultSeats: 4, segment: 'sedan', popular: true },
  { slug: 'toyota-camry', brandSlug: 'toyota', brand: 'Toyota', model: 'Camry', vehicleType: 'Sedán', defaultSeats: 4, segment: 'sedan' },
  { slug: 'volkswagen-vento', brandSlug: 'volkswagen', brand: 'Volkswagen', model: 'Vento', vehicleType: 'Sedán', defaultSeats: 4, segment: 'sedan', popular: true },
  { slug: 'volkswagen-virtus', brandSlug: 'volkswagen', brand: 'Volkswagen', model: 'Virtus Highline', vehicleType: 'Sedán', defaultSeats: 4, segment: 'sedan' },
  { slug: 'volkswagen-passat', brandSlug: 'volkswagen', brand: 'Volkswagen', model: 'Passat', vehicleType: 'Sedán', defaultSeats: 4, segment: 'sedan' },
  { slug: 'chevrolet-cruze', brandSlug: 'chevrolet', brand: 'Chevrolet', model: 'Cruze Sedán', vehicleType: 'Sedán', defaultSeats: 4, segment: 'sedan', popular: true },
  { slug: 'honda-civic', brandSlug: 'honda', brand: 'Honda', model: 'Civic', vehicleType: 'Sedán', defaultSeats: 4, segment: 'sedan', popular: true },
  { slug: 'honda-accord', brandSlug: 'honda', brand: 'Honda', model: 'Accord', vehicleType: 'Sedán', defaultSeats: 4, segment: 'sedan' },
  { slug: 'nissan-sentra', brandSlug: 'nissan', brand: 'Nissan', model: 'Sentra', vehicleType: 'Sedán', defaultSeats: 4, segment: 'sedan' },
  { slug: 'peugeot-408', brandSlug: 'peugeot', brand: 'Peugeot', model: '408', vehicleType: 'Sedán', defaultSeats: 4, segment: 'sedan' },
  { slug: 'fiat-cronos', brandSlug: 'fiat', brand: 'Fiat', model: 'Cronos Precision', vehicleType: 'Sedán', defaultSeats: 4, segment: 'sedan' },

  // SUV Media-Alta
  { slug: 'toyota-corolla-cross', brandSlug: 'toyota', brand: 'Toyota', model: 'Corolla Cross', vehicleType: 'SUV', defaultSeats: 4, segment: 'suv', popular: true },
  { slug: 'toyota-rav4', brandSlug: 'toyota', brand: 'Toyota', model: 'RAV4', vehicleType: 'SUV', defaultSeats: 4, segment: 'suv' },
  { slug: 'toyota-sw4', brandSlug: 'toyota', brand: 'Toyota', model: 'SW4', vehicleType: 'SUV', defaultSeats: 7, segment: 'suv', popular: true },
  { slug: 'volkswagen-taos', brandSlug: 'volkswagen', brand: 'Volkswagen', model: 'Taos', vehicleType: 'SUV', defaultSeats: 4, segment: 'suv', popular: true },
  { slug: 'volkswagen-tiguan-allspace', brandSlug: 'volkswagen', brand: 'Volkswagen', model: 'Tiguan Allspace', vehicleType: 'SUV', defaultSeats: 7, segment: 'suv' },
  { slug: 'volkswagen-t-cross', brandSlug: 'volkswagen', brand: 'Volkswagen', model: 'T-Cross Highline', vehicleType: 'SUV', defaultSeats: 4, segment: 'suv' },
  { slug: 'jeep-compass', brandSlug: 'jeep', brand: 'Jeep', model: 'Compass', vehicleType: 'SUV', defaultSeats: 4, segment: 'suv', popular: true },
  { slug: 'jeep-commander', brandSlug: 'jeep', brand: 'Jeep', model: 'Commander', vehicleType: 'SUV', defaultSeats: 7, segment: 'suv' },
  { slug: 'honda-hr-v', brandSlug: 'honda', brand: 'Honda', model: 'HR-V', vehicleType: 'SUV', defaultSeats: 4, segment: 'suv' },
  { slug: 'honda-cr-v', brandSlug: 'honda', brand: 'Honda', model: 'CR-V', vehicleType: 'SUV', defaultSeats: 4, segment: 'suv' },
  { slug: 'peugeot-3008', brandSlug: 'peugeot', brand: 'Peugeot', model: '3008', vehicleType: 'SUV', defaultSeats: 4, segment: 'suv' },
  { slug: 'peugeot-5008', brandSlug: 'peugeot', brand: 'Peugeot', model: '5008', vehicleType: 'SUV', defaultSeats: 7, segment: 'suv' },
  { slug: 'ford-territory', brandSlug: 'ford', brand: 'Ford', model: 'Territory', vehicleType: 'SUV', defaultSeats: 4, segment: 'suv' },
  { slug: 'ford-bronco-sport', brandSlug: 'ford', brand: 'Ford', model: 'Bronco Sport', vehicleType: 'SUV', defaultSeats: 4, segment: 'suv' },
  { slug: 'chevrolet-tracker', brandSlug: 'chevrolet', brand: 'Chevrolet', model: 'Tracker Premier', vehicleType: 'SUV', defaultSeats: 4, segment: 'suv' },
  { slug: 'chevrolet-equinox', brandSlug: 'chevrolet', brand: 'Chevrolet', model: 'Equinox', vehicleType: 'SUV', defaultSeats: 4, segment: 'suv' },

  // Alta Gama / Premium
  { slug: 'mercedes-benz-clase-a', brandSlug: 'mercedes-benz', brand: 'Mercedes-Benz', model: 'Clase A Sedán', vehicleType: 'Sedán', defaultSeats: 4, segment: 'premium' },
  { slug: 'mercedes-benz-clase-c', brandSlug: 'mercedes-benz', brand: 'Mercedes-Benz', model: 'Clase C', vehicleType: 'Sedán', defaultSeats: 4, segment: 'premium', popular: true },
  { slug: 'mercedes-benz-clase-e', brandSlug: 'mercedes-benz', brand: 'Mercedes-Benz', model: 'Clase E', vehicleType: 'Sedán', defaultSeats: 4, segment: 'premium' },
  { slug: 'mercedes-benz-gla', brandSlug: 'mercedes-benz', brand: 'Mercedes-Benz', model: 'GLA', vehicleType: 'SUV', defaultSeats: 4, segment: 'premium' },
  { slug: 'mercedes-benz-glc', brandSlug: 'mercedes-benz', brand: 'Mercedes-Benz', model: 'GLC', vehicleType: 'SUV', defaultSeats: 4, segment: 'premium' },
  { slug: 'bmw-serie-2', brandSlug: 'bmw', brand: 'BMW', model: 'Serie 2 Gran Coupé', vehicleType: 'Sedán', defaultSeats: 4, segment: 'premium' },
  { slug: 'bmw-serie-3', brandSlug: 'bmw', brand: 'BMW', model: 'Serie 3', vehicleType: 'Sedán', defaultSeats: 4, segment: 'premium', popular: true },
  { slug: 'bmw-serie-5', brandSlug: 'bmw', brand: 'BMW', model: 'Serie 5', vehicleType: 'Sedán', defaultSeats: 4, segment: 'premium' },
  { slug: 'bmw-x1', brandSlug: 'bmw', brand: 'BMW', model: 'X1', vehicleType: 'SUV', defaultSeats: 4, segment: 'premium' },
  { slug: 'bmw-x3', brandSlug: 'bmw', brand: 'BMW', model: 'X3', vehicleType: 'SUV', defaultSeats: 4, segment: 'premium' },
  { slug: 'audi-a3', brandSlug: 'audi', brand: 'Audi', model: 'A3 Sedán', vehicleType: 'Sedán', defaultSeats: 4, segment: 'premium' },
  { slug: 'audi-a4', brandSlug: 'audi', brand: 'Audi', model: 'A4', vehicleType: 'Sedán', defaultSeats: 4, segment: 'premium', popular: true },
  { slug: 'audi-a5', brandSlug: 'audi', brand: 'Audi', model: 'A5', vehicleType: 'Sedán', defaultSeats: 4, segment: 'premium' },
  { slug: 'audi-q3', brandSlug: 'audi', brand: 'Audi', model: 'Q3', vehicleType: 'SUV', defaultSeats: 4, segment: 'premium' },
  { slug: 'audi-q5', brandSlug: 'audi', brand: 'Audi', model: 'Q5', vehicleType: 'SUV', defaultSeats: 4, segment: 'premium' },

  // Vans / Traslados VIP
  { slug: 'mercedes-benz-vito', brandSlug: 'mercedes-benz', brand: 'Mercedes-Benz', model: 'Vito Tourer', vehicleType: 'Van', defaultSeats: 7, segment: 'van', popular: true },
  { slug: 'mercedes-benz-sprinter', brandSlug: 'mercedes-benz', brand: 'Mercedes-Benz', model: 'Sprinter Combi', vehicleType: 'Van', defaultSeats: 8, segment: 'van' },
  { slug: 'toyota-hiace', brandSlug: 'toyota', brand: 'Toyota', model: 'Hiace Commuter', vehicleType: 'Van', defaultSeats: 8, segment: 'van' },
  { slug: 'hyundai-staria', brandSlug: 'hyundai', brand: 'Hyundai', model: 'Staria', vehicleType: 'Van', defaultSeats: 7, segment: 'van' },
  { slug: 'hyundai-h1', brandSlug: 'hyundai', brand: 'Hyundai', model: 'H1', vehicleType: 'Van', defaultSeats: 8, segment: 'van' },
  { slug: 'kia-carnival', brandSlug: 'kia', brand: 'Kia', model: 'Carnival', vehicleType: 'Van', defaultSeats: 7, segment: 'van' },
];

export const slugifyVehicleToken = (raw: string | null | undefined): string => {
  if (!raw) return '';
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
};

export const findVehicleColorOption = (
  color: string | null | undefined,
  colors: VehicleColorOption[] = VEHICLE_COLOR_OPTIONS
): VehicleColorOption => {
  const normalized = slugifyVehicleToken(color);
  if (!normalized) {
    return colors[0] ?? VEHICLE_COLOR_OPTIONS[0];
  }
  const exact = colors.find(
    (c) =>
      c.slug === normalized ||
      slugifyVehicleToken(c.value) === normalized ||
      slugifyVehicleToken(c.label) === normalized
  );
  if (exact) return exact;

  if (normalized.includes('negro') || normalized.includes('black')) return VEHICLE_COLOR_OPTIONS[0];
  if (normalized.includes('oscuro') || normalized.includes('plomo') || normalized.includes('grafito')) {
    return VEHICLE_COLOR_OPTIONS[1];
  }
  if (normalized.includes('plata') || normalized.includes('silver') || normalized.includes('gris')) {
    return VEHICLE_COLOR_OPTIONS[2];
  }
  if (normalized.includes('blanco') || normalized.includes('white') || normalized.includes('perla')) {
    return VEHICLE_COLOR_OPTIONS[3];
  }
  if (normalized.includes('azul') || normalized.includes('blue')) return VEHICLE_COLOR_OPTIONS[4];
  if (normalized.includes('bordo') || normalized.includes('rojo') || normalized.includes('red')) {
    return VEHICLE_COLOR_OPTIONS[5];
  }
  if (normalized.includes('amarillo') || normalized.includes('yellow') || normalized.includes('dorado')) {
    return VEHICLE_COLOR_OPTIONS[6];
  }
  return VEHICLE_COLOR_OPTIONS[7];
};

export const findCatalogModel = (
  brand: string | null | undefined,
  model: string | null | undefined,
  catalog: VehicleCatalogModel[] = DEFAULT_VEHICLE_CATALOG_MODELS,
  catalogSlug?: string | null
): VehicleCatalogModel | null => {
  if (catalogSlug) {
    const bySlug = catalog.find((item) => item.slug === catalogSlug);
    if (bySlug) return bySlug;
  }

  const bSlug = slugifyVehicleToken(brand);
  const mSlug = slugifyVehicleToken(model);
  if (!bSlug || !mSlug) return null;

  return (
    catalog.find(
      (item) =>
        item.brandSlug === bSlug &&
        (slugifyVehicleToken(item.model) === mSlug || item.slug === `${bSlug}-${mSlug}`)
    ) ?? null
  );
};

export const getVehicleCdnBaseUrl = (overrideBaseUrl?: string | null): string | null => {
  const raw =
    overrideBaseUrl?.trim() ||
    process.env.EXPO_PUBLIC_VEHICLE_CDN_URL?.trim() ||
    '';
  if (!raw) return null;
  return raw.replace(/\/+$/, '');
};

export interface ResolveVehicleImageParams {
  brand?: string | null;
  model?: string | null;
  color?: string | null;
  vehicleType?: VehicleCategoryType | string | null;
  catalogSlug?: string | null;
  explicitImageUrl?: string | null;
  catalog?: VehicleCatalogModel[];
  cdnBaseUrl?: string | null;
}

/**
 * Resolves an ordered S3/CDN fallback chain of studio vehicle renders:
 * 1) Explicit backend `imageUrl` (if provided)
 * 2) Backend catalog `imagesByColor[colorSlug]`
 * 3) Deterministic S3 path: `{cdn}/vehicles/{brandSlug}/{modelSlug}/{colorSlug}.webp`
 * 4) Model default S3 path: `{cdn}/vehicles/{brandSlug}/{modelSlug}/default.webp`
 * 5) Category + color fallback: `{cdn}/vehicles/fallback/{vehicleTypeSlug}-{colorSlug}.webp`
 * 6) Category neutral fallback: `{cdn}/vehicles/fallback/{vehicleTypeSlug}-negro.webp`
 */
export const resolveVehicleImageCandidates = ({
  brand,
  model,
  color,
  vehicleType,
  catalogSlug,
  explicitImageUrl,
  catalog = DEFAULT_VEHICLE_CATALOG_MODELS,
  cdnBaseUrl,
}: ResolveVehicleImageParams): string[] => {
  const candidates: string[] = [];
  const pushUnique = (url?: string | null) => {
    const trimmed = url?.trim();
    if (trimmed && !candidates.includes(trimmed)) {
      candidates.push(trimmed);
    }
  };

  pushUnique(explicitImageUrl);

  const colorOpt = findVehicleColorOption(color);
  const matchedModel = findCatalogModel(brand, model, catalog, catalogSlug);

  if (matchedModel?.imagesByColor?.[colorOpt.slug]) {
    pushUnique(matchedModel.imagesByColor[colorOpt.slug]);
  }
  if (matchedModel?.defaultImageUrl) {
    pushUnique(matchedModel.defaultImageUrl);
  }

  const base = getVehicleCdnBaseUrl(cdnBaseUrl);
  if (base) {
    const brandSlug = matchedModel?.brandSlug || slugifyVehicleToken(brand);
    const modelSlug = matchedModel
      ? matchedModel.slug.replace(new RegExp(`^${matchedModel.brandSlug}-`), '')
      : slugifyVehicleToken(model);
    const typeSlug = slugifyVehicleToken(matchedModel?.vehicleType || vehicleType || 'sedan') || 'sedan';

    if (brandSlug && modelSlug) {
      pushUnique(`${base}/vehicles/${brandSlug}/${modelSlug}/${colorOpt.slug}.webp`);
      pushUnique(`${base}/vehicles/${brandSlug}/${modelSlug}/default.webp`);
    }

    pushUnique(`${base}/vehicles/fallback/${typeSlug}-${colorOpt.slug}.webp`);
    if (colorOpt.slug !== 'negro') {
      pushUnique(`${base}/vehicles/fallback/${typeSlug}-negro.webp`);
    }
  }

  return candidates;
};

/**
 * Normalizes Argentine license plates as the user types:
 * - Mercosur format: `AB 123 CD` (2 letters + 3 digits + 2 letters)
 * - Legacy format: `ABC 123` (3 letters + 3 digits)
 */
export const formatArgentinePlate = (raw: string): string => {
  const clean = raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 7);
  if (/^[A-Z]{2}\d{3}[A-Z]{0,2}$/.test(clean)) {
    const part1 = clean.slice(0, 2);
    const part2 = clean.slice(2, 5);
    const part3 = clean.slice(5, 7);
    return part3 ? `${part1} ${part2} ${part3}` : `${part1} ${part2}`;
  }
  if (/^[A-Z]{3}\d{1,3}$/.test(clean)) {
    return `${clean.slice(0, 3)} ${clean.slice(3, 6)}`;
  }
  return clean;
};
