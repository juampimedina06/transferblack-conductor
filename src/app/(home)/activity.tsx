import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  FlatList,
  RefreshControl,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { router, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useQueryClient } from '@tanstack/react-query';
import { THEME_COLORS } from '@/core/constants/theme';
import { DRIVER_VEHICLES_QUERY_KEY } from '@/presentation/vehicle/hooks/useDriverVehicles';
import {
  ActivityFilterTab,
  ActivityNotificationItem,
} from '@/core/notifications/interface/activity.interface';
import { formatShortArDate } from '@/core/driver/utils/documentCompliance.utils';
import { useActivityFeedStore } from '@/presentation/notifications/store/useActivityFeedStore';
import { useDriverStatusStore } from '@/presentation/driver/store/useDriverStatusStore';
import { ActivityCard } from '@/presentation/notifications/components/ActivityCard';
import { AmbientGlow } from '@/presentation/components/ui/AmbientGlow';
import { CircleIconButton } from '@/presentation/components/ui/CircleIconButton';
import { SkeletonBox } from '@/presentation/components/ui/SkeletonBox';
import { DriverDocumentsModal } from '@/presentation/components/compliance/DriverDocumentsModal';

const FILTER_TABS: { key: ActivityFilterTab; label: string }[] = [
  { key: 'all', label: 'Todas' },
  { key: 'trips', label: 'Viajes' },
  { key: 'payments', label: 'Pagos' },
  { key: 'documents', label: 'Documentos' },
];

const DOC_FRIENDLY_TITLES: Record<string, string> = {
  dni: 'Tu DNI vence pronto',
  license_d1: 'Tu licencia vence pronto',
  driver_license: 'Tu licencia vence pronto',
  insurance_policy: 'Tu póliza vence pronto',
  criminal_record_national: 'Tus antecedentes nacionales vencen pronto',
  criminal_record_provincial: 'Tus antecedentes provinciales vencen pronto',
  sex_offenses_registry: 'Tu constancia RDIS vence pronto',
  itv: 'Tu ITV vence pronto',
};

const DOC_SUBTITLES: Record<string, string> = {
  dni: 'DNI',
  license_d1: 'Clase D1',
  driver_license: 'Clase D1',
  insurance_policy: 'Póliza automotor',
  criminal_record_national: 'RNR',
  criminal_record_provincial: 'Policía Cba',
  sex_offenses_registry: 'RDIS',
  itv: 'ITV / RTO',
};

