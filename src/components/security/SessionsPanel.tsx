import React, { useEffect, useState, useCallback } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Clock, Globe, MonitorSmartphone, ShieldOff } from "lucide-react";

interface UserSessionRow {
  id: string;
  user_id: string;
  session_label: string | null;
  user_agent: string | null;
  ip_address: string | null;
  device_info: Record<string, unknown> | null;
  created_at: string;
  last_active_at: string;
  is_active: boolean;
  revoked_at: string | null;
}

export function SessionsPanel() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [sessions, setSessions] = useState<UserSessionRow[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [revoking, setRevoking] = useState<string | null>(null);

  const loadSessions = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from("user_sessions")
        .select("*")
        .eq("user_id", user.id)
        .order("last_active_at", { ascending: false });

      if (error) throw error;
      setSessions((data || []).map(session => ({
        ...session,
        ip_address: session.ip_address as string | null,
        device_info: session.device_info as Record<string, unknown> | null
      })));
    } catch (e) {
      const error = e as { message: string };
      console.error("Failed to load sessions", error);
      toast({
        title: "Could not load sessions",
        description: error?.message || "Please try again.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  }, [user, toast]);

  const revokeSession = async (sessionId: string) => {
    setRevoking(sessionId);
    try {
      const { error } = await supabase
        .from("user_sessions")
        .update({ is_active: false, revoked_at: new Date().toISOString() })
        .eq("id", sessionId);

      if (error) throw error;
      toast({ title: "Session revoked" });
      await loadSessions();
    } catch (e) {
      const error = e as { message: string };
      console.error("Failed to revoke session", error);
      toast({ title: "Revoke failed", description: error?.message || "", variant: "destructive" });
    } finally {
      setRevoking(null);
    }
  };

  const revokeAllOtherSessions = async () => {
    if (!user) return;
    const currentId = localStorage.getItem("user_session_id");
    try {
      const { error } = await supabase
        .from("user_sessions")
        .update({ is_active: false, revoked_at: new Date().toISOString() })
        .eq("user_id", user.id)
        .neq("id", currentId || "");
      if (error) throw error;
      toast({ title: "Other sessions revoked" });
      await loadSessions();
    } catch (e) {
      const error = e as { message: string };
      console.error("Failed to revoke other sessions", error);
      toast({ title: "Action failed", description: error?.message || "", variant: "destructive" });
    }
  };

  useEffect(() => {
    loadSessions();
    // subscribe to changes
    const channel = supabase
      .channel("user-sessions-changes")
      .on("postgres_changes", { event: "*", schema: "public", table: "user_sessions" }, loadSessions)
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [user?.id, loadSessions]);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Active Sessions</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex justify-end">
          <Button variant="outline" onClick={revokeAllOtherSessions} disabled={loading}>
            <ShieldOff className="h-4 w-4 mr-2" /> Revoke Other Sessions
          </Button>
        </div>

        {loading ? (
          <div className="text-center text-muted-foreground py-6">Loading sessions…</div>
        ) : sessions.length === 0 ? (
          <div className="text-center text-muted-foreground py-6">No sessions found.</div>
        ) : (
          <div className="space-y-3">
            {sessions.map((s) => (
              <div key={s.id} className="flex items-center justify-between p-3 border rounded-lg">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <Badge variant={s.is_active ? "secondary" : "outline"}>
                      {s.is_active ? "Active" : "Revoked"}
                    </Badge>
                    {s.ip_address && (
                      <span className="inline-flex items-center text-xs text-muted-foreground">
                        <Globe className="h-3 w-3 mr-1" /> {s.ip_address}
                      </span>
                    )}
                  </div>
                  <div className="text-sm mt-1 truncate flex items-center gap-2">
                    <MonitorSmartphone className="h-3 w-3" />
                    <span className="truncate">{s.user_agent || "Unknown device"}</span>
                  </div>
                  <div className="text-xs text-muted-foreground mt-1 flex items-center gap-2">
                    <Clock className="h-3 w-3" />
                    <span>
                      Last active: {new Date(s.last_active_at).toLocaleString()} • Started: {new Date(s.created_at).toLocaleString()}
                    </span>
                  </div>
                </div>
                <div className="shrink-0">
                  <Button variant="ghost" size="sm" onClick={() => revokeSession(s.id)} disabled={!s.is_active || revoking === s.id}>
                    {revoking === s.id ? "Revoking…" : "Revoke"}
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
