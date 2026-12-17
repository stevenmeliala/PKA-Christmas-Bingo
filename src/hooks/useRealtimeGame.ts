import { useEffect, useRef, useState } from 'react';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type { Game, GameResult, Signature, SignatureRequest } from '../types/domain';

export type ConnectionState = 'connecting' | 'connected' | 'reconnecting' | 'disconnected';

interface UseRealtimeGameOptions {
  gameId: string | undefined;
  playerId: string | undefined;
  enabled: boolean;
  onGameUpdate: (game: Game) => void;
  onIncomingRequest: (req: SignatureRequest, eventType: 'INSERT' | 'UPDATE') => void;
  onOutgoingRequestUpdate: (req: SignatureRequest) => void;
  onSignatureInsert: (sig: Signature) => void;
  onLeaderboardChange: (result: GameResult) => void;
  onReconnect: () => void;
}

export function useRealtimeGame({
  gameId,
  playerId,
  enabled,
  onGameUpdate,
  onIncomingRequest,
  onOutgoingRequestUpdate,
  onSignatureInsert,
  onLeaderboardChange,
  onReconnect,
}: UseRealtimeGameOptions) {
  const [connectionState, setConnectionState] = useState<ConnectionState>('connecting');
  const hasSubscribedOnceRef = useRef(false);

  const callbacksRef = useRef({
    onGameUpdate,
    onIncomingRequest,
    onOutgoingRequestUpdate,
    onSignatureInsert,
    onLeaderboardChange,
    onReconnect,
  });
  callbacksRef.current = {
    onGameUpdate,
    onIncomingRequest,
    onOutgoingRequestUpdate,
    onSignatureInsert,
    onLeaderboardChange,
    onReconnect,
  };

  useEffect(() => {
    if (!enabled || !gameId || !isSupabaseConfigured || !supabase) {
      return;
    }

    hasSubscribedOnceRef.current = false;
    setConnectionState('connecting');

    const channelName = `game:${gameId}:player:${playerId ?? 'anon'}`;
    const channel = supabase.channel(channelName);

    channel.on(
      'postgres_changes',
      {
        event: 'UPDATE',
        schema: 'public',
        table: 'games',
        filter: `id=eq.${gameId}`,
      },
      (payload) => {
        if (payload.new) {
          callbacksRef.current.onGameUpdate(payload.new as Game);
        }
      },
    );

    if (playerId) {
      channel.on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'signature_requests',
          filter: `signer_player_id=eq.${playerId}`,
        },
        (payload) => {
          if (
            (payload.eventType === 'INSERT' || payload.eventType === 'UPDATE') &&
            payload.new
          ) {
            callbacksRef.current.onIncomingRequest(
              payload.new as SignatureRequest,
              payload.eventType,
            );
          }
        },
      );

      channel.on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'signature_requests',
          filter: `owner_player_id=eq.${playerId}`,
        },
        (payload) => {
          if (payload.new) {
            callbacksRef.current.onOutgoingRequestUpdate(
              payload.new as SignatureRequest,
            );
          }
        },
      );

      channel.on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'signatures',
          filter: `owner_player_id=eq.${playerId}`,
        },
        (payload) => {
          if (payload.new) {
            callbacksRef.current.onSignatureInsert(payload.new as Signature);
          }
        },
      );
    }

    channel.on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'game_results',
        filter: `game_id=eq.${gameId}`,
      },
      (payload) => {
        if (payload.new) {
          callbacksRef.current.onLeaderboardChange(payload.new as GameResult);
        }
      },
    );

    channel.subscribe((status) => {
      if (status === 'SUBSCRIBED') {
        setConnectionState('connected');
        if (hasSubscribedOnceRef.current) {
          callbacksRef.current.onReconnect();
        }
        hasSubscribedOnceRef.current = true;
      } else if (status === 'TIMED_OUT' || status === 'CHANNEL_ERROR') {
        setConnectionState('reconnecting');
      } else if (status === 'CLOSED') {
        setConnectionState('disconnected');
      }
    });

    const handleOnline = () => {
      setConnectionState('reconnecting');
      callbacksRef.current.onReconnect();
    };
    const handleOffline = () => {
      setConnectionState('disconnected');
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      void supabase?.removeChannel(channel);
    };
  }, [enabled, gameId, playerId]);

  return { connectionState };
}
