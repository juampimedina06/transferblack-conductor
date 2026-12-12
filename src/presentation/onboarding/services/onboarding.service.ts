import { transferApi } from '@/core/api/transferApi';
import { compressImageForUpload } from '@/core/utils/imageCompression';
import { ProfileFormData, VehicleFormData } from '../schemas/onboarding.schema';
import { DocumentState, DocumentType } from '../store/useOnboardingStore';
import {
  createAiUnavailableFallbackAnalysis,
  DocumentAiAnalysis,
  DocumentAnalyzeUploadResponse,
  DocumentUploadSuccessResponse,
} from '../types/documentAi.types';

// DTOs para el backend
interface UpdateProfileDto {
  first_name: string;
  last_name: string;
  phone_number: string;
  birth_date: string;
  gender: string;
  document_type?: string;
  document_number?: string;
  address_text: string;
}

type UploadResponse = DocumentUploadSuccessResponse;

interface AnalyzeDocumentOptions {
  issuedAt?: string | null;
  expiresAt?: string | null;
  expectedPlate?: string | null;
  useAi?: boolean;
}

const AI_ANALYZE_TIMEOUT_MS = 45000;

const buildDocumentFormData = (
  prepared: { uri: string; filename: string; mimeType: string },
  documentType?: DocumentType,
  options?: { issuedAt?: string | null; expiresAt?: string | null; expectedPlate?: string | null }
): FormData => {
  const formData = new FormData();
  formData.append('file', {
    uri: prepared.uri,
    name: prepared.filename,
    type: prepared.mimeType,
  } as any);

  if (documentType) {
    formData.append('documentType', documentType);
  }
  if (options?.issuedAt) {
    formData.append('issuedAt', options.issuedAt);
  }
  if (options?.expiresAt) {
    formData.append('expiresAt', options.expiresAt);
  }
  if (options?.expectedPlate?.trim()) {
    formData.append('expectedPlate', options.expectedPlate.trim().toUpperCase());
  }

  return formData;
};

interface SubmitApplicationDto {
  vehicle: {
    plate: string;
    brand: string;
    model: string;
    year: number;
    color: string;
    seatCount: number;
    vehicleType: string;
    chassisNumber: string;
    engineNumber: string;
    catalogSlug?: string | null;
  };
  driverDocuments: {
    documentType: string;
    filePath: string;
    documentNumber?: string;
    issuedAt?: string;
    expiresAt?: string;
  }[];
  vehicleDocuments: {
    documentType: string;
    filePath: string;
    documentNumber?: string;
    issuedAt?: string;
    expiresAt?: string;
  }[];
}

