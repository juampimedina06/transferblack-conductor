import { describe, expect, it } from 'vitest';

import {
  PRE_BOARDING_ONLY_REASON_CODES,
  getCancellationReasonsForPhase,
} from '../src/core/driver/interface/driverStatus.interface';

describe('in-progress cancellation reasons filtering', () => {
  it('excludes pre-boarding-only reasons and includes ROUTE_BLOCKED when IN_PROGRESS', () => {
    const reasons = getCancellationReasonsForPhase(true);
    const codes = reasons.map((r) => r.code);

    expect(codes).not.toContain('PASSENGER_NO_SHOW');
    expect(codes).not.toContain('passenger_gender_mismatch');
    expect(codes).toEqual([
      'PASSENGER_REQUEST',
      'SAFETY_ISSUE',
      'VEHICLE_EMERGENCY',
      'ROUTE_BLOCKED',
      'NO_REASON',
      'OTHER',
    ]);

    expect(reasons.find((r) => r.code === 'PASSENGER_REQUEST')?.label).toBe(
      'El pasajero pidió bajar antes'
    );
    expect(reasons.find((r) => r.code === 'ROUTE_BLOCKED')?.isJustified).toBe(true);
    expect(reasons.find((r) => r.code === 'NO_REASON')?.isJustified).toBe(false);
    expect(reasons.find((r) => r.code === 'OTHER')?.isJustified).toBe(false);
  });

  it('includes pre-boarding-only reasons when PRE_BOARDING', () => {
    const reasons = getCancellationReasonsForPhase(false);
    const codes = reasons.map((r) => r.code);

    for (const preCode of PRE_BOARDING_ONLY_REASON_CODES) {
      expect(codes).toContain(preCode);
    }
    expect(codes).not.toContain('ROUTE_BLOCKED');
  });
});
