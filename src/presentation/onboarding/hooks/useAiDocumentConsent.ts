import { useCallback, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAuthStore } from '../../auth/store/useAuthStore';
import { OnboardingService } from '../services/onboarding.service';

export type AiDocumentConsentDecision = 'pending' | 'accepted' | 'declined';

export const AI_DOCUMENT_CONSENT_VERSION = '1.0';

const getConsentStorageKey = (userId?: string | null): string =>
  userId
    ? `@transferblack:ai_document_consent:${AI_DOCUMENT_CONSENT_VERSION}:${userId}`
    : `@transferblack:ai_document_consent:${AI_DOCUMENT_CONSENT_VERSION}:anonymous`;

export const useAiDocumentConsent = () => {
  const userId = useAuthStore((state) => state.user?.id ?? null);
  const [decision, setDecision] = useState<AiDocumentConsentDecision>('pending');
  const [isLoaded, setIsLoaded] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    let active = true;

    const loadConsent = async () => {
      try {
        const stored = await AsyncStorage.getItem(getConsentStorageKey(userId));
        if (!active) return;
        if (stored === 'accepted' || stored === 'declined') {
          setDecision(stored);
        } else {
          setDecision('pending');
        }
      } catch {
        if (active) setDecision('pending');
      } finally {
        if (active) setIsLoaded(true);
      }
    };

    void loadConsent();
    return () => {
      active = false;
    };
  }, [userId]);

  const saveDecision = useCallback(
    async (accepted: boolean): Promise<AiDocumentConsentDecision> => {
      const next: AiDocumentConsentDecision = accepted ? 'accepted' : 'declined';
      setIsSaving(true);
      try {
        await AsyncStorage.setItem(getConsentStorageKey(userId), next);
        setDecision(next);
        // Registro auditable en backend (Ley 25.326). Best-effort para no bloquear si el endpoint aún no está desplegado.
        await OnboardingService.recordAiDocumentConsent(
          accepted,
          AI_DOCUMENT_CONSENT_VERSION
        ).catch(() => {});
        return next;
      } finally {
        setIsSaving(false);
      }
    },
    [userId]
  );

  return {
    decision,
    isLoaded,
    isSaving,
    acceptAiConsent: () => saveDecision(true),
    declineAiConsent: () => saveDecision(false),
  };
};
