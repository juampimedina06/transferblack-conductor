import { describe, expect, it } from 'vitest';

import type { DriverWalletSummary } from '../src/core/wallet/interface/wallet.interface';
import {
  getDriverDebtAmount,
  getDriverDebtLimit,
  getDriverDebtUsagePercent,
  getDriverDebtWarningThreshold,
  isDriverDebtBlocked,
  isDriverDebtWarningActive,
  parseMercadoPagoReturnStatus,
} from '../src/core/wallet/utils/wallet.utils';

const makeSummary = (overrides: Partial<DriverWalletSummary> = {}): DriverWalletSummary => ({
  currency: 'ARS',
  balance: '0.00',
  available_balance: '0.00',
  pending_payout: null,
  debt_limit: '50000.00',
  debt_amount: '0.00',
  debt_warning_threshold: '40000.00',
  is_debt_blocked: false,
  debt_blocked_at: null,
  can_accept_trips: true,
  is_cash_restricted: false,
  last_entry_at: null,
  earningsToday: '0.00',
  completedTripsToday: 0,
  acceptanceRate: 100,
  cancellationRate: 0,
  rating: 5,
  ...overrides,
});

describe('wallet debt helpers', () => {
  it('detects preventive warning at or above 80% threshold when not blocked', () => {
    const atThreshold = makeSummary({
      balance: '-40000.00',
      debt_amount: '40000.00',
      debt_limit: '50000.00',
      debt_warning_threshold: '40000.00',
      is_debt_blocked: false,
    });

    expect(getDriverDebtAmount(atThreshold)).toBe(40000);
    expect(getDriverDebtLimit(atThreshold)).toBe(50000);
    expect(getDriverDebtWarningThreshold(atThreshold)).toBe(40000);
    expect(getDriverDebtUsagePercent(atThreshold)).toBe(80);
    expect(isDriverDebtWarningActive(atThreshold)).toBe(true);
    expect(isDriverDebtBlocked(atThreshold)).toBe(false);
  });

  it('does not show preventive warning below threshold or when already blocked', () => {
    const below = makeSummary({
      balance: '-20000.00',
      debt_amount: '20000.00',
      debt_warning_threshold: '40000.00',
      is_debt_blocked: false,
    });
    const blocked = makeSummary({
      balance: '-55000.00',
      debt_amount: '55000.00',
      debt_warning_threshold: '40000.00',
      is_debt_blocked: true,
    });

    expect(isDriverDebtWarningActive(below)).toBe(false);
    expect(isDriverDebtBlocked(blocked)).toBe(true);
    expect(isDriverDebtWarningActive(blocked)).toBe(false);
    expect(getDriverDebtUsagePercent(blocked)).toBe(100);
  });

  it('falls back to negative balance and 80% limit when explicit debt fields are omitted', () => {
    const legacy = makeSummary({
      balance: '-42000.00',
      debt_amount: undefined,
      debt_warning_threshold: undefined,
      debt_limit: '50000.00',
      is_debt_blocked: false,
    });

    expect(getDriverDebtAmount(legacy)).toBe(42000);
    expect(getDriverDebtWarningThreshold(legacy)).toBe(40000);
    expect(isDriverDebtWarningActive(legacy)).toBe(true);
  });

  it('parses Mercado Pago return URL statuses cleanly', () => {
    expect(
      parseMercadoPagoReturnStatus(
        'transferblackconductor://wallet?app=driver&flow=debt-payment&collection_status=approved'
      )
    ).toBe('approved');
    expect(
      parseMercadoPagoReturnStatus(
        'transferblackconductor://wallet?status=in_process'
      )
    ).toBe('pending');
    expect(
      parseMercadoPagoReturnStatus(
        'transferblackconductor://wallet?collection_status=rejected'
      )
    ).toBe('rejected');
    expect(
      parseMercadoPagoReturnStatus(
        'transferblackconductor://wallet?status=null'
      )
    ).toBe('cancelled');
    expect(parseMercadoPagoReturnStatus('')).toBe('unknown');
  });
});
