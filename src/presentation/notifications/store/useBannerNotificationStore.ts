import { create } from 'zustand';
import * as Haptics from 'expo-haptics';
import { useDriverSettingsStore } from '../../settings/store/useDriverSettingsStore';

export type BannerNotificationType =
  | 'success'
  | 'error'
  | 'warning'
  | 'info'
  | 'trip'
  | 'chat'
  | 'payment';

export interface BannerNotificationInput {
  type: BannerNotificationType;
  title: string;
  message?: string;
  /** Etiqueta superior corta (ej. "VIAJE ACEPTADO") para variantes ricas. */
  categoryLabel?: string;
  durationMs?: number;
  actionLabel?: string;
  onPress?: () => void;
  /** Silencia la háptica cuando el llamador ya disparó feedback táctil. */
  silentHaptics?: boolean;
}

export interface BannerNotificationItem extends BannerNotificationInput {
  id: string;
  durationMs: number;
}

export interface MicroToastItem {
  id: string;
  text: string;
  icon?: 'checkmark' | 'information-circle' | 'sparkles';
  durationMs: number;
}

export interface ProgressToastItem {
  label: string;
  stepText?: string;
  /** Valor entre 0 y 1 */
  progress: number;
}

interface BannerNotificationStoreState {
  current: BannerNotificationItem | null;
  queue: BannerNotificationItem[];
  microToast: MicroToastItem | null;
  progressToast: ProgressToastItem | null;
  modalHostCount: number;
  show: (input: BannerNotificationInput) => void;
  showMicroToast: (text: string, options?: { icon?: MicroToastItem['icon']; durationMs?: number }) => void;
  dismissMicroToast: () => void;
  showProgressToast: (item: ProgressToastItem) => void;
  hideProgressToast: () => void;
  dismissCurrent: () => void;
  clearAll: () => void;
  registerModalHost: () => void;
  unregisterModalHost: () => void;
}

let bannerSeq = 0;

function triggerHapticForType(type: BannerNotificationType): void {
  const { hapticFeedbackEnabled } = useDriverSettingsStore.getState();
  if (!hapticFeedbackEnabled) return;

  try {
    if (type === 'success' || type === 'payment') {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } else if (type === 'error') {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    } else if (type === 'warning') {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    } else {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
  } catch {
    // Haptics no disponibles en algunos dispositivos o simuladores
  }
}

export const useBannerNotificationStore = create<BannerNotificationStoreState>((set, get) => ({
  current: null,
  queue: [],
  microToast: null,
  progressToast: null,
  modalHostCount: 0,

  show: (input) => {
    const defaultDuration = input.type === 'error' || input.type === 'warning' ? 4600 : 3600;
    const item: BannerNotificationItem = {
      ...input,
      id: `banner-${Date.now()}-${++bannerSeq}`,
      durationMs: input.durationMs ?? defaultDuration,
    };

    const { current, queue } = get();
    const isDuplicate =
      (current && current.title === item.title && current.message === item.message) ||
      queue.some((q) => q.title === item.title && q.message === item.message);
    if (isDuplicate) {
      return;
    }

    if (!input.silentHaptics) {
      triggerHapticForType(item.type);
    }

    if (!current) {
      set({ current: item });
    } else {
      set({ queue: [...queue.slice(-3), item] });
    }
  },

  showMicroToast: (text, options) => {
    const item: MicroToastItem = {
      id: `micro-${Date.now()}-${++bannerSeq}`,
      text,
      icon: options?.icon ?? 'checkmark',
      durationMs: options?.durationMs ?? 2400,
    };
    const { hapticFeedbackEnabled } = useDriverSettingsStore.getState();
    if (hapticFeedbackEnabled) {
      void Haptics.selectionAsync().catch(() => {});
    }
    set({ microToast: item });
  },

  dismissMicroToast: () => {
    set({ microToast: null });
  },

  showProgressToast: (item) => {
    set({
      progressToast: {
        ...item,
        progress: Math.max(0, Math.min(1, item.progress)),
      },
    });
  },

  hideProgressToast: () => {
    set({ progressToast: null });
  },

  dismissCurrent: () => {
    const { queue } = get();
    if (queue.length > 0) {
      const [next, ...rest] = queue;
      set({ current: next, queue: rest });
    } else {
      set({ current: null });
    }
  },

  clearAll: () => {
    set({ current: null, queue: [], microToast: null, progressToast: null });
  },

  registerModalHost: () => {
    set((state) => ({ modalHostCount: state.modalHostCount + 1 }));
  },

  unregisterModalHost: () => {
    set((state) => ({ modalHostCount: Math.max(0, state.modalHostCount - 1) }));
  },
}));

/**
 * Muestra un banner flotante superior desde cualquier pantalla, hook o servicio.
 */
export function showBannerNotification(input: BannerNotificationInput): void {
  useBannerNotificationStore.getState().show(input);
}

/**
 * Muestra un micro-toast discreto inferior (ej. "✓ Ubicación compartida").
 */
export function showMicroToast(
  text: string,
  options?: { icon?: MicroToastItem['icon']; durationMs?: number }
): void {
  useBannerNotificationStore.getState().showMicroToast(text, options);
}

/**
 * Muestra o actualiza la barra de progreso inferior para operaciones multi-paso.
 */
export function showProgressToast(item: ProgressToastItem): void {
  useBannerNotificationStore.getState().showProgressToast(item);
}

export function hideProgressToast(): void {
  useBannerNotificationStore.getState().hideProgressToast();
}
