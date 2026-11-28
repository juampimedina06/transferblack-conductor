import { transferApi } from '@/core/api/transferApi';
import {
  ApiChatMessage,
  ApiGetMessagesResponse,
  ChatMessage,
  GetMessagesResponse,
  SendMessagePayload,
  ReadMessagePayload,
} from '../interface/chat.interface';
import { mapApiMessageToDomain, mapGetMessagesResponse } from '../mapper/chat.mapper';

export class ChatService {
  /**
   * Fetch paginated messages for a trip.
   * `before` and `after` are mutually exclusive — never pass both.
   */
  static async getMessages(
    tripId: string,
    options: {
      limit?: number;
      before?: string | null;
      after?: string | null;
    } = {},
  ): Promise<GetMessagesResponse> {
    const { limit = 30, before, after } = options;
    const params: Record<string, string | number> = { limit };
    if (before) params.before = before;
    if (after) params.after = after;

    const response = await transferApi.get<ApiGetMessagesResponse>(
      `/trips/${tripId}/messages`,
      { params },
    );
    return mapGetMessagesResponse(response.data);
  }

  /**
   * Send a message. Idempotent on `client_message_id`.
   * Returns 201 (created) or 200 (already existed) with the persisted message.
   */
  static async sendMessage(
    tripId: string,
    payload: SendMessagePayload,
  ): Promise<ChatMessage | null> {
    const response = await transferApi.post<ApiChatMessage | { data?: ApiChatMessage } | null>(
      `/trips/${tripId}/messages`,
      payload,
    );
    const body = response.data;
    const rawMessage =
      body && typeof body === 'object' && 'data' in body && body.data
        ? body.data
        : body;

    if (!rawMessage || typeof rawMessage !== 'object' || !('id' in rawMessage) || !rawMessage.id) {
      return null;
    }

    return mapApiMessageToDomain(rawMessage);
  }

  /**
   * Mark messages up to `up_to_message_id` as read.
   * Must be the id of the last message from the OTHER participant that the driver saw.
   */
  static async readMessages(tripId: string, payload: ReadMessagePayload): Promise<void> {
    await transferApi.post(`/trips/${tripId}/messages/read`, payload);
  }
}
