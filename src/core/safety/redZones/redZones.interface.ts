import { z } from 'zod';

export const RED_ZONE_SHAPE_TYPES = ['polygon', 'circle'] as const;
export type RedZoneShapeType = (typeof RED_ZONE_SHAPE_TYPES)[number];

export const RED_ZONE_SEVERITIES = ['warning', 'high_risk', 'restricted'] as const;
export type RedZoneSeverity = (typeof RED_ZONE_SEVERITIES)[number];

export const RED_ZONE_POLICIES = [
  'warn_only',
  'require_confirmation',
  'surcharge',
  'block_pickup',
  'block_dropoff',
  'block_all',
] as const;
export type RedZonePolicy = (typeof RED_ZONE_POLICIES)[number];

export const RED_ZONE_SURCHARGE_TYPES = ['fixed', 'percentage'] as const;
export type RedZoneSurchargeType = (typeof RED_ZONE_SURCHARGE_TYPES)[number];

export const RED_ZONE_SOURCES = ['admin', 'community_promoted'] as const;
export type RedZoneSource = (typeof RED_ZONE_SOURCES)[number];

export const DANGER_REPORT_CATEGORIES = [
  'robbery_assault',
  'unsafe_area',
  'road_block',
  'suspicious_activity',
  'other',
] as const;
export type DangerReportCategory = (typeof DANGER_REPORT_CATEGORIES)[number];

export const DANGER_REPORT_STATUSES = [
  'active',
  'expired',
  'dismissed',
  'promoted',
] as const;
export type DangerReportStatus = (typeof DANGER_REPORT_STATUSES)[number];

export interface RedZoneLatLngPoint {
  lat: number;
  lng: number;
}

export interface RedZoneTimeWindow {
  startHour: number;
  endHour: number;
}

export interface RedZoneSnapshotItem {
  id: string;
  name: string;
  description: string | null;
  shapeType: RedZoneShapeType;
  polygonCoords: RedZoneLatLngPoint[] | null;
  centerLat: number | null;
  centerLng: number | null;
  radiusMeters: number | null;
  bboxMinLat: number;
  bboxMaxLat: number;
  bboxMinLng: number;
  bboxMaxLng: number;
  severity: RedZoneSeverity;
  policy: RedZonePolicy;
  surchargeType: RedZoneSurchargeType | null;
  surchargeValue: number | null;
  isActive: boolean;
  source: RedZoneSource;
  activeTimeWindow: RedZoneTimeWindow | null;
  expiresAt: string | null;
}

export interface CommunityDangerClusterDto {
  clusterId: string;
  centerLat: number;
  centerLng: number;
  radiusMeters: number;
  dominantCategory: DangerReportCategory;
  reportCount: number;
  expiresAt: string;
  lastReportedAt: string;
  latestComment: string | null;
}

export interface ActiveSafetyRedZonesFeed {
  version: string;
  updatedAt: string;
  officialZones: RedZoneSnapshotItem[];
  communityClusters: CommunityDangerClusterDto[];
}

export interface TripRedZoneMatchedZoneItem {
  id: string;
  name: string;
  severity: RedZoneSeverity;
  policy: RedZonePolicy;
  source: RedZoneSource | 'community_cluster';
  matches: ('origin' | 'destination')[];
  reportCount?: number;
}

export interface TripRedZoneAlertSnapshot {
  originInRedZone: boolean;
  destinationInRedZone: boolean;
  matchedZones: TripRedZoneMatchedZoneItem[];
  requiresConfirmation: boolean;
  dispatchBlocked: boolean;
  blockReason?: string;
  surchargeAmount?: number;
  surchargeType?: RedZoneSurchargeType | null;
  surchargeValue?: number | null;
}

export interface DriverDangerReportDto {
  id: string;
  driverId: string;
  tripId: string;
  clusterId: string;
  category: DangerReportCategory;
  lat: number;
  lng: number;
  radiusMeters: number;
  comment: string | null;
  status: DangerReportStatus;
  promotedRedZoneId: string | null;
  expiresAt: string;
  createdAt: string;
}

export interface CreateDangerReportResponse {
  report: DriverDangerReportDto;
  clusterId: string;
  mergedIntoExistingCluster: boolean;
  clusterExpiresAt: string;
}

export const createDangerReportFormSchema = z.object({
  tripId: z.string().uuid('El viaje seleccionado no es válido'),
  category: z.enum(DANGER_REPORT_CATEGORIES, {
    message: 'Elegí una categoría del incidente',
  }),
  lat: z.number().min(-90, 'Ubicación inválida').max(90, 'Ubicación inválida'),
  lng: z.number().min(-180, 'Ubicación inválida').max(180, 'Ubicación inválida'),
  radiusMeters: z
    .number()
    .int()
    .min(150, 'El radio mínimo es 150 metros')
    .max(600, 'El radio máximo es 600 metros')
    .default(300),
  comment: z
    .string()
    .trim()
    .max(300, 'El comentario no puede superar los 300 caracteres')
    .optional(),
});

export type CreateDangerReportInput = z.infer<typeof createDangerReportFormSchema>;

export const DANGER_CATEGORY_META: Record<
  DangerReportCategory,
  { label: string; shortLabel: string; durationLabel: string }
> = {
  robbery_assault: {
    label: 'Robo / intento',
    shortLabel: 'Robo / agresión',
    durationLabel: '30 días',
  },
  unsafe_area: {
    label: 'Zona conflictiva',
    shortLabel: 'Zona conflictiva',
    durationLabel: '14 días',
  },
  road_block: {
    label: 'Corte / bloqueo',
    shortLabel: 'Corte / bloqueo',
    durationLabel: '12 horas',
  },
  suspicious_activity: {
    label: 'Actividad sospechosa',
    shortLabel: 'Actividad sospechosa',
    durationLabel: '7 días',
  },
  other: {
    label: 'Otro incidente',
    shortLabel: 'Incidente de seguridad',
    durationLabel: '7 días',
  },
};

export const RED_ZONE_SEVERITY_LABELS: Record<RedZoneSeverity, string> = {
  warning: 'Precaución',
  high_risk: 'Alto riesgo',
  restricted: 'Zona restringida',
};

export const RED_ZONE_POLICY_LABELS: Record<RedZonePolicy, string> = {
  warn_only: 'Solo advertencia preventiva',
  require_confirmation: 'Requiere confirmación adicional',
  surcharge: 'Aplica recargo por zona de riesgo',
  block_pickup: 'Retiro restringido en esta zona',
  block_dropoff: 'Destino restringido en esta zona',
  block_all: 'Servicio restringido en esta zona',
};

export const RED_ZONES_UPDATED_SOCKET_EVENT = 'red_zones:updated';
