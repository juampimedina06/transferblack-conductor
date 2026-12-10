import { describe, expect, it, vi } from 'vitest';
import { normalizeRemoteVehicleColors } from '../../src/core/vehicle/actions/vehicleCatalog.actions';
import {
  DEFAULT_VEHICLE_CATALOG_MODELS,
  VEHICLE_COLOR_OPTIONS,
  findCatalogModel,
  findVehicleColorOption,
  formatArgentinePlate,
  resolveVehicleImageCandidates,
} from '../../src/core/vehicle/data/vehicleCatalog';

vi.mock('@/core/api/transferApi', () => ({
  transferApi: { get: vi.fn() },
}));

describe('vehicleCatalog utils', () => {
  it('includes Amarillo and Otro among the 8 selectable paint colors', () => {
    const values = VEHICLE_COLOR_OPTIONS.map((c) => c.value);
    expect(values).toContain('Amarillo');
    expect(values).toContain('Otro');
    expect(VEHICLE_COLOR_OPTIONS.length).toBe(8);
  });

  it('matches colors flexibly including Amarillo and fallback Otro', () => {
    expect(findVehicleColorOption('Amarillo').slug).toBe('amarillo');
    expect(findVehicleColorOption('Azul Marino').slug).toBe('azul-marino');
    expect(findVehicleColorOption('Verde Esmeralda').slug).toBe('otro');
  });

  it('finds catalog models by brand/model or slug', () => {
    const corolla = findCatalogModel('Toyota', 'Corolla', DEFAULT_VEHICLE_CATALOG_MODELS);
    expect(corolla?.slug).toBe('toyota-corolla');
    expect(corolla?.vehicleType).toBe('Sedán');
    expect(corolla?.defaultSeats).toBe(4);

    const sw4 = findCatalogModel(null, null, DEFAULT_VEHICLE_CATALOG_MODELS, 'toyota-sw4');
    expect(sw4?.defaultSeats).toBe(7);
    expect(sw4?.vehicleType).toBe('SUV');
  });

  it('builds deterministic S3 fallback chain with explicit image first', () => {
    const urls = resolveVehicleImageCandidates({
      brand: 'Toyota',
      model: 'Corolla',
      color: 'Amarillo',
      vehicleType: 'Sedán',
      explicitImageUrl: 'https://cdn.example.com/custom.webp',
      cdnBaseUrl: 'https://cdn.example.com/',
    });

    expect(urls).toEqual([
      'https://cdn.example.com/custom.webp',
      'https://cdn.example.com/vehicles/toyota/corolla/amarillo.webp',
      'https://cdn.example.com/vehicles/toyota/corolla/default.webp',
      'https://cdn.example.com/vehicles/fallback/sedan-amarillo.webp',
      'https://cdn.example.com/vehicles/fallback/sedan-negro.webp',
    ]);
  });

  it('formats Mercosur and legacy Argentine license plates', () => {
    expect(formatArgentinePlate('ab123cd')).toBe('AB 123 CD');
    expect(formatArgentinePlate('abc123')).toBe('ABC 123');
    expect(formatArgentinePlate('ab-123-cd')).toBe('AB 123 CD');
  });

  it('normalizes backend { slug, name, hex } colors into full VehicleColorOption entries', () => {
    const normalized = normalizeRemoteVehicleColors([
      { slug: 'negro', name: 'Negro', hex: '#141414' },
      { slug: 'gris-oscuro', name: 'Gris oscuro', hex: '#4B5563' },
      { slug: 'amarillo', name: 'Amarillo', hex: '#EAB308' },
      { slug: 'otro', name: 'Otro', hex: '#64748B' },
    ]);

    expect(normalized[0]).toMatchObject({
      slug: 'negro',
      value: 'Negro',
      shortLabel: 'Negro',
      hex: '#141414',
    });
    expect(normalized[1]).toMatchObject({
      slug: 'gris-oscuro',
      value: 'Gris Oscuro',
      shortLabel: 'Gris Osc.',
      hex: '#4B5563',
    });
    expect(normalized[2]).toMatchObject({
      slug: 'amarillo',
      value: 'Amarillo',
      shortLabel: 'Amarillo',
      hex: '#EAB308',
    });
    expect(normalized[3]).toMatchObject({
      slug: 'otro',
      value: 'Otro',
      shortLabel: 'Otro',
      hex: '#64748B',
    });
  });
});
