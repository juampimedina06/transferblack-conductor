import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  ActivityCategory,
  ActivityNotificationItem,
  ActivityNotificationMetadata,
} from '../../../core/notifications/interface/activity.interface';
import {
  fetchActivityNotifications,
  markActivityNotificationRead,
  markAllActivityNotificationsRead,
} from '../../../core/notifications/actions/activity.actions';

const STORAGE_KEY = '@transferblack:activity_feed_v1';
const MAX_LOCAL_ITEMS = 60;

interface PushLocalActivityInput {
  id?: string;
  category: ActivityCategory;
  type: string;
  title: string;
  body: string;
  metadata?: ActivityNotificationMetadata | null;
  createdAt?: string;
}

interface ActivityFeedState {
  items: ActivityNotificationItem[];
  unreadCount: number;
  nextCursor: string | null;
  isHydrated: boolean;
  isLoading: boolean;
  isLoadingMore: boolean;
  hydrate: () => Promise<void>;
  syncFromBackend: () => Promise<void>;
  loadMore: () => Promise<void>;
  pushLocalActivity: (input: PushLocalActivityInput) => void;
  markAsRead: (id: string) => void;
  markAllAsRead: () => void;
  clear: () => Promise<void>;
}

const computeUnreadCount = (items: ActivityNotificationItem[]): number =>
  items.reduce((acc, item) => (item.readAt ? acc : acc + 1), 0);

const persistItems = (items: ActivityNotificationItem[]): void => {
  void AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(items.slice(0, MAX_LOCAL_ITEMS))).catch(
    () => {}
  );
};

export const useActivityFeedStore = create<ActivityFeedState>((set, get) => ({
  items: [],
  unreadCount: 0,
  nextCursor: null,
  isHydrated: false,
  isLoading: false,
  isLoadingMore: false,

  hydrate: async () => {
    if (get().isHydrated) return;
    try {
      const raw = await AsyncStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as ActivityNotificationItem[];
        if (Array.isArray(parsed)) {
          set({
            items: parsed,
            unreadCount: computeUnreadCount(parsed),
            isHydrated: true,
          });
          return;
        }
      }
      set({ isHydrated: true });
    } catch {
      set({ isHydrated: true });
    }
  },

  syncFromBackend: async () => {
    set({ isLoading: true });
    try {
      const remote = await fetchActivityNotifications('all', 40);
      if (remote) {
        const existingMap = new Map(get().items.map((item) => [item.id, item]));
        const remoteIds = new Set(remote.items.map((item) => item.id));
        const localOnly = get().items.filter(
          (item) => item.id.startsWith('local-') && !remoteIds.has(item.id)
        );

        const merged = [
          ...remote.items.map((item) => {
            const localCopy = existingMap.get(item.id);
            return {
              ...item,
              readAt: item.readAt ?? localCopy?.readAt ?? null,
            };
          }),
          ...localOnly,
        ]
          .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
          .slice(0, MAX_LOCAL_ITEMS);

        persistItems(merged);
        set({
          items: merged,
          unreadCount: computeUnreadCount(merged),
          nextCursor: remote.nextCursor,
        });
      }
    } catch {
      // Mantiene los items locales en caso de error de red
    } finally {
      set({ isLoading: false });
    }
  },

  loadMore: async () => {
    const { nextCursor, isLoadingMore, isLoading, items } = get();
    if (!nextCursor || isLoadingMore || isLoading) return;

    set({ isLoadingMore: true });
    try {
      const remote = await fetchActivityNotifications('all', 30, nextCursor);
      if (remote && remote.items.length > 0) {
        const existingIds = new Set(items.map((item) => item.id));
        const appended = [
          ...items,
          ...remote.items.filter((item) => !existingIds.has(item.id)),
        ];
        set({
          items: appended,
          unreadCount: computeUnreadCount(appended),
          nextCursor: remote.nextCursor,
        });
      } else {
        set({ nextCursor: null });
      }
    } catch {
      // No interrumpir scroll si falla la paginación
    } finally {
      set({ isLoadingMore: false });
    }
  },

  pushLocalActivity: (input) => {
    const id = input.id ?? `local-${input.type}-${Date.now()}`;
    const existing = get().items;
    if (existing.some((item) => item.id === id)) {
      return;
    }

    const nextItem: ActivityNotificationItem = {
      id,
      category: input.category,
      type: input.type,
      title: input.title,
      body: input.body,
      metadata: input.metadata ?? null,
      readAt: null,
      createdAt: input.createdAt ?? new Date().toISOString(),
    };

    const nextItems = [nextItem, ...existing].slice(0, MAX_LOCAL_ITEMS);
    persistItems(nextItems);
    set({
      items: nextItems,
      unreadCount: computeUnreadCount(nextItems),
    });
  },

  markAsRead: (id) => {
    const nowIso = new Date().toISOString();
    const nextItems = get().items.map((item) =>
      item.id === id && !item.readAt ? { ...item, readAt: nowIso } : item
    );
    persistItems(nextItems);
    set({
      items: nextItems,
      unreadCount: computeUnreadCount(nextItems),
    });

    if (!id.startsWith('local-') && !id.startsWith('doc-live-')) {
      void markActivityNotificationRead(id);
    }
  },

  markAllAsRead: () => {
    const nowIso = new Date().toISOString();
    const nextItems = get().items.map((item) =>
      item.readAt ? item : { ...item, readAt: nowIso }
    );
    persistItems(nextItems);
    set({
      items: nextItems,
      unreadCount: 0,
    });
    void markAllActivityNotificationsRead();
  },

  clear: async () => {
    await AsyncStorage.removeItem(STORAGE_KEY).catch(() => {});
    set({ items: [], unreadCount: 0 });
  },
}));
