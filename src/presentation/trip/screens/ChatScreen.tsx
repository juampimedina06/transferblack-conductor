import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  StatusBar,
  Alert,
  View,
  Text,
  TouchableOpacity,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuthStore } from '@/presentation/auth/store/useAuthStore';
import { useDriverTripStore } from '@/presentation/trip/store/useDriverTripStore';
import { useChatMessages } from '@/hooks/chat/useChatMessages';
import { useSendMessage } from '@/hooks/chat/useSendMessage';
import { useReadMessages } from '@/hooks/chat/useReadMessages';
import { useChatSocket } from '@/hooks/chat/useChatSocket';
import {
  mapSocketMessageToDomain,
  ChatBlockedReason,
  getChatBlockedReason,
} from '@/core/chat/mapper/chat.mapper';
import {
  SocketMessageCreatedPayload,
  SocketMessageReadPayload,
  ChatMessage,
} from '@/core/chat/interface/chat.interface';
import type { Trip } from '@/core/trip/interface/trip.interface';
import { ChatHeader } from '../components/ChatHeader';
import { ChatMessageList } from '../components/ChatMessageList';
import { ChatInput } from '../components/ChatInput';
import { ChatQuickReplies } from '../components/ChatQuickReplies';

interface ChatViewProps {
  trip: Trip;
  driverUserId: string;
}

// Every chat hook lives in this component. It only mounts once a trip and a user
// both exist, so each hook below is called unconditionally on every render.
const ChatView: React.FC<ChatViewProps> = ({ trip, driverUserId }) => {
  const tripId = trip.id;
  const tripStatus = trip.status;
  const isTripInProgress = tripStatus === 'in_progress';

  // Derived blocked reason with 24-hour post-trip grace window
  const [chatClosed, setChatClosed] = useState(false);
  const blockedReason: ChatBlockedReason = getChatBlockedReason(trip, chatClosed);

  // ── React Query hooks ───────────────────────────────────────────────────────
  const {
    messages,
    isLoading,
    isError,
    isFetchingNextPage,
    hasNextPage,
    fetchNextPage,
    catchUp,
    upsertMessage,
    applyReadReceiptToCache,
  } = useChatMessages(tripId);

  // ── Read messages ───────────────────────────────────────────────────────────
  const { markRead } = useReadMessages({
    tripId,
    driverUserId,
    isTripInProgress,
    messages,
    applyReadReceiptToCache,
  });

  // Mark read when messages change and screen is active
  useEffect(() => {
    markRead();
  }, [messages, markRead]);

  // ── Socket callbacks ────────────────────────────────────────────────────────
  const onMessageCreated = useCallback(
    (payload: SocketMessageCreatedPayload) => {
      const msg = mapSocketMessageToDomain(payload);
      upsertMessage(msg);

      // During in_progress: no toast, no scroll, no markRead
      if (!isTripInProgress) {
        markRead();
      }
    },
    [isTripInProgress, upsertMessage, markRead],
  );

  const onMessageRead = useCallback(
    (payload: SocketMessageReadPayload) => {
      applyReadReceiptToCache(payload.up_to_message_id, payload.read_at, driverUserId);
    },
    [applyReadReceiptToCache, driverUserId],
  );

  const { isConnected } = useChatSocket({
    tripId,
    onMessageCreated,
    onMessageRead,
    onReconnect: catchUp,
  });

  // ── Polling fallback when socket connection is disconnected ────────────────
  const catchUpRef = useRef(catchUp);
  useEffect(() => {
    catchUpRef.current = catchUp;
  }, [catchUp]);

  useEffect(() => {
    if (isConnected) return;

    const interval = setInterval(() => {
      void catchUpRef.current();
    }, 8000);

    return () => clearInterval(interval);
  }, [isConnected]);

  // ── Send ────────────────────────────────────────────────────────────────────
  const { sendMessage, retryMessage } = useSendMessage({
    tripId,
    driverUserId,
    isTripInProgress,
    upsertMessage,
    onChatClosed: () => setChatClosed(true),
    onForbidden: () => {
      Alert.alert('Sin acceso', 'No tenés permiso para enviar mensajes en este viaje.', [
        { text: 'Volver', onPress: () => router.back() },
      ]);
    },
    onError: (text) => {
      Alert.alert('No se pudo enviar', text);
    },
  });

  const handleRetry = useCallback(
    (msg: ChatMessage) => retryMessage(msg),
    [retryMessage],
  );

  const handleSend = useCallback(
    (text: string) => sendMessage(text),
    [sendMessage],
  );

  const handleLoadMore = useCallback(() => {
    fetchNextPage();
  }, [fetchNextPage]);

  return (
    <SafeAreaView className="flex-1 bg-[#0A0A0C]" edges={['top', 'bottom']}>
      <StatusBar barStyle="light-content" />

      <ChatHeader trip={trip} />

      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={0}
      >
        {isError && messages.length === 0 ? (
          <View className="flex-1 items-center justify-center px-6">
            <View className="w-12 h-12 rounded-full bg-red-950/60 border border-red-500/30 items-center justify-center mb-3">
              <Ionicons name="alert-circle-outline" size={28} color="#EF4444" />
            </View>
            <Text className="text-white font-montserrat-bold text-sm mb-1 text-center">
              No se pudieron cargar los mensajes
            </Text>
            <Text className="text-zinc-400 font-montserrat text-xs text-center mb-4">
              Verificá tu conexión a internet e intentá nuevamente.
            </Text>
            <TouchableOpacity
              onPress={() => catchUp()}
              accessibilityRole="button"
              accessibilityLabel="Reintentar carga de mensajes"
              className="bg-zinc-800 border border-zinc-700 px-5 py-2.5 rounded-xl"
            >
              <Text className="text-white font-montserrat-semibold text-xs">Reintentar</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <ChatMessageList
            messages={messages}
            driverUserId={driverUserId}
            isLoading={isLoading}
            isFetchingNextPage={isFetchingNextPage}
            hasNextPage={!!hasNextPage}
            onLoadMore={handleLoadMore}
            onRetry={handleRetry}
          />
        )}

        <ChatQuickReplies
          disabled={blockedReason !== null}
          onSelect={handleSend}
        />

        <ChatInput
          blockedReason={blockedReason}
          onSend={handleSend}
        />
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

export const ChatScreen: React.FC = () => {
  const user = useAuthStore((s) => s.user);
  const activeTrip = useDriverTripStore((s) => s.activeTrip);

  // Guard: should not be here without an active trip
  useEffect(() => {
    if (!activeTrip) {
      router.replace('/(home)' as any);
    }
  }, [activeTrip]);

  if (!activeTrip || !user) return null;

  return <ChatView trip={activeTrip} driverUserId={user.id} />;
};
