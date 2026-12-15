import { describe, expect, it } from 'vitest';
import { createVehicleChangeRequestFormSchema } from '@/core/vehicle/interface/vehicleChange.interface';

const BASE_VEHICLE = {
  plate: 'AB123CD',
  brand: 'Toyota',
  model: 'Corolla',
  year: 2023,
  color: 'Negro',
  seatCount: 4,
  vehicleType: 'Sedán',
  chassisNumber: '9BRBLWHE0P0123456',
  engineNumber: '2ZR1234567',
  catalogSlug: 'toyota-corolla',
};

describe('createVehicleChangeRequestFormSchema', () => {
  it('accepts valid vehicle_title without dates (DNRPA 29/2024) + itv and insurance_policy with dates', () => {
    const parsed = createVehicleChangeRequestFormSchema.safeParse({
      vehicle: BASE_VEHICLE,
      documents: [
        {
          documentType: 'vehicle_title',
          filePath: 'drivers/u1/title.jpg',
          documentNumber: 'TIT-001',
          issuedAt: null,
          expiresAt: null,
        },
        {
          documentType: 'itv',
          filePath: 'drivers/u1/itv.jpg',
          documentNumber: 'ITV-001',
          issuedAt: '2026-01-10',
          expiresAt: '2027-01-10',
        },
        {
          documentType: 'insurance_policy',
          filePath: 'drivers/u1/ins.pdf',
          documentNumber: 'POL-999',
          issuedAt: '2026-01-01',
          expiresAt: '2027-01-01',
        },
      ],
    });

    expect(parsed.success).toBe(true);
  });

  it('rejects itv or insurance_policy missing issuedAt or expiresAt', () => {
    const parsed = createVehicleChangeRequestFormSchema.safeParse({
      vehicle: BASE_VEHICLE,
      documents: [
        {
          documentType: 'vehicle_title',
          filePath: 'drivers/u1/title.jpg',
          documentNumber: 'TIT-001',
          issuedAt: null,
          expiresAt: null,
        },
        {
          documentType: 'itv',
          filePath: 'drivers/u1/itv.jpg',
          documentNumber: 'ITV-001',
          issuedAt: null,
          expiresAt: '2027-01-10',
        },
        {
          documentType: 'insurance_policy',
          filePath: 'drivers/u1/ins.pdf',
          documentNumber: 'POL-999',
          issuedAt: '2026-01-01',
          expiresAt: '2027-01-01',
        },
      ],
    });

    expect(parsed.success).toBe(false);
  });

  it('rejects requests with fewer than 3 documents', () => {
    const parsed = createVehicleChangeRequestFormSchema.safeParse({
      vehicle: BASE_VEHICLE,
      documents: [
        {
          documentType: 'vehicle_title',
          filePath: 'drivers/u1/title.jpg',
          documentNumber: 'TIT-001',
        },
      ],
    });

    expect(parsed.success).toBe(false);
  });
});
