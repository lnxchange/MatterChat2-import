import { useEffect, useMemo, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { subscribeToChanges } from '@/lib/realtime/realtimeManager';
import { queryKeys } from '@/lib/queryKeys';

// Realtime sync for dashboard-related resources.
// - Invalidates React Query caches for invitations and negotiations
// - Exposes a refreshToken you can pass to components that do manual fetching
export function useRealtimeSync(userId?: string, onStatsChange?: () => void) {
  const queryClient = useQueryClient();
  const [refreshToken, setRefreshToken] = useState(0);
  const cleanupRef = useRef<(() => void)[]>([]);

  const bump = () => setRefreshToken((x) => x + 1);

  // Stable callbacks
  const handleChange = useMemo(
    () => () => {
      if (!userId) return;
      // Invalidate caches
      queryClient.invalidateQueries({ queryKey: queryKeys.jobs.invitations(userId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.jobs.negotiations(userId) });
      // Also bump local token for non-query components
      bump();
      // And let parent update counters if desired
      onStatsChange?.();
    },
    [queryClient, userId, onStatsChange]
  );

  useEffect(() => {
    // Clean previous subscriptions
    cleanupRef.current.forEach((fn) => fn());
    cleanupRef.current = [];

    if (!userId) return;

    const subs = [
      // Job invitations via job_distributions
      subscribeToChanges({ table: 'job_distributions', events: ['INSERT', 'UPDATE', 'DELETE'], onPayload: handleChange }),
      // Negotiations via job_responses
      subscribeToChanges({ table: 'job_responses', events: ['INSERT', 'UPDATE', 'DELETE'], onPayload: handleChange }),
      // Optional: jobs updates (counts, etc.)
      subscribeToChanges({ table: 'jobs', events: ['INSERT', 'UPDATE', 'DELETE'], onPayload: handleChange }),
    ];

    cleanupRef.current = subs.map((s) => s.unsubscribe);

    return () => {
      cleanupRef.current.forEach((fn) => fn());
      cleanupRef.current = [];
    };
  }, [userId, handleChange]);

  return refreshToken;
}
