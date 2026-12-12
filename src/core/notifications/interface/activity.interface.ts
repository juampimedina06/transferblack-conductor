export type ActivityCategory =
  | 'trips'
  | 'payments'
  | 'documents'
  | 'ratings'
  | 'safety'
  | 'system';

export type ActivityFilterTab = 'all' | 'trips' | 'payments' | 'documents';

export interface ActivityNotificationMetadata {
  tripId?: string | null;
  scheduledTripId?: string | null;
  passengerName?: string | null;
  pickupAddress?: string | null;
  dropoffAddress?: string | null;
  scheduledAt?: string | null;
  etaBadge?: string | null;
  rating?: number | null;
  amount?: number | null;
  currency?: string | null;
  payoutId?: string | null;
  documentId?: string | null;
  documentType?: string | null;
  documentLabel?: string | null;
  expiresAt?: string | null;
  daysRemaining?: number | null;
}

export interface ActivityNotificationItem {
  id: string;
  category: ActivityCategory;
  type: string;
  title: string;
  body: string;
  metadata?: ActivityNotificationMetadata | null;
  readAt: string | null;
  createdAt: string;
}

export interface ActivityNotificationsResponse {
  status: string;
  data: {
    items: ActivityNotificationItem[];
    unreadCount: number;
    nextCursor: string | null;
  };
}
