// Realtime manager - clean implementation
import { supabase } from "@/integrations/supabase/client";
import { RealtimePostgresChangesPayload } from "@supabase/supabase-js";

// Lightweight manager to subscribe to Postgres changes with cleanup
export type DbEvent = 'INSERT' | 'UPDATE' | 'DELETE' | '*';

interface SubscribeOptions {
  table: string;
  events?: DbEvent[];
  schema?: string;
  filter?: string; // e.g. "member_id=eq.123"
  onPayload: (payload: RealtimePostgresChangesPayload<{ [key: string]: unknown }>) => void;
}

export function subscribeToChanges({
  table,
  events = ['*'],
  schema = 'public',
  filter,
  onPayload,
}: SubscribeOptions) {
  const channel = supabase.channel(`rt-${table}-${Math.random().toString(36).slice(2)}`);

  events.forEach((event) => {
    channel.on('postgres_changes' as any, { event, schema, table, filter }, (payload: any) => onPayload(payload));
  });

  channel.subscribe();

  const unsubscribe = () => {
    try {
      supabase.removeChannel(channel);
    } catch (e) {
      // no-op
    }
  };

  return { channel, unsubscribe };
}
