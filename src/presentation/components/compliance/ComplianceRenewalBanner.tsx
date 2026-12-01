import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Haptics from 'expo-haptics';
import React, { useEffect, useMemo, useState } from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { THEME_COLORS } from '../../../core/constants/theme';
import {
  formatShortArDate,
  getActiveGraceDocuments,
} from '../../../core/driver/utils/documentCompliance.utils';
import { useDriverStatusStore } from '../../driver/store/useDriverStatusStore';
import { MineralSurface } from '../ui/MineralSurface';
import { StatusPill } from '../ui/StatusPill';
import { DriverDocumentsModal } from './DriverDocumentsModal';

const DISMISSED_COMPLIANCE_BANNER_KEY = '@transferblack/dismissed-compliance-banner';

export const ComplianceRenewalBanner: React.FC = () => {
  const compliance = useDriverStatusStore((state) => state.compliance);
  const documents = useDriverStatusStore((state) => state.documents);
  const [isDocumentsModalVisible, setIsDocumentsModalVisible] = useState(false);
  const [dismissedSignature, setDismissedSignature] = useState<string | null>(null);
  const [isHydrated, setIsHydrated] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void AsyncStorage.getItem(DISMISSED_COMPLIANCE_BANNER_KEY)
      .then((saved) => {
        if (!cancelled) {
          setDismissedSignature(saved);
          setIsHydrated(true);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setIsHydrated(true);
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const activeGraceDocs = useMemo(
    () => getActiveGraceDocuments(documents),
    [documents]
  );
  const soonestGraceDoc = activeGraceDocs[0] ?? null;

  const isExpiringSoon =
    compliance.status === 'expiring_soon' ||
    (compliance.daysUntilNextExpiry !== null &&
      compliance.daysUntilNextExpiry !== undefined &&
      compliance.daysUntilNextExpiry <= 15 &&
      compliance.daysUntilNextExpiry >= 0);

  const bannerSignature = useMemo((): string | null => {
    if (soonestGraceDoc) {
      const graceKey = activeGraceDocs
        .map((doc) => `${doc.id}:${doc.graceUntil ?? doc.expiresAt ?? ''}`)
        .sort()
        .join('|');
      return `grace:${graceKey}`;
    }
    if (isExpiringSoon) {
      return `expiring:${compliance.nextExpiryAt ?? compliance.daysUntilNextExpiry ?? ''}`;
    }
    return null;
  }, [activeGraceDocs, compliance.daysUntilNextExpiry, compliance.nextExpiryAt, isExpiringSoon, soonestGraceDoc]);

  if (
    !isHydrated ||
    compliance.status === 'suspended_documents' ||
    !bannerSignature ||
    dismissedSignature === bannerSignature
  ) {
    return null;
  }

  const handleOpenRenewal = () => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setIsDocumentsModalVisible(true);
  };

  const handleDismiss = () => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setDismissedSignature(bannerSignature);
    void AsyncStorage.setItem(DISMISSED_COMPLIANCE_BANNER_KEY, bannerSignature).catch(() => { });
  };

  if (soonestGraceDoc) {
    const formattedDeadline = formatShortArDate(soonestGraceDoc.graceUntil);
    const graceDays = soonestGraceDoc.daysRemaining ?? soonestGraceDoc.daysUntilExpiry;
    const pillText = formattedDeadline
      ? `Prórroga hasta ${formattedDeadline}`
      : graceDays !== null && graceDays !== undefined
        ? `${graceDays} día${graceDays === 1 ? '' : 's'} de prórroga`
        : 'Prórroga activa';

    return (
      <>
        <View className="w-full px-4 mb-2 z-40">
          <MineralSurface
            tone="amber"
            accent="gold"
            className="rounded-3xl p-3.5 flex-row items-center border-warning/40"
          >
            <TouchableOpacity
              activeOpacity={0.88}
              onPress={handleOpenRenewal}
              accessibilityRole="button"
              accessibilityLabel="Ver documentos en plazo de gracia"
              className="flex-row items-center flex-1 mr-2"
            >
              <View className="w-10 h-10 rounded-2xl bg-warning-surface border border-warning/35 items-center justify-center mr-3">
                <Ionicons name="shield-checkmark-outline" size={20} color={THEME_COLORS.warning} />
              </View>
              <View className="flex-1">
                <View className="flex-row items-center justify-between flex-wrap gap-1">
                  <Text className="text-warning font-montserrat-bold text-[11px] uppercase tracking-[1px]">
                    Plazo de gracia
                  </Text>
                  <StatusPill label={pillText} variant="amber" className="px-2.5 py-0.5" />
                </View>
                <Text className="text-platinum/85 font-montserrat text-[11px] leading-4 mt-1">
                  Podés seguir operando normalmente. Tocá para renovar o cerrá este aviso.
                </Text>
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={handleDismiss}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              accessibilityRole="button"
              accessibilityLabel="Cerrar cartel de prórroga"
              className="w-9 h-9 rounded-full bg-field border border-charcoal items-center justify-center ml-1"
            >
              <Ionicons name="close" size={16} color={THEME_COLORS.platinum} />
            </TouchableOpacity>
          </MineralSurface>
        </View>

        <DriverDocumentsModal
          visible={isDocumentsModalVisible}
          initialSelectedDocType={soonestGraceDoc.documentType}
          onClose={() => setIsDocumentsModalVisible(false)}
        />
      </>
    );
  }

  const days = compliance.daysUntilNextExpiry ?? 15;

  return (
    <>
      <View className="w-full px-4 mb-2 z-40">
        <MineralSurface
          tone="amber"
          accent="gold"
          className="rounded-3xl p-3.5 flex-row items-center border-warning/45"
        >
          <TouchableOpacity
            activeOpacity={0.88}
            onPress={handleOpenRenewal}
            accessibilityRole="button"
            accessibilityLabel="Ver renovación documental"
            className="flex-row items-center flex-1 mr-2"
          >
            <View className="w-10 h-10 rounded-2xl bg-warning-surface border border-warning/35 items-center justify-center mr-3">
              <Ionicons name="document-text-outline" size={20} color={THEME_COLORS.warning} />
            </View>
            <View className="flex-1">
              <View className="flex-row items-center justify-between flex-wrap gap-1">
                <Text className="text-warning font-montserrat-bold text-[11px] uppercase tracking-[1px]">
                  Renovación documental
                </Text>
                <StatusPill
                  label={days === 0 ? 'Vence hoy' : `${days} día${days === 1 ? '' : 's'} restantes`}
                  variant="amber"
                  className="px-2.5 py-0.5"
                />
              </View>
              <Text className="text-platinum/85 font-montserrat text-[11px] leading-4 mt-1">
                Tenés documentación próxima a vencer. Renovala para seguir operando sin pausas.
              </Text>
            </View>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={handleDismiss}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            accessibilityRole="button"
            accessibilityLabel="Cerrar aviso de renovación documental"
            className="w-9 h-9 rounded-full bg-field border border-charcoal items-center justify-center ml-1"
          >
            <Ionicons name="close" size={16} color={THEME_COLORS.platinum} />
          </TouchableOpacity>
        </MineralSurface>
      </View>

      <DriverDocumentsModal
        visible={isDocumentsModalVisible}
        onClose={() => setIsDocumentsModalVisible(false)}
      />
    </>
  );
};
