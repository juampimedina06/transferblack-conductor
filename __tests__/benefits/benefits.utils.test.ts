import { describe, expect, it } from 'vitest';
import {
  buildBenefitConditions,
  formatAudienceBadge,
  formatDiscountBadge,
  formatRemainingCountdown,
} from '../../src/core/benefits/utils/benefits.utils';
import { generateQrCodeMatrix } from '../../src/core/benefits/utils/qrCodeMatrix';
import type { CatalogPromotionItem } from '../../src/core/benefits/interface/benefits.interface';

const samplePromotion: CatalogPromotionItem = {
  id: '11111111-1111-4111-8111-111111111111',
  tenantId: '22222222-2222-4222-8222-222222222222',
  merchantId: '33333333-3333-4333-8333-333333333333',
  title: '20% OFF en lubricentro',
  description: 'Aplica a cambio de aceite y filtros.',
  targetAudience: 'DRIVER',
  discountType: 'PERCENTAGE',
  discountValue: '20.00',
  maxDiscountAmount: '15000.00',
  voucherTtlMinutes: 1440,
  remainingStock: 10,
  validFrom: '2026-12-01T00:00:00.000Z',
  validUntil: '2026-12-31T23:59:59.000Z',
  terms: 'Presentar QR antes de facturar.',
  rulesJson: {
    minTripsLast30Days: 10,
    daysOfWeek: [1, 3, 5],
    timeWindow: { start: '09:00', end: '18:00' },
  },
  merchant: {
    id: '33333333-3333-4333-8333-333333333333',
    name: 'Lubricentro Córdoba',
    slug: 'lubricentro-cordoba',
    category: 'Automotor',
    logoUrl: null,
    address: 'Av. Colón 2500',
  },
};

describe('benefits.utils', () => {
  it('formats percentage, fixed amount and free item discount badges', () => {
    expect(formatDiscountBadge('PERCENTAGE', '20.00')).toBe('20% OFF');
    expect(formatDiscountBadge('PERCENTAGE', '12.5')).toBe('12,5% OFF');
    expect(formatDiscountBadge('FIXED_AMOUNT', '5000')).toContain('OFF');
    expect(formatDiscountBadge('FREE_ITEM', '0')).toBe('GRATIS');
  });

  it('formats audience labels in Spanish', () => {
    expect(formatAudienceBadge('DRIVER')).toBe('Exclusivo Chofer');
    expect(formatAudienceBadge('BOTH')).toBe('Chofer y Pasajero');
    expect(formatAudienceBadge('PASSENGER')).toBe('Pasajero');
  });

  it('computes active and expired voucher countdowns accurately', () => {
    const now = new Date('2026-12-04T12:00:00.000Z').getTime();
    const active = formatRemainingCountdown('2026-12-04T13:30:15.000Z', now);
    expect(active.isExpired).toBe(false);
    expect(active.label).toBe('01:30:15');

    const expired = formatRemainingCountdown('2026-12-04T11:59:59.000Z', now);
    expect(expired.isExpired).toBe(true);
    expect(expired.label).toBe('Cupón vencido');
  });

  it('builds readable Spanish conditions from rulesJson and metadata', () => {
    const conditions = buildBenefitConditions(samplePromotion);
    expect(conditions.some((c) => c.includes('Tope máximo'))).toBe(true);
    expect(conditions.some((c) => c.includes('10 viajes completados en los últimos 30 días'))).toBe(
      true
    );
    expect(conditions.some((c) => c.includes('Lun, Mié, Vie'))).toBe(true);
    expect(conditions.some((c) => c.includes('09:00 a 18:00 hs'))).toBe(true);
  });
});

describe('generateQrCodeMatrix', () => {
  it('encodes short codes and realistic signed JWT qrTokens into valid square ISO matrices', () => {
    const shortMatrix = generateQrCodeMatrix('TB-7K4M-9P2X');
    expect(shortMatrix.length).toBe(21); // Version 1 (21x21)
    expect(shortMatrix[0].length).toBe(21);
    // Top-left finder pattern dark border + center
    expect(shortMatrix[0][0]).toBe(true);
    expect(shortMatrix[3][3]).toBe(true);
    expect(shortMatrix[1][1]).toBe(false);

    const mockJwt =
      'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.' +
      'eyJzdWIiOiIxMTExMTExMS0xMTExLTQxMTEtODExMS0xMTExMTExMTExMTEiLCJzY29wZSI6InZvdWNoZXJzOnFyIiwiY29kZSI6IlRCLTdLNE0tOVAyWCIsInRlbmFudF9pZCI6IjIyMjIyMjIyLTIyMjItNDIyMi04MjIyLTIyMjIyMjIyMjIyMiIsImV4cCI6MTc5NjUwMDAwMH0.' +
      'signature_mock_payload_for_qr_capacity_test_123456';
    const jwtMatrix = generateQrCodeMatrix(mockJwt);
    expect(jwtMatrix.length).toBeGreaterThanOrEqual(57);
    expect(jwtMatrix.length).toBe(jwtMatrix[0].length);
    // All 3 finder corners present
    const n = jwtMatrix.length;
    expect(jwtMatrix[0][0]).toBe(true);
    expect(jwtMatrix[0][n - 1]).toBe(true);
    expect(jwtMatrix[n - 1][0]).toBe(true);
  });
});