export default function ActivityScreen() {
  const queryClient = useQueryClient();
  const items = useActivityFeedStore((state) => state.items);
  const isLoading = useActivityFeedStore((state) => state.isLoading);
  const isLoadingMore = useActivityFeedStore((state) => state.isLoadingMore);
  const hydrate = useActivityFeedStore((state) => state.hydrate);
  const syncFromBackend = useActivityFeedStore((state) => state.syncFromBackend);
  const loadMore = useActivityFeedStore((state) => state.loadMore);
  const markAsRead = useActivityFeedStore((state) => state.markAsRead);
  const markAllAsRead = useActivityFeedStore((state) => state.markAllAsRead);

  const driverDocuments = useDriverStatusStore((state) => state.documents);
  const fetchDocuments = useDriverStatusStore((state) => state.fetchDocuments);

  const [activeTab, setActiveTab] = useState<ActivityFilterTab>('all');
  const [refreshing, setRefreshing] = useState(false);
  const [isDocsModalOpen, setIsDocsModalOpen] = useState(false);
  const [selectedDocType, setSelectedDocType] = useState<string | null>(null);

  useEffect(() => {
    void hydrate().then(() => syncFromBackend());
    void fetchDocuments();
  }, [fetchDocuments, hydrate, syncFromBackend]);

  useFocusEffect(
    useCallback(() => {
      void syncFromBackend();
    }, [syncFromBackend])
  );

  // Sintetiza tarjetas vivas de documentos por vencer / vencidos si no están ya en el feed
  const combinedItems = useMemo<ActivityNotificationItem[]>(() => {
    const existingDocTypes = new Set(
      items
        .filter((i) => i.category === 'documents' && i.metadata?.documentType)
        .map((i) => i.metadata?.documentType)
    );

    const liveDocItems: ActivityNotificationItem[] = driverDocuments
      .filter(
        (doc) =>
          (doc.status === 'expiring_soon' ||
            doc.status === 'grace_period' ||
            doc.status === 'expired' ||
            doc.status === 'rejected') &&
          !existingDocTypes.has(doc.documentType)
      )
      .map((doc) => {
        const expText = formatShortArDate(doc.expiresAt);
        const shortLabel = DOC_SUBTITLES[doc.documentType] || doc.documentType;
        const isExpired = doc.status === 'expired';
        const isRejected = doc.status === 'rejected';
        const title = isRejected
          ? `${shortLabel} rechazado`
          : isExpired
            ? `${shortLabel} vencido`
            : DOC_FRIENDLY_TITLES[doc.documentType] || `${shortLabel} vence pronto`;

        const body = isRejected
          ? doc.rejectionReason || 'Tocá Renovar para subir una nueva foto.'
          : expText
            ? `${shortLabel} · vence el ${expText}`
            : `${shortLabel} requiere renovación`;

        return {
          id: `doc-live-${doc.id}`,
          category: 'documents',
          type: isExpired ? 'docs:expired' : 'docs:expiring',
          title,
          body,
          metadata: {
            documentId: doc.id,
            documentType: doc.documentType,
            documentLabel: shortLabel,
            expiresAt: doc.expiresAt ?? null,
            daysRemaining: doc.daysRemaining ?? doc.daysUntilExpiry ?? 0,
          },
          readAt: null,
          createdAt: new Date().toISOString(),
        };
      });

    return [...items, ...liveDocItems];
  }, [driverDocuments, items]);

  const filteredItems = useMemo(() => {
    if (activeTab === 'all') return combinedItems;
    if (activeTab === 'trips') {
      return combinedItems.filter(
        (item) => item.category === 'trips' || item.category === 'ratings'
      );
    }
    return combinedItems.filter((item) => item.category === activeTab);
  }, [activeTab, combinedItems]);

  const totalUnread = useMemo(
    () => combinedItems.reduce((acc, item) => (item.readAt ? acc : acc + 1), 0),
    [combinedItems]
  );

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    await Promise.all([syncFromBackend(), fetchDocuments()]);
    setRefreshing(false);
  }, [fetchDocuments, syncFromBackend]);

  const handleItemAction = useCallback(
    (item: ActivityNotificationItem) => {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      markAsRead(item.id);

      if (
        item.type === 'vehicle_change_approved' ||
        item.type === 'vehicle_change_rejected'
      ) {
        void queryClient.invalidateQueries({ queryKey: ['driver', 'me'] });
        void queryClient.invalidateQueries({ queryKey: DRIVER_VEHICLES_QUERY_KEY });
        router.push(
          (item.type === 'vehicle_change_rejected'
            ? '/(home)/profile/change-vehicle?mode=retry'
            : '/(home)/profile') as any
        );
        return;
      }

      if (item.category === 'documents') {
        setSelectedDocType(item.metadata?.documentType ?? null);
        setIsDocsModalOpen(true);
        return;
      }

      if (item.category === 'payments') {
        router.push('/(home)/wallet' as any);
        return;
      }

      if (item.category === 'trips') {
        if (item.metadata?.scheduledTripId || item.type.includes('scheduled')) {
          router.push('/(home)/scheduled-trips' as any);
        } else {
          router.back();
        }
      }
    },
    [markAsRead, queryClient]
  );

  return (
    <SafeAreaView edges={['top']} className="flex-1 bg-obsidian relative overflow-hidden">
      <StatusBar style="light" />
      <AmbientGlow position="top" height={320} opacity={0.12} />

      {/* Header exacto al mockup */}
      <View className="px-5 pt-3 pb-4 flex-row items-center justify-between">
        <View className="flex-row items-center flex-1 mr-3">
          <CircleIconButton
            onPress={() => router.back()}
            accessibilityLabel="Volver al inicio"
          />
          <View className="ml-3.5">
            <Text className="text-gold font-montserrat-bold text-[10px] uppercase tracking-[1.4px]">
              {totalUnread === 0
                ? 'AL DÍA'
                : `${totalUnread} ${totalUnread === 1 ? 'NUEVA' : 'NUEVAS'}`}
            </Text>
            <Text className="text-platinum font-display text-[26px] leading-7 tracking-tight">
              Actividad
            </Text>
          </View>
        </View>

        <TouchableOpacity
          activeOpacity={0.8}
          disabled={totalUnread === 0}
          onPress={() => {
            void Haptics.selectionAsync();
            markAllAsRead();
          }}
          className={`px-3.5 py-2 rounded-full border ${
            totalUnread > 0
              ? 'bg-[#1D1C24] border-white/15'
              : 'bg-[#141319] border-white/5 opacity-50'
          }`}
          accessibilityRole="button"
          accessibilityLabel="Marcar todas las notificaciones como leídas"
        >
          <Text className="text-platinum font-montserrat-semibold text-xs">
            Marcar leídas
          </Text>
        </TouchableOpacity>
      </View>

      {/* Filtros pill: Todas · Viajes · Pagos · Documentos */}
      <View className="px-5 mb-4 flex-row items-center gap-2">
        {FILTER_TABS.map((tab) => {
          const isActive = activeTab === tab.key;
          return (
            <TouchableOpacity
              key={tab.key}
              activeOpacity={0.85}
              onPress={() => {
                void Haptics.selectionAsync();
                setActiveTab(tab.key);
              }}
              className={`px-4 py-2 rounded-full border ${
                isActive
                  ? 'bg-[#DFBE73] border-[#DFBE73]'
                  : 'bg-[#17161E] border-white/10'
              }`}
              accessibilityRole="tab"
              accessibilityState={{ selected: isActive }}
              accessibilityLabel={`Filtrar actividad por ${tab.label}`}
            >
              <Text
                className={`text-xs ${
                  isActive
                    ? 'text-[#08080A] font-montserrat-bold'
                    : 'text-ash font-montserrat-semibold'
                }`}
              >
                {tab.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Feed */}
      {isLoading && combinedItems.length === 0 ? (
        <View className="px-5 gap-3.5">
          {[1, 2, 3].map((idx) => (
            <View
              key={idx}
              className="rounded-[24px] p-4 bg-[#15141C] border border-white/10"
            >
              <SkeletonBox className="h-3 w-24 rounded-md mb-3" />
              <SkeletonBox className="h-5 w-52 rounded-md mb-2" />
              <SkeletonBox className="h-3 w-40 rounded-md" />
            </View>
          ))}
        </View>
      ) : (
        <FlatList
          data={filteredItems}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 32, flexGrow: 1 }}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => void handleRefresh()}
              tintColor={THEME_COLORS.gold}
              colors={[THEME_COLORS.gold]}
            />
          }
          onEndReached={() => void loadMore()}
          onEndReachedThreshold={0.4}
          ListFooterComponent={
            isLoadingMore ? (
              <View className="py-3">
                <SkeletonBox className="h-16 w-full rounded-[22px]" />
              </View>
            ) : undefined
          }
          renderItem={({ item }) => (
            <ActivityCard
              item={item}
              onPress={handleItemAction}
              onActionPress={handleItemAction}
            />
          )}
          ListEmptyComponent={
            <View className="flex-1 items-center justify-center py-20 px-6">
              <View className="w-16 h-16 rounded-full bg-[#17161E] border border-white/10 items-center justify-center mb-4">
                <Ionicons name="notifications-off-outline" size={28} color={THEME_COLORS.ash} />
              </View>
              <Text className="text-platinum font-display text-lg text-center">
                Todo tranquilo por ahora
              </Text>
              <Text className="text-ash font-montserrat text-xs text-center leading-5 mt-1.5">
                Acá vas a ver tus viajes próximos, calificaciones, pagos acreditados y vencimientos de documentos.
              </Text>
            </View>
          }
        />
      )}

      <DriverDocumentsModal
        visible={isDocsModalOpen}
        initialSelectedDocType={selectedDocType}
        onClose={() => {
          setIsDocsModalOpen(false);
          setSelectedDocType(null);
        }}
      />
    </SafeAreaView>
  );
}
