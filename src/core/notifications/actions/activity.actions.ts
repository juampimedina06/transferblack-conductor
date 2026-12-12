import { transferApi } from '../../api/transferApi';
import {
  ActivityFilterTab,
  ActivityNotificationItem,
  ActivityNotificationsResponse,
} from '../interface/activity.interface';

export async function fetchActivityNotifications(
  category: ActivityFilterTab = 'all',
  limit = 30
): Promise<{ items: ActivityNotificationItem[]; unreadCount: number } | null> {
  try {
    const response = await transferApi.get<ActivityNotificationsResponse>('/notifications', {
      params: { category, limit },
    });
    const data = response.data?.data;
    if (!data || !Array.isArray(data.items)) {
      return null;
    }
    return {
      items: data.items,
      unreadCount: typeof data.unreadCount === 'number' ? data.unreadCount : 0,
    };
  } catch (error: unknown) {
    const status = (error as { response?: { status?: number } })?.response?.status;
    // Tolerante a 404/501 mientras el backend despliega la tabla app.notifications
    if (status === 404 || status === 501) {
      return null;
    }
    throw error;
  }
}

export async function markActivityNotificationRead(notificationId: string): Promise<void> {
  try {
    await transferApi.patch(`/notifications/${notificationId}/read`);
  } catch {
    // Best-effort: el estado local ya se actualizó de forma optimista
  }
}

export async function markAllActivityNotificationsRead(): Promise<void> {
  try {
    await transferApi.post('/notifications/read-all');
  } catch {
    // Best-effort: el estado local ya se actualizó de forma optimista
  }
}
