import { transferApi } from '@/core/api/transferApi';
import type { ApiErrorResponse } from '@/core/auth/interface/auth.interface';
import {
  createVehicleChangeRequestFormSchema,
  type CreateVehicleChangeRequestInput,
  type DriverVehiclesOverviewDto,
  type DriverVehicleWithDocsDto,
  type RetryVehicleDocumentInput,
} from '../interface/vehicleChange.interface';

const VEHICLE_CHANGE_ERROR_MESSAGES: Record<string, string> = {
  VEHICLE_CHANGE_ALREADY_PENDING:
    'Ya tenés una solicitud de cambio de vehículo en revisión.',
  PLATE_ALREADY_IN_USE:
    'Esa patente ya está registrada en otro vehículo activo o pendiente.',
  DRIVER_NOT_APPROVED:
    'Solo conductores aprobados pueden solicitar un cambio de vehículo.',
  INVALID_FILE_PATH:
    'Uno de los archivos adjuntos venció o no es válido. Volvé a subirlo.',
  FILE_ALREADY_USED:
    'Uno de los archivos ya fue utilizado en otra solicitud. Subí una foto nueva.',
};

function mapVehicleChangeError(error: unknown, fallback: string): Error {
  const axiosErr = error as {
    response?: { data?: ApiErrorResponse };
    message?: string;
  };
  const apiErr = axiosErr.response?.data?.error;
  const code = apiErr?.code;
  if (code && VEHICLE_CHANGE_ERROR_MESSAGES[code]) {
    return new Error(VEHICLE_CHANGE_ERROR_MESSAGES[code]);
  }
  if (apiErr?.message) {
    return new Error(apiErr.message);
  }
  if (error instanceof Error && error.message) {
    return error;
  }
  return new Error(fallback);
}

export async function getMyVehicles(): Promise<DriverVehiclesOverviewDto> {
  const response = await transferApi.get<{
    status?: string;
    data?: DriverVehiclesOverviewDto;
  }>('/drivers/me/vehicles');

  const data = response.data?.data;
  return {
    activeVehicle: data?.activeVehicle ?? null,
    pendingVehicle: data?.pendingVehicle ?? null,
    rejectedVehicle: data?.rejectedVehicle ?? null,
  };
}

export async function createVehicleChangeRequest(
  rawInput: CreateVehicleChangeRequestInput
): Promise<DriverVehicleWithDocsDto> {
  const parsed = createVehicleChangeRequestFormSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new Error(
      parsed.error.issues[0]?.message || 'Revisá los datos del vehículo y los documentos.'
    );
  }

  try {
    const response = await transferApi.post<{
      status?: string;
      data?: DriverVehicleWithDocsDto;
    }>('/drivers/me/vehicles/change-request', parsed.data);

    if (!response.data?.data) {
      throw new Error('No se recibió confirmación del servidor.');
    }
    return response.data.data;
  } catch (error: unknown) {
    throw mapVehicleChangeError(
      error,
      'No se pudo enviar la solicitud de cambio de vehículo. Intentá nuevamente.'
    );
  }
}

export async function retryVehicleDocument(
  vehicleId: string,
  input: RetryVehicleDocumentInput
): Promise<DriverVehicleWithDocsDto> {
  try {
    const response = await transferApi.patch<{
      status?: string;
      data?: DriverVehicleWithDocsDto;
    }>(`/drivers/me/vehicles/${vehicleId}/retry-document`, input);

    if (!response.data?.data) {
      throw new Error('No se recibió respuesta del servidor.');
    }
    return response.data.data;
  } catch (error: unknown) {
    throw mapVehicleChangeError(
      error,
      'No se pudo reenviar el documento. Verificá tu conexión e intentá nuevamente.'
    );
  }
}

export async function cancelVehicleChangeRequest(): Promise<void> {
  try {
    await transferApi.delete('/drivers/me/vehicles/change-request');
  } catch (error: unknown) {
    throw mapVehicleChangeError(
      error,
      'No se pudo cancelar la solicitud pendiente. Intentá nuevamente.'
    );
  }
}
