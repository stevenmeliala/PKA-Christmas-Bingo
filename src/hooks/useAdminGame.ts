import { useCallback, useEffect, useRef, useState } from 'react';
import {
  getAdminGame,
  getAdminGameQuestions,
  getAdminGameRoster,
} from '../features/admin/adminService';
import { getGameLeaderboard } from '../features/leaderboard/leaderboardService';
import { getErrorMessage } from '../lib/errors';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type {
  Game,
  LeaderboardEntry,
  Question,
  RosterPlayer,
} from '../types/domain';
import type { ConnectionState } from './useRealtimeGame';

export function useAdminGame(gameId: string | undefined) {
  const [game, setGame] = useState<Game | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [roster, setRoster] = useState<RosterPlayer[]>([]);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [totalQualifiers, setTotalQualifiers] = useState(0);
  const [loading, setLoading] = useState(Boolean(gameId && isSupabaseConfigured));
  const [error, setError] = useState<string | null>(null);
  const [connectionState, setConnectionState] = useState<ConnectionState>('connecting');

  const debounceRef = useRef<number | null>(null);

  const refreshRosterAndLeaderboard = useCallback(async () => {
    if (!gameId || !isSupabaseConfigured) return;
    try {
      const [nextRoster, lb] = await Promise.all([
        getAdminGameRoster(gameId),
        getGameLeaderboard(gameId),
      ]);
      setRoster(nextRoster);
      setLeaderboard(lb.entries ?? []);
      setTotalQualifiers(lb.total_qualifiers ?? 0);
    } catch {
      // Surface primary errors on full load
    }
  }, [gameId]);

  const scheduleRosterRefresh = useCallback(() => {
    if (debounceRef.current !== null) {
      window.clearTimeout(debounceRef.current);
    }
    debounceRef.current = window.setTimeout(() => {
      debounceRef.current = null;
      void refreshRosterAndLeaderboard();
    }, 350);
  }, [refreshRosterAndLeaderboard]);

  const refreshAll = useCallback(async () => {
    if (!gameId || !isSupabaseConfigured) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const [g, qs, r, lb] = await Promise.all([
        getAdminGame(gameId),
        getAdminGameQuestions(gameId),
        getAdminGameRoster(gameId),
        getGameLeaderboard(gameId),
      ]);
      setGame(g);
      setQuestions(qs);
      setRoster(r);
      setLeaderboard(lb.entries ?? []);
      setTotalQualifiers(lb.total_qualifiers ?? 0);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [gameId]);

  useEffect(() => {
    void refreshAll();
  }, [refreshAll]);

  useEffect(() => {
    if (!gameId || !isSupabaseConfigured || !supabase) {
      return;
    }

    let hasSubscribedOnce = false;
    setConnectionState('connecting');
    const channel = supabase.channel(`admin:game:${gameId}`);

    channel
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'games', filter: `id=eq.${gameId}` },
        (payload) => {
          if (payload.new) {
            setGame(payload.new as Game);
          }
        },
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'players', filter: `game_id=eq.${gameId}` },
        () => scheduleRosterRefresh(),
      )
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'signatures', filter: `game_id=eq.${gameId}` },
        () => scheduleRosterRefresh(),
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'game_results', filter: `game_id=eq.${gameId}` },
        () => scheduleRosterRefresh(),
      )
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          setConnectionState('connected');
          if (hasSubscribedOnce) {
            void refreshRosterAndLeaderboard();
          }
          hasSubscribedOnce = true;
        } else if (status === 'TIMED_OUT' || status === 'CHANNEL_ERROR') {
          setConnectionState('reconnecting');
        } else if (status === 'CLOSED') {
          setConnectionState('disconnected');
        }
      });

    const handleOnline = () => {
      setConnectionState('reconnecting');
      void refreshAll();
    };
    const handleOffline = () => {
      setConnectionState('disconnected');
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      if (debounceRef.current !== null) {
        window.clearTimeout(debounceRef.current);
      }
      void supabase?.removeChannel(channel);
    };
  }, [gameId, scheduleRosterRefresh, refreshRosterAndLeaderboard, refreshAll]);

  return {
    game,
    setGame,
    questions,
    setQuestions,
    roster,
    setRoster,
    leaderboard,
    setLeaderboard,
    totalQualifiers,
    loading,
    error,
    connectionState,
    refreshAll,
    refreshRosterAndLeaderboard,
  };
}