export const OnboardingService = {
  updateProfile: async (data: ProfileFormData) => {
    const cleanDocNumber = data.document_number?.replace(/\D/g, '') || '';
    const payload: UpdateProfileDto = {
      first_name: data.first_name,
      last_name: data.last_name,
      phone_number: data.phone_number,
      birth_date: data.birth_date,
      gender: data.gender,
      ...(cleanDocNumber.length >= 7 && cleanDocNumber.length <= 11
        ? {
            document_type: data.document_type || 'DNI',
            document_number: cleanDocNumber,
          }
        : {}),
      address_text: data.address_text,
    };
    const response = await transferApi.patch('/users/me', payload);
    return response.data;
  },

  syncProfileDniNumber: async (rawDocumentNumber: string): Promise<void> => {
    const digits = rawDocumentNumber.replace(/\D/g, '');
    if (digits.length < 7 || digits.length > 11) return;
    try {
      await transferApi.patch('/users/me', {
        document_type: 'DNI',
        document_number: digits,
      });
    } catch {
      // Best-effort: nunca bloquear la carga de documentos si falla la sincronización del DNI al perfil
    }
  },

  uploadDocument: async (
    fileUri: string,
    mimeType: string,
    documentType?: DocumentType,
    issuedAt?: string | null,
    expiresAt?: string | null
  ): Promise<UploadResponse> => {
    const prepared = await compressImageForUpload(fileUri, mimeType);
    const formData = buildDocumentFormData(prepared, documentType, { issuedAt, expiresAt });

    const response = await transferApi.post<UploadResponse>('/documents/upload', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });

    return response.data;
  },

  analyzeAndUploadDocument: async (
    fileUri: string,
    mimeType: string,
    documentType: DocumentType,
    options?: AnalyzeDocumentOptions
  ): Promise<DocumentAnalyzeUploadResponse> => {
    const prepared = await compressImageForUpload(fileUri, mimeType);

    if (options?.useAi === false) {
      const manualFormData = buildDocumentFormData(prepared, documentType, options);
      const response = await transferApi.post<UploadResponse>('/documents/upload', manualFormData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });
      return response.data;
    }

    const analyzeFormData = buildDocumentFormData(prepared, documentType, options);

    try {
      const response = await transferApi.post<DocumentAnalyzeUploadResponse>(
        '/documents/analyze',
        analyzeFormData,
        {
          headers: {
            'Content-Type': 'multipart/form-data',
          },
          timeout: AI_ANALYZE_TIMEOUT_MS,
        }
      );
      return response.data;
    } catch (error: unknown) {
      const axiosErr = error as { code?: string; response?: { status?: number } };
      const status = axiosErr?.response?.status;
      const isRecoverableAiFailure =
        axiosErr?.code === 'ECONNABORTED' ||
        axiosErr?.code === 'ETIMEDOUT' ||
        status === 404 ||
        status === 502 ||
        status === 503 ||
        status === 504;

      if (!isRecoverableAiFailure) {
        throw error;
      }

      // Fallback transparente: si el servicio IA falló o dio timeout, subimos sin IA para no bloquear al chofer.
      const fallbackFormData = buildDocumentFormData(prepared, documentType, options);
      const fallbackResponse = await transferApi.post<UploadResponse>(
        '/documents/upload',
        fallbackFormData,
        {
          headers: {
            'Content-Type': 'multipart/form-data',
          },
        }
      );

      return {
        ...fallbackResponse.data,
        aiAnalysis: createAiUnavailableFallbackAnalysis(),
      };
    }
  },

  recordAiDocumentConsent: async (accepted: boolean, consentVersion = '1.0'): Promise<void> => {
    try {
      await transferApi.post('/users/me/consents/ai-documents', {
        accepted,
        consentVersion,
      });
    } catch (error: unknown) {
      const status = (error as { response?: { status?: number } })?.response?.status;
      // Si el backend todavía no desplegó el endpoint de consentimiento IA, no bloquear el flujo local.
      if (status === 404 || status === 501) {
        return;
      }
      throw error;
    }
  },

  getDraftDocuments: async (): Promise<{
    documentType: DocumentType;
    filePath: string;
    fileUrl?: string | null;
    mimeType: string;
    metadata?: {
      issuedAt?: string | null;
      expiresAt?: string | null;
      aiValidation?: DocumentAiAnalysis | null;
    };
    uploadedAt: string;
  }[]> => {
    const response = await transferApi.get<{
      status: string;
      data: {
        documentType: DocumentType;
        filePath: string;
        fileUrl?: string | null;
        mimeType: string;
        metadata?: {
          issuedAt?: string | null;
          expiresAt?: string | null;
          aiValidation?: DocumentAiAnalysis | null;
        };
        uploadedAt: string;
      }[];
    }>('/driver/documents/draft');

    return response.data.data;
  },

  deleteDraftDocument: async (documentType: DocumentType): Promise<void> => {
    await transferApi.delete(`/driver/documents/draft/${documentType}`);
  },

  submitApplication: async (vehicleData: VehicleFormData, documents: Record<DocumentType, DocumentState>) => {
    // Filtrar documentos del conductor vs vehículo según el enum/tipo esperado en backend
    const driverDocTypes = ['dni', 'license_d1', 'insurance_policy', 'criminal_record_national', 'criminal_record_provincial', 'sex_offenses_registry'];
    const vehicleDocTypes = ['vehicle_title', 'itv'];

    const driverDocuments = [];
    const vehicleDocuments = [];

    for (const [type, state] of Object.entries(documents)) {
      if (!state.filePath) continue; // No debería pasar si validamos antes
      
      const docPayload = {
        documentType: type,
        filePath: state.filePath,
        documentNumber: state.metadata?.documentNumber || undefined,
        issuedAt: state.metadata?.issuedAt || undefined,
        expiresAt:
          type === 'vehicle_title' ? undefined : state.metadata?.expiresAt || undefined,
      };

      if (driverDocTypes.includes(type)) {
        driverDocuments.push(docPayload);
      } else if (vehicleDocTypes.includes(type)) {
        vehicleDocuments.push(docPayload);
      }
    }

    const payload: SubmitApplicationDto = {
      vehicle: {
        plate: vehicleData.plate,
        brand: vehicleData.brand,
        model: vehicleData.model,
        year: vehicleData.year,
        color: vehicleData.color,
        seatCount: vehicleData.seatCount,
        vehicleType: vehicleData.vehicleType,
        chassisNumber: vehicleData.chassisNumber,
        engineNumber: vehicleData.engineNumber,
        ...(vehicleData.catalogSlug ? { catalogSlug: vehicleData.catalogSlug } : {}),
      },
      driverDocuments,
      vehicleDocuments,
    };

    const response = await transferApi.post('/driver/application', payload);
    return response.data;
  }
};
