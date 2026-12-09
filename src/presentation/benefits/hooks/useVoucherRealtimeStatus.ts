import { useEffect, useRef, useState } from 'react';
import { AppState, type AppStateStatus } from 'react-native';
import { socket } from '@/core/socket/socket';
import type { VoucherRedeemedSocketPayload } from '@/core/benefits/interface/benefits.interface';

interface UseVoucherRealtimeStatusOptions {
  enabled: boolean;
  onVoucherRedeemed: (payload: VoucherRedeemedSocketPayload) => void;
  onSyncNeeded?: () => void;
}

interface UseVoucherRealtimeStatusReturn {
  isSocketConnected: boolean;
}

/**
 * Listens for real-time `voucher:redeemed` events on the shared application socket.
 * Does NOT force `socket.connect()` so offline drivers are never accidentally transitioned
 * to ONLINE availability by the backend's connection handler.
 */
export const useVoucherRealtimeStatus = ({
  enabled,
  onVoucherRedeemed,
  onSyncNeeded,
}: UseVoucherRealtimeStatusOptions): UseVoucherRealtimeStatusReturn => {
  const [isSocketConnected, setIsSocketConnected] = useState<boolean>(socket.connected);
  const onVoucherRedeemedRef = useRef(onVoucherRedeemed);
  const onSyncNeededRef = useRef(onSyncNeeded);

  useEffect(() => {
    onVoucherRedeemedRef.current = onVoucherRedeemed;
  }, [onVoucherRedeemed]);

  useEffect(() => {
    onSyncNeededRef.current = onSyncNeeded;
  }, [onSyncNeeded]);

  useEffect(() => {
    if (!enabled) return;

    const handleConnect = () => {
      setIsSocketConnected(true);
      onSyncNeededRef.current?.();
    };

    const handleDisconnect = () => {
      setIsSocketConnected(false);
    };

    const handleVoucherRedeemed = (payload: VoucherRedeemedSocketPayload) => {
      if (!payload || typeof payload.voucherId !== 'string') return;
      onVoucherRedeemedRef.current(payload);
    };

    socket.on('connect', handleConnect);
    socket.on('disconnect', handleDisconnect);
    socket.on('voucher:redeemed', handleVoucherRedeemed);

    const appStateSub = AppState.addEventListener('change', (nextState: AppStateStatus) => {
      if (nextState === 'active') {
        setIsSocketConnected(socket.connected);
        onSyncNeededRef.current?.();
      }
    });

    return () => {
      socket.off('connect', handleConnect);
      socket.off('disconnect', handleDisconnect);
      socket.off('voucher:redeemed', handleVoucherRedeemed);
      appStateSub.remove();
    };
  }, [enabled]);

  return { isSocketConnected };
};
