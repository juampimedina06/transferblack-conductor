export type DocumentQualityIssue =
  | 'blurry'
  | 'cropped'
  | 'glare'
  | 'dark'
  | 'low_resolution'
  | 'wrong_document_type'
  | 'unreadable_text';

export type DocumentVisionStatus = 'analyzed' | 'ai_unavailable' | 'rate_limited';

export type DocumentAiDiscrepancyCode =
  | 'MISSING_CATEGORY_D1'
  | 'PLATE_MISMATCH'
  | 'DOCUMENT_EXPIRED'
  | 'ITV_NOT_APPROVED'
  | 'CRIMINAL_RECORD_OBSERVATIONS'
  | 'NO_PASSENGER_TRANSPORT_COVERAGE'
  | 'DRIVER_MODIFIED_FIELD';

export interface DocumentAiDiscrepancy {
  code: DocumentAiDiscrepancyCode;
  field?: string;
  message: string;
  expected?: string | null;
  detected?: string | null;
}

export interface DocumentAiExtractedData {
  documentNumber: string | null;
  issuedAt: string | null;
  expiresAt: string | null;
  licenseCategory: string | null;
  plateNumber: string | null;
  chassisNumber?: string | null;
  engineNumber?: string | null;
  raw: Record<string, unknown> | null;
}

export interface DocumentAiAnalysis {
  status: DocumentVisionStatus;
  extractedData: DocumentAiExtractedData;
  confidence: number;
  warnings: string[];
  discrepancies: DocumentAiDiscrepancy[];
  preValidated: boolean;
  userFeedback: string;
}

export interface DocumentRetakeRequiredResponse {
  status: 'retake_required';
  isReadable: boolean;
  matchesExpectedType: boolean;
  qualityIssues: DocumentQualityIssue[];
  confidence: number;
  userFeedback: string;
  aiAnalysis?: DocumentAiAnalysis;
}

export interface DocumentUploadSuccessResponse {
  filePath: string;
  fileUrl?: string | null;
  mimeType: string;
  sizeBytes: number;
  aiAnalysis?: DocumentAiAnalysis;
}

export type DocumentAnalyzeUploadResponse =
  | DocumentRetakeRequiredResponse
  | DocumentUploadSuccessResponse;

export const isRetakeRequiredResponse = (
  response: DocumentAnalyzeUploadResponse
): response is DocumentRetakeRequiredResponse =>
  'status' in response && response.status === 'retake_required';

export const QUALITY_ISSUE_LABELS: Record<DocumentQualityIssue, string> = {
  blurry: 'Foto borrosa',
  cropped: 'Documento recortado',
  glare: 'Mucho reflejo',
  dark: 'Poca luz',
  low_resolution: 'Baja resolución',
  wrong_document_type: 'Documento equivocado',
  unreadable_text: 'Texto ilegible',
};

export const createAiUnavailableFallbackAnalysis = (
  feedback = 'No pudimos analizar el documento automáticamente en este momento. Tu archivo se subió bien: completá los datos manualmente.'
): DocumentAiAnalysis => ({
  status: 'ai_unavailable',
  extractedData: {
    documentNumber: null,
    issuedAt: null,
    expiresAt: null,
    licenseCategory: null,
    plateNumber: null,
    raw: null,
  },
  confidence: 0,
  warnings: [feedback],
  discrepancies: [],
  preValidated: false,
  userFeedback: feedback,
});
