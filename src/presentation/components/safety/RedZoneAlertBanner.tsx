import React, { useEffect, useRef } from 'react';
import { Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';

import {
  RED_ZONE_SEVERITY_LABELS,
  type TripRedZoneAlertSnapshot,
} from '@/core/safety/redZones/redZones.interface';

interface RedZoneAlertBannerProps {
  alert: TripRedZoneAlertSnapshot;
  triggerKey?: string;
  compact?: boolean;
}

export const RedZoneAlertBanner: React.FC<RedZoneAlertBannerProps> = ({
  alert,
  triggerKey,
  compact = false,
}) => {
  const lastHapticKeyRef = useRef<string | null>(null);

  useEffect(() => {
    const key = triggerKey || 'default';
    if (lastHapticKeyRef.current === key) return;
    lastHapticKeyRef.current = key;
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
  }, [triggerKey]);

  const primaryZone = alert.matchedZones[0];
  const isHighRisk =
    alert.matchedZones.some(
      (z) => z.severity === 'high_risk' || z.severity === 'restricted'
    ) || alert.requiresConfirmation;
  const isCommunityOnly =
    alert.matchedZones.length > 0 &&
    alert.matchedZones.every((z) => z.source === 'community_cluster');

  const locationLabel =
    alert.originInRedZone && alert.destinationInRedZone
      ? 'Origen y destino en Zona Roja'
      : alert.originInRedZone
        ? 'Origen en Zona Roja'
        : 'Destino en Zona Roja';

  const zoneNames = Array.from(
    new Set(alert.matchedZones.map((z) => z.name).filter(Boolean))
  ).join(', ');

  const conditionParts: string[] = [];
  if (primaryZone) {
    conditionParts.push(
      isCommunityOnly && primaryZone.reportCount
        ? `${primaryZone.reportCount} ${primaryZone.reportCount === 1 ? 'reporte de colegas' : 'reportes de colegas'}`
        : RED_ZONE_SEVERITY_LABELS[primaryZone.severity]
    );
  }
  if (alert.surchargeAmount && alert.surchargeAmount > 0) {
    conditionParts.push(
      `Recargo +$${alert.surchargeAmount.toLocaleString('es-AR', {
        minimumFractionDigits: 0,
      })}`
    );
  } else if (alert.requiresConfirmation) {
    conditionParts.push('Precaución reforzada');
  }

  const accentColor = isHighRisk && !isCommunityOnly ? '#EF4444' : '#F59E0B';
  const containerClass =
    isHighRisk && !isCommunityOnly
      ? 'bg-danger/15 border-danger/45'
      : 'bg-warning/15 border-warning/45';
  const titleClass =
    isHighRisk && !isCommunityOnly ? 'text-danger' : 'text-warning';

  return (
    <View
      className={`rounded-2xl border flex-row items-start ${containerClass} ${
        compact ? 'px-3 py-2 mb-2.5' : 'px-3.5 py-2.5 mb-3.5'
      }`}
      accessibilityRole="alert"
      accessibilityLabel={`${locationLabel}. ${zoneNames}`}
    >
      <Ionicons
        name={isCommunityOnly ? 'warning' : 'shield-half'}
        size={compact ? 16 : 18}
        color={accentColor}
        style={{ marginTop: 1 }}
      />

      <View className="flex-1 ml-2.5">
        <Text
          className={`font-montserrat-bold ${
            compact ? 'text-[11px]' : 'text-xs'
          } ${titleClass}`}
        >
          {locationLabel}
          {conditionParts.length > 0 ? ` · ${conditionParts.join(' · ')}` : ''}
        </Text>
        {zoneNames ? (
          <Text
            numberOfLines={compact ? 1 : 2}
            className="text-platinum/90 font-montserrat text-[11px] leading-4 mt-0.5"
          >
            {zoneNames}
          </Text>
        ) : null}
      </View>
    </View>
  );
};
