import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  getDriverPreferences,
  updateDriverPreferences,
} from '../../src/core/driver/actions/driverPreferences.actions';

const { mockGet, mockPatch } = vi.hoisted(() => ({
  mockGet: vi.fn(),
  mockPatch: vi.fn(),
}));

vi.mock('@/core/api/transferApi', () => ({
  transferApi: {
    get: mockGet,
    patch: mockPatch,
  },
}));

describe('driverPreferences.actions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('fetches current passenger_gender_preference via GET /driver/me/preferences', async () => {
    mockGet.mockResolvedValueOnce({
      data: { data: { passenger_gender_preference: 'FEMENINO' } },
    });

    const result = await getDriverPreferences();
    expect(mockGet).toHaveBeenCalledWith('/driver/me/preferences');
    expect(result).toEqual({ passenger_gender_preference: 'FEMENINO' });
  });

  it('defaults to null when backend returns null preference', async () => {
    mockGet.mockResolvedValueOnce({
      data: { data: { passenger_gender_preference: null } },
    });

    const result = await getDriverPreferences();
    expect(result).toEqual({ passenger_gender_preference: null });
  });

  it('updates passenger_gender_preference via PATCH /driver/me/preferences', async () => {
    mockPatch.mockResolvedValueOnce({
      data: { data: { passenger_gender_preference: 'MASCULINO' } },
    });

    const result = await updateDriverPreferences('MASCULINO');
    expect(mockPatch).toHaveBeenCalledWith('/driver/me/preferences', {
      passenger_gender_preference: 'MASCULINO',
    });
    expect(result).toEqual({ passenger_gender_preference: 'MASCULINO' });
  });

  it('allows clearing preference by sending null', async () => {
    mockPatch.mockResolvedValueOnce({
      data: { data: { passenger_gender_preference: null } },
    });

    const result = await updateDriverPreferences(null);
    expect(mockPatch).toHaveBeenCalledWith('/driver/me/preferences', {
      passenger_gender_preference: null,
    });
    expect(result).toEqual({ passenger_gender_preference: null });
  });

  it('throws friendly Spanish error when request fails', async () => {
    mockPatch.mockRejectedValueOnce(new Error('Network down'));

    await expect(updateDriverPreferences('OTRO')).rejects.toThrow('Network down');
  });
});
