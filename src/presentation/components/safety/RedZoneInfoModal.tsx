import React from 'react';
import { Modal, Pressable, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';

import { THEME_COLORS } from '@/core/constants/theme';
import {
  DANGER_CATEGORY_META,
  RED_ZONE_POLICY_LABELS,
  RED_ZONE_SEVERITY_LABELS,
  type CommunityDangerClusterDto,
  type RedZoneSnapshotItem,
} from '@/core/safety/redZones/redZones.interface';

export type SelectedMapRedZone =
  | { kind: 'official'; zone: RedZoneSnapshotItem; updatedAt?: string }
  | { kind: 'community'; cluster: CommunityDangerClusterDto };

interface RedZoneInfoModalProps {
  visible: boolean;
  selection: SelectedMapRedZone | null;
  onClose: () => void;
  onReportPress?: () => void;
  canReportRecentTrip?: boolean;
}

function formatDateTimeEs(iso?: string | null): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleString('es-AR', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export const RedZoneInfoModal: React.FC<RedZoneInfoModalProps> = ({
  visible,
  selection,
  onClose,
  onReportPress,
  canReportRecentTrip = false,
}) => {
  if (!selection) return null;

  const isOfficial = selection.kind === 'official';
  const title = isOfficial
    ? selection.zone.name
    : DANGER_CATEGORY_META[selection.cluster.dominantCategory].label;

  const badgeLabel = isOfficial
    ? `ZONA OFICIAL · ${RED_ZONE_SEVERITY_LABELS[selection.zone.severity].toUpperCase()}`
    : `ALERTA COMUNITARIA · ${selection.cluster.reportCount} ${
        selection.cluster.reportCount === 1 ? 'REPORTE' : 'REPORTES'
      }`;

  const accentColor = isOfficial ? '#EF4444' : '#F59E0B';
  const badgeBgClass = isOfficial
    ? 'bg-danger/15 border-danger/40'
    : 'bg-warning/15 border-warning/40';
  const badgeTextClass = isOfficial ? 'text-danger' : 'text-warning';

  const description = isOfficial
    ? selection.zone.description
    : selection.cluster.latestComment;

  const lastUpdatedLabel = isOfficial
    ? formatDateTimeEs(selection.updatedAt)
    : formatDateTimeEs(selection.cluster.lastReportedAt);

  const expiresLabel = isOfficial
    ? formatDateTimeEs(selection.zone.expiresAt)
    : formatDateTimeEs(selection.cluster.expiresAt);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View className="flex-1 justify-end bg-black/55">
        <Pressable
          className="flex-1"
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Cerrar detalle de zona roja"
        />

        <View className="bg-[#16151B] rounded-t-[28px] border-t border-white/10 px-5 pt-3 pb-8">
          <View className="w-10 h-1 rounded-full bg-white/20 self-center mb-4" />

          <View className="flex-row items-center justify-between mb-3">
            <View
              className={`flex-row items-center gap-1.5 px-3 py-1 rounded-full border ${badgeBgClass}`}
            >
              <Ionicons
                name={isOfficial ? 'shield-half' : 'warning'}
                size={13}
                color={accentColor}
              />
              <Text
                className={`font-montserrat-bold text-[10px] tracking-[0.8px] ${badgeTextClass}`}
              >
                {badgeLabel}
              </Text>
            </View>

            <TouchableOpacity
              onPress={onClose}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel="Cerrar"
              className="w-9 h-9 rounded-full bg-field border border-charcoal items-center justify-center"
            >
              <Ionicons name="close" size={18} color={THEME_COLORS.platinum} />
            </TouchableOpacity>
          </View>

          <Text className="text-platinum font-display text-xl mb-1.5">
            {title}
          </Text>

          {isOfficial && (
            <Text className="text-ash font-montserrat-medium text-xs mb-3">
              {RED_ZONE_POLICY_LABELS[selection.zone.policy]}
              {selection.zone.activeTimeWindow
                ? ` · Horario ${String(selection.zone.activeTimeWindow.startHour).padStart(2, '0')}:00 a ${String(selection.zone.activeTimeWindow.endHour).padStart(2, '0')}:00`
                : ''}
            </Text>
          )}

          {!isOfficial && (
            <Text className="text-ash font-montserrat-medium text-xs mb-3">
              Radio estimado: {selection.cluster.radiusMeters} m · Reportado por conductores
            </Text>
          )}

          {description ? (
            <View className="rounded-2xl bg-field border border-charcoal px-4 py-3 mb-4">
              <Text className="text-platinum/90 font-montserrat text-xs leading-5">
                {description}
              </Text>
            </View>
          ) : null}

          <View className="flex-row items-center justify-between py-2.5 border-t border-white/10 mb-4">
            <Text className="text-ash font-montserrat text-xs">
              {lastUpdatedLabel ? `Actualizada: ${lastUpdatedLabel}` : 'Zona activa'}
            </Text>
            {expiresLabel ? (
              <Text className="text-ash font-montserrat text-xs">
                Vence: {expiresLabel}
              </Text>
            ) : null}
          </View>

          <View className="flex-row gap-3">
            {canReportRecentTrip && onReportPress ? (
              <TouchableOpacity
                onPress={() => {
                  void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  onClose();
                  onReportPress();
                }}
                activeOpacity={0.85}
                accessibilityRole="button"
                accessibilityLabel="Reportar zona peligrosa"
                className="flex-1 h-12 rounded-full bg-danger/15 border border-danger/40 items-center justify-center flex-row gap-2"
              >
                <Ionicons name="alert-circle-outline" size={17} color="#EF4444" />
                <Text className="text-danger font-montserrat-bold text-xs">
                  Reportar incidente
                </Text>
              </TouchableOpacity>
            ) : null}

            <TouchableOpacity
              onPress={onClose}
              activeOpacity={0.85}
              accessibilityRole="button"
              accessibilityLabel="Entendido"
              className="flex-1 h-12 rounded-full bg-field border border-charcoal items-center justify-center"
            >
              <Text className="text-platinum font-montserrat-bold text-sm">
                Entendido
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};
