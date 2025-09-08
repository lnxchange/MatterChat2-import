import React, { useEffect, useMemo, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/components/ui/use-toast";
import { Loader2, Send, ShieldCheck, TestTube2 } from "lucide-react";

export function CapacityTrackingAdmin() {
  const [loading, setLoading] = useState(false);
  const [dryRun, setDryRun] = useState(true);
  const [limit, setLimit] = useState(100);
  const [daysBetween, setDaysBetween] = useState(7);
  const [template, setTemplate] = useState(
    "Hi {first_name}, quick weekly capacity check for Lex Nova Guild: reply 1-5 (1=Available now, 5=Fully booked)."
  );
  const [optedInCount, setOptedInCount] = useState<number | null>(null);
  const [eligibleCount, setEligibleCount] = useState<number | null>(null);
  const [previews, setPreviews] = useState<Array<{ member_id: string; phone: string; message: string }>>([]);

  const sinceISO = useMemo(() => new Date(Date.now() - daysBetween * 24 * 60 * 60 * 1000).toISOString(), [daysBetween]);

  const loadStats = async () => {
    try {
      // Count opted-in members
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { count: c1, error: e1 } = await (supabase as any)
        .from("profiles")
        .select("id", { count: "exact", head: true })
        .eq("capacity_sms_opt_in", true)
        .not("capacity_sms_phone", "is", null);
      if (e1) throw e1;
      setOptedInCount(c1 ?? 0);

      // Count eligible (never sent OR last sent < sinceISO)
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { count: c2, error: e2 } = await (supabase as any)
        .from("profiles")
        .select("id", { count: "exact", head: true })
        .eq("capacity_sms_opt_in", true)
        .not("capacity_sms_phone", "is", null)
        .or(`capacity_last_sms_sent.is.null,capacity_last_sms_sent.lt.${sinceISO}`);
      if (e2) throw e2;
      setEligibleCount(c2 ?? 0);
    } catch (err) {
      console.error("loadStats error", err);
      const error = err as { message: string };
      toast({ title: "Error", description: error.message || "Failed to load capacity stats", variant: "destructive" });
    }
  };

  useEffect(() => {
    loadStats();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sinceISO]);

  const invokeSend = async (doDryRun: boolean) => {
    setLoading(true);
    setPreviews([]);
    try {
      const { data, error } = await supabase.functions.invoke("capacity-sms-send", {
        body: {
          limit,
          days_between_messages: daysBetween,
          dry_run: doDryRun,
          message_template: template,
        },
      });
      if (error) throw error;
      if (data?.dry_run && Array.isArray(data.previews)) {
        setPreviews(data.previews.slice(0, 20));
      }
      toast({
        title: "Success",
        description: doDryRun
          ? `Dry run prepared for ${data?.targeted ?? 0} members`
          : `Queued ${data?.queued ?? 0} messages (targeted ${data?.targeted ?? 0})`
      });
      await loadStats();
    } catch (err) {
      console.error("invokeSend error", err);
      const error = err as { message: string };
      toast({ title: "Error", description: error?.message || "Failed to send capacity messages", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5" /> Capacity Tracking
          </CardTitle>
          <CardDescription>
            Send weekly capacity prompts to opted-in members (no SMS provider integration yet).
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="grid gap-4 md:grid-cols-3">
            <div>
              <Label>Dry run (preview only)</Label>
              <div className="flex items-center gap-3 mt-2">
                <Switch checked={dryRun} onCheckedChange={setDryRun} />
                <span className="text-sm text-muted-foreground">No messages sent; logs not created</span>
              </div>
            </div>
            <div>
              <Label>Daily limit</Label>
              <Input
                type="number"
                min={1}
                max={1000}
                value={limit}
                onChange={(e) => setLimit(parseInt(e.target.value || '0', 10))}
                className="mt-2"
              />
            </div>
            <div>
              <Label>Days between messages</Label>
              <Input
                type="number"
                min={1}
                max={30}
                value={daysBetween}
                onChange={(e) => setDaysBetween(parseInt(e.target.value || '0', 10))}
                className="mt-2"
              />
            </div>
          </div>

          <div>
            <Label>Message template</Label>
            <Input
              value={template}
              onChange={(e) => setTemplate(e.target.value)}
              className="mt-2"
            />
            <p className="text-xs text-muted-foreground mt-1">Use {'{first_name}'} placeholder.</p>
          </div>

          <Separator />

          <div className="grid gap-4 md:grid-cols-3">
            <div className="p-4 rounded-lg bg-muted">
              <div className="text-sm text-muted-foreground">Opted-in members</div>
              <div className="text-2xl font-semibold">{optedInCount ?? '—'}</div>
            </div>
            <div className="p-4 rounded-lg bg-muted">
              <div className="text-sm text-muted-foreground">Eligible now</div>
              <div className="text-2xl font-semibold">{eligibleCount ?? '—'}</div>
            </div>
            <div className="p-4 rounded-lg bg-muted">
              <div className="text-sm text-muted-foreground">Since date</div>
              <div className="text-2xl font-semibold">{new Date(sinceISO).toLocaleDateString()}</div>
            </div>
          </div>

          <div className="flex gap-3">
            <Button onClick={() => invokeSend(true)} disabled={loading} variant="secondary">
              {loading ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <TestTube2 className="h-4 w-4 mr-2" />}
              Dry Run
            </Button>
            <Button onClick={() => invokeSend(dryRun ? true : false)} disabled={loading}>
              {loading ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Send className="h-4 w-4 mr-2" />}
              {dryRun ? 'Run Preview' : 'Queue Messages'}
            </Button>
          </div>

          {previews.length > 0 && (
            <div className="mt-4">
              <div className="text-sm font-medium mb-2">Preview (first {previews.length}):</div>
              <div className="space-y-2">
                {previews.map((p) => (
                  <div key={`${p.member_id}-${p.phone}`} className="text-sm text-muted-foreground truncate">
                    <span className="font-mono">{p.phone}</span> — {p.message}
                  </div>
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
