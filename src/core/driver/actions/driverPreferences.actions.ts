import { isAxiosError } from 'axios';
import { transferApi } from '@/core/api/transferApi';
import type {
  DriverPreferencesData,
  DriverPreferencesResponse,
  PassengerGenderPreference,
  UpdateDriverPreferencesPayload,
} from '../interface/driverPreferences.interface';

const extractErrorMessage = (error: unknown, fallback: string): string => {
  if (isAxiosError(error)) {
    const data = error.response?.data as
      | { error?: { message?: string }; message?: string }
      | undefined;
    const message = data?.error?.message || data?.message;
    if (typeof message === 'string' && message.trim().length > 0) {
      return message.trim();
    }
    if (!error.response) {
      return 'Sin conexión con el servidor. Verificá tu internet e intentá nuevamente.';
    }
  }
  return error instanceof Error && error.message ? error.message : fallback;
};

/**
 * Obtiene las preferencias actuales del conductor autenticado (`GET /driver/me/preferences`).
 */
export const getDriverPreferences = async (): Promise<DriverPreferencesData> => {
  try {
    const response = await transferApi.get<DriverPreferencesResponse>('/driver/me/preferences');
    return {
      passenger_gender_preference: response.data?.data?.passenger_gender_preference ?? null,
    };
  } catch (error) {
    throw new Error(
      extractErrorMessage(error, 'No se pudieron cargar tus preferencias de viaje.')
    );
  }
};

/**
 * Actualiza la preferencia de género de pasajeros del conductor (`PATCH /driver/me/preferences`).
 */
export const updateDriverPreferences = async (
  preference: PassengerGenderPreference
): Promise<DriverPreferencesData> => {
  try {
    const payload: UpdateDriverPreferencesPayload = {
      passenger_gender_preference: preference,
    };
    const response = await transferApi.patch<DriverPreferencesResponse>(
      '/driver/me/preferences',
      payload
    );
    return {
      passenger_gender_preference: response.data?.data?.passenger_gender_preference ?? null,
    };
  } catch (error) {
    throw new Error(
      extractErrorMessage(error, 'No se pudo guardar tu preferencia. Intentá nuevamente.')
    );
  }
};
