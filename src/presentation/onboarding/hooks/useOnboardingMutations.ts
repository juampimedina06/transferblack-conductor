import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { OnboardingService } from '../services/onboarding.service';
import { ProfileFormData, VehicleFormData } from '../schemas/onboarding.schema';
import { DocumentState, DocumentType, useOnboardingStore } from '../store/useOnboardingStore';
import {
  DocumentAnalyzeUploadResponse,
  extractAiDates,
  isRetakeRequiredResponse,
} from '../types/documentAi.types';

export const useDraftDocuments = () => {
  const setDocumentState = useOnboardingStore((state) => state.setDocumentState);

  return useQuery({
    queryKey: ['driver-draft-documents'],
    queryFn: async () => {
      try {
        const drafts = await OnboardingService.getDraftDocuments();
        if (Array.isArray(drafts)) {
          drafts.forEach((draft) => {
            const currentDoc = useOnboardingStore.getState().documents[draft.documentType];
            setDocumentState(draft.documentType, {
              filePath: draft.filePath,
              fileUrl: draft.fileUrl ?? null,
              mimeType: draft.mimeType,
              uploadStatus: 'uploaded',
              metadata: {
                documentNumber: currentDoc?.metadata?.documentNumber || null,
                issuedAt: draft.metadata?.issuedAt || currentDoc?.metadata?.issuedAt || null,
                expiresAt: draft.metadata?.expiresAt || currentDoc?.metadata?.expiresAt || null,
              },
            });
          });
        }
        return drafts;
      } catch (e) {
        console.error('Error fetching draft documents:', e);
        return [];
      }
    },
    staleTime: 1000 * 60 * 2, // 2 minutos
  });
};

export const useOnboardingMutations = () => {
  const queryClient = useQueryClient();
  const setDocumentState = useOnboardingStore((state) => state.setDocumentState);

  const updateProfileMutation = useMutation({
    mutationFn: (data: ProfileFormData) => OnboardingService.updateProfile(data),
  });

  const uploadDocumentMutation = useMutation<
    DocumentAnalyzeUploadResponse,
    unknown,
    {
      fileUri: string;
      mimeType: string;
      type: DocumentType;
      issuedAt?: string | null;
      expiresAt?: string | null;
      expectedPlate?: string | null;
      useAi?: boolean;
    }
  >({
    mutationFn: ({
      fileUri,
      mimeType,
      type,
      issuedAt,
      expiresAt,
      expectedPlate,
      useAi,
    }) => {
      setDocumentState(type, { uploadStatus: 'uploading' });
      const resolvedExpectedPlate =
        expectedPlate ?? useOnboardingStore.getState().vehicleData?.plate ?? null;
      return OnboardingService.analyzeAndUploadDocument(fileUri, mimeType, type, {
        issuedAt,
        expiresAt,
        expectedPlate: resolvedExpectedPlate,
        useAi,
      });
    },
    onSuccess: (data, variables) => {
      if (isRetakeRequiredResponse(data)) {
        const currentDoc = useOnboardingStore.getState().documents[variables.type];
        setDocumentState(variables.type, {
          uploadStatus: currentDoc?.filePath ? 'uploaded' : 'pending',
        });
        return;
      }

      const currentDoc = useOnboardingStore.getState().documents[variables.type];
      const extracted = data.aiAnalysis?.status === 'analyzed' ? data.aiAnalysis.extractedData : null;
      const aiDates = extractAiDates(extracted, variables.type);
      const resolvedDocNumber =
        extracted?.documentNumber || currentDoc?.metadata?.documentNumber || null;

      setDocumentState(variables.type, {
        filePath: data.filePath,
        fileUrl: data.fileUrl ?? null,
        mimeType: data.mimeType || variables.mimeType,
        uploadStatus: 'uploaded',
        aiAnalysis: data.aiAnalysis ?? null,
        metadata: {
          documentNumber: resolvedDocNumber,
          issuedAt: aiDates.issuedAt || currentDoc?.metadata?.issuedAt || null,
          expiresAt: aiDates.expiresAt || currentDoc?.metadata?.expiresAt || null,
        },
      });

      // Si subió el DNI y se detectó el número, sincronizarlo al perfil y pre-completar la licencia D1
      if (variables.type === 'dni' && resolvedDocNumber) {
        const digits = resolvedDocNumber.replace(/\D/g, '');
        if (digits.length >= 7 && digits.length <= 11) {
          void OnboardingService.syncProfileDniNumber(digits);
          const storeState = useOnboardingStore.getState();
          if (storeState.profileData && !storeState.profileData.document_number) {
            storeState.setProfileData({
              ...storeState.profileData,
              document_type: 'DNI',
              document_number: digits,
            });
          }
          const licenseDoc = storeState.documents.license_d1;
          if (!licenseDoc?.metadata?.documentNumber) {
            setDocumentState('license_d1', {
              metadata: {
                documentNumber: digits,
                issuedAt: licenseDoc?.metadata?.issuedAt || null,
                expiresAt: licenseDoc?.metadata?.expiresAt || null,
              },
            });
          }
        }
      }

      queryClient.invalidateQueries({ queryKey: ['driver-draft-documents'] });
    },
    onError: (error, variables) => {
      setDocumentState(variables.type, { uploadStatus: 'error' });
      console.error(`Error uploading document ${variables.type}:`, error);
    },
  });

  const deleteDocumentMutation = useMutation({
    mutationFn: (type: DocumentType) => OnboardingService.deleteDraftDocument(type),
    onSuccess: (_, type) => {
      setDocumentState(type, {
        localUri: null,
        filePath: null,
        fileUrl: null,
        uploadStatus: 'pending',
        metadata: null,
        aiAnalysis: null,
      });
      queryClient.invalidateQueries({ queryKey: ['driver-draft-documents'] });
    },
    onError: (error, type) => {
      console.error(`Error deleting draft document ${type}:`, error);
    },
  });

  const submitApplicationMutation = useMutation({
    mutationFn: ({
      vehicleData,
      documents,
    }: {
      vehicleData: VehicleFormData;
      documents: Record<DocumentType, DocumentState>;
    }) => OnboardingService.submitApplication(vehicleData, documents),
  });

  return {
    updateProfile: updateProfileMutation,
    uploadDocument: uploadDocumentMutation,
    deleteDocument: deleteDocumentMutation,
    submitApplication: submitApplicationMutation,
  };
};
