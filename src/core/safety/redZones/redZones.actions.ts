import { transferApi } from '@/core/api/transferApi';
import type { ApiErrorResponse } from '@/core/auth/interface/auth.interface';
import {
  createDangerReportFormSchema,
  type ActiveSafetyRedZonesFeed,
  type CreateDangerReportInput,
  type CreateDangerReportResponse,
} from './redZones.interface';

const DANGER_REPORT_ERROR_MESSAGES: Record<string, string> = {
  TRIP_NOT_FOUND: 'No encontramos el viaje seleccionado.',
  TRIP_FORBIDDEN: 'Solo podés reportar incidentes en viajes propios.',
  TRIP_OUTSIDE_REPORT_WINDOW:
    'Solo podés reportar zonas peligrosas en viajes en curso o finalizados en las últimas 48 horas.',
  DANGER_REPORT_ALREADY_EXISTS:
    'Ya enviaste un reporte de zona peligrosa para este viaje.',
  DANGER_REPORT_RATE_LIMIT:
    'Alcanzaste el límite de reportes permitidos en las últimas 24 horas.',
};

interface SafetyFeedApiEnvelope {
  status?: string;
  data?: ActiveSafetyRedZonesFeed;
}

interface DangerReportApiEnvelope {
  status?: string;
  data?: CreateDangerReportResponse;
}

export async function getActiveRedZonesFeed(): Promise<ActiveSafetyRedZonesFeed> {
  const response = await transferApi.get<SafetyFeedApiEnvelope>(
    '/safety/red-zones/active'
  );
  const payload = response.data?.data;

  if (!payload) {
    return {
      version: '0',
      updatedAt: new Date().toISOString(),
      officialZones: [],
      communityClusters: [],
    };
  }

  return {
    version: payload.version ?? '0',
    updatedAt: payload.updatedAt ?? new Date().toISOString(),
    officialZones: Array.isArray(payload.officialZones) ? payload.officialZones : [],
    communityClusters: Array.isArray(payload.communityClusters)
      ? payload.communityClusters
      : [],
  };
}

export async function createDangerReport(
  rawInput: CreateDangerReportInput
): Promise<CreateDangerReportResponse> {
  const parsed = createDangerReportFormSchema.safeParse(rawInput);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    throw new Error(firstIssue?.message || 'Revisá los datos del reporte.');
  }

  const body: Record<string, unknown> = {
    tripId: parsed.data.tripId,
    category: parsed.data.category,
    lat: parsed.data.lat,
    lng: parsed.data.lng,
    radiusMeters: parsed.data.radiusMeters,
  };

  if (parsed.data.comment && parsed.data.comment.trim().length > 0) {
    body.comment = parsed.data.comment.trim();
  }

  try {
    const response = await transferApi.post<DangerReportApiEnvelope>(
      '/safety/danger-reports',
      body
    );
    if (!response.data?.data) {
      throw new Error('No se recibió confirmación del servidor.');
    }
    return response.data.data;
  } catch (error: unknown) {
    const axiosErr = error as {
      response?: { data?: ApiErrorResponse };
      message?: string;
    };
    const apiErr = axiosErr.response?.data?.error;
    const code = apiErr?.code;
    if (code && DANGER_REPORT_ERROR_MESSAGES[code]) {
      throw new Error(DANGER_REPORT_ERROR_MESSAGES[code]);
    }
    if (apiErr?.message) {
      throw new Error(apiErr.message);
    }
    throw new Error(
      'No se pudo enviar el reporte. Verificá tu conexión e intentá nuevamente.'
    );
  }
}
