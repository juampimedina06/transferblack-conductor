import { z } from 'zod';

export const VEHICLE_CHANGE_DOC_TYPES = [
  'vehicle_title',
  'itv',
  'insurance_policy',
] as const;

export type VehicleChangeDocumentType = (typeof VEHICLE_CHANGE_DOC_TYPES)[number];

export interface DriverVehicleDocumentItemDto {
  id: string;
  vehicleId: string;
  documentType: VehicleChangeDocumentType | string;
  filePath: string;
  fileUrl: string | null;
  documentNumber: string;
  issuedAt: string | null;
  expiresAt: string | null;
  graceUntil: string | null;
  status: 'pending' | 'approved' | 'rejected' | 'expired' | string;
  rejectionReason: string | null;
  reviewedAt: string | null;
  aiValidation: Record<string, unknown> | null;
  createdAt: string;
  updatedAt: string;
}

export interface DriverVehicleWithDocsDto {
  id: string;
  driverId: string;
  plate: string;
  brand: string;
  model: string;
  year: number;
  color: string;
  seatCount: number;
  vehicleType: string;
  chassisNumber: string;
  engineNumber: string;
  catalogSlug: string | null;
  imageUrl: string | null;
  status: 'pending' | 'approved' | 'rejected' | 'replaced' | string;
  isActive: boolean;
  rejectionReason: string | null;
  approvedAt: string | null;
  createdAt: string;
  updatedAt: string;
  documents: DriverVehicleDocumentItemDto[];
}

export interface DriverVehiclesOverviewDto {
  activeVehicle: DriverVehicleWithDocsDto | null;
  pendingVehicle: DriverVehicleWithDocsDto | null;
  rejectedVehicle: DriverVehicleWithDocsDto | null;
}

const isoDateRegex = /^\d{4}-\d{2}-\d{2}$/;

export const vehicleChangeVehicleFormSchema = z.object({
  plate: z
    .string()
    .trim()
    .min(5, 'Ingresá una patente válida')
    .max(20, 'La patente no puede superar los 20 caracteres'),
  brand: z.string().trim().min(1, 'Elegí o ingresá la marca').max(100),
  model: z.string().trim().min(1, 'Elegí o ingresá el modelo').max(100),
  year: z
    .number({ message: 'Indicá el año del vehículo' })
    .int('El año debe ser un número entero')
    .min(2010, 'El vehículo debe ser modelo 2010 o superior')
    .max(new Date().getFullYear() + 1, 'El año no puede ser futuro'),
  color: z.string().trim().min(1, 'Elegí el color del vehículo').max(50),
  seatCount: z.number().int().min(1, 'Indicá la cantidad de plazas'),
  vehicleType: z.string().trim().min(1, 'Indicá el tipo de vehículo').max(50),
  chassisNumber: z
    .string()
    .trim()
    .min(5, 'Ingresá el número de chasis')
    .max(100),
  engineNumber: z
    .string()
    .trim()
    .min(4, 'Ingresá el número de motor')
    .max(100),
  catalogSlug: z.string().trim().min(1).max(120).nullable().optional(),
});

export const vehicleChangeDocumentFormSchema = z
  .object({
    documentType: z.enum(VEHICLE_CHANGE_DOC_TYPES),
    filePath: z.string().trim().min(1, 'Subí el archivo del documento').max(500),
    documentNumber: z
      .string()
      .trim()
      .min(1, 'Ingresá el número de documento')
      .max(100),
    issuedAt: z
      .string()
      .trim()
      .regex(isoDateRegex, 'La fecha de emisión debe tener formato YYYY-MM-DD')
      .nullable()
      .optional(),
    expiresAt: z
      .string()
      .trim()
      .regex(isoDateRegex, 'La fecha de vencimiento debe tener formato YYYY-MM-DD')
      .nullable()
      .optional(),
  })
  .superRefine((doc, ctx) => {
    if (doc.documentType === 'vehicle_title') {
      return;
    }
    if (!doc.issuedAt) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['issuedAt'],
        message: 'La fecha de emisión es obligatoria',
      });
    }
    if (!doc.expiresAt) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['expiresAt'],
        message: 'La fecha de vencimiento es obligatoria',
      });
    }
  });

export const createVehicleChangeRequestFormSchema = z.object({
  vehicle: vehicleChangeVehicleFormSchema,
  documents: z
    .array(vehicleChangeDocumentFormSchema)
    .length(3, 'Debés subir los 3 documentos obligatorios (Título, ITV y Seguro)'),
});

export type CreateVehicleChangeRequestInput = z.infer<
  typeof createVehicleChangeRequestFormSchema
>;

export interface RetryVehicleDocumentInput {
  documentId?: string;
  documentType?: VehicleChangeDocumentType;
  filePath: string;
  documentNumber?: string;
  issuedAt?: string | null;
  expiresAt?: string | null;
}

export const VEHICLE_CHANGE_DOC_LABELS: Record<
  VehicleChangeDocumentType,
  { title: string; subtitle: string; requiresDates: boolean }
> = {
  vehicle_title: {
    title: 'Título o Cédula',
    subtitle: 'Completa patente, año, chasis y motor con IA (sin vencimiento obligatorio)',
    requiresDates: false,
  },
  itv: {
    title: 'ITV / RTO vigente',
    subtitle: 'Inspección técnica vehicular del nuevo auto',
    requiresDates: true,
  },
  insurance_policy: {
    title: 'Póliza de seguro',
    subtitle: 'Seguro vigente del nuevo auto para transporte de pasajeros',
    requiresDates: true,
  },
};
