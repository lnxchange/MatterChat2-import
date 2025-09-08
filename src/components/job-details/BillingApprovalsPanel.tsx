import React, { useEffect, useMemo, useState, useCallback } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { DollarSign, CheckCircle } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";

interface BillingApprovalsPanelProps {
  jobId: string;
}

interface PendingTimesheet {
  id: string;
  period_start: string;
  period_end: string;
  status: string;
  total_hours: number;
  total_amount: number;
  client_payment_confirmed_at?: string | null;
}

interface PendingMilestone {
  id: string;
  title: string;
  amount: number | null;
  due_date: string | null;
  status: string;
  client_payment_confirmed_at?: string | null;
}

export const BillingApprovalsPanel: React.FC<BillingApprovalsPanelProps> = ({ jobId }) => {
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [timesheets, setTimesheets] = useState<PendingTimesheet[]>([]);
  const [milestones, setMilestones] = useState<PendingMilestone[]>([]);
const [showClientPaidOnly, setShowClientPaidOnly] = useState(false);
const visibleTimesheets = useMemo(
  () => (showClientPaidOnly ? timesheets.filter(t => !!t.client_payment_confirmed_at) : timesheets),
  [showClientPaidOnly, timesheets]
);
const [showMilestoneClientPaidOnly, setShowMilestoneClientPaidOnly] = useState(false);
const visibleMilestones = useMemo(
  () => (showMilestoneClientPaidOnly ? milestones.filter(m => !!m.client_payment_confirmed_at) : milestones),
  [showMilestoneClientPaidOnly, milestones]
);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      // Load timesheets awaiting submission/approval tied to this job
      const { data: tsData, error: tsError } = await supabase
        .from("timesheets")
        .select("id, period_start, period_end, status, total_hours, total_amount, job_id, client_payment_confirmed_at")
        .eq("job_id", jobId)
        .in("status", ["submitted", "open"])
        .order("period_end", { ascending: false });
      if (tsError) throw tsError;
      setTimesheets(tsData || []);

      // Load milestones marked completed but not yet approved for this job
      const { data: msData, error: msError } = await supabase
        .from("matter_milestones")
        .select("id, title, amount, due_date, status, job_id, client_payment_confirmed_at")
        .eq("job_id", jobId)
        .in("status", ["completed_pending_approval"]) // pending approval state
        .order("due_date", { ascending: true });
      if (msError) throw msError;
      setMilestones(msData || []);
    } catch (err) {
      const error = err as { message: string };
      console.error("Failed to load approvals data", error);
      toast({ title: "Error", description: error.message || "Failed to load approvals", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  }, [jobId, toast]);

  useEffect(() => { fetchData(); }, [jobId, fetchData]);

  const submitTimesheet = async (id: string) => {
    try {
      const { error } = await supabase.from("timesheets").update({ status: "submitted" }).eq("id", id);
      if (error) throw error;
      toast({ title: "Timesheet submitted" });
      await fetchData();
    } catch (err) {
      const error = err as { message: string };
      console.error(error);
      toast({ title: "Submit failed", description: error.message, variant: "destructive" });
    }
  };

  const approveTimesheet = async (id: string) => {
    try {
      const { error } = await supabase.from("timesheets").update({ status: "approved" }).eq("id", id);
      if (error) throw error;
      toast({ title: "Timesheet approved" });
      await fetchData();
    } catch (err) {
      const error = err as { message: string };
      console.error(error);
      toast({ title: "Approval failed", description: error.message, variant: "destructive" });
    }
  };

  const confirmClientPaidTimesheet = async (id: string) => {
    try {
      const { error } = await supabase
        .from("timesheets")
        .update({ client_payment_confirmed_at: new Date().toISOString() })
        .eq("id", id);
      if (error) throw error;
      toast({ title: "Client payment confirmed" });
      await fetchData();
    } catch (err) {
      const error = err as { message: string };
      console.error(error);
      toast({ title: "Update failed", description: error.message, variant: "destructive" });
    }
  };

  const approveMilestone = async (id: string) => {
    try {
      const { error } = await supabase.from("matter_milestones").update({ status: "approved" }).eq("id", id);
      if (error) throw error;
      toast({ title: "Milestone approved" });
      await fetchData();
    } catch (err) {
      const error = err as { message: string };
      console.error(error);
      toast({ title: "Approval failed", description: error.message, variant: "destructive" });
    }
  };

  const rejectMilestone = async (id: string) => {
    try {
      const { error } = await supabase.from("matter_milestones").update({ status: "pending" }).eq("id", id);
      if (error) throw error;
      toast({ title: "Milestone rejected" });
      await fetchData();
    } catch (err) {
      const error = err as { message: string };
      console.error(error);
      toast({ title: "Rejection failed", description: error.message, variant: "destructive" });
    }
  };

const confirmClientPaidMilestone = async (id: string) => {
  try {
    const { error } = await supabase
      .from("matter_milestones")
      .update({ client_payment_confirmed_at: new Date().toISOString() })
      .eq("id", id);
    if (error) throw error;
    toast({ title: "Client payment confirmed" });
    await fetchData();
  } catch (err) {
    const error = err as { message: string };
    console.error(error);
    toast({ title: "Update failed", description: error.message, variant: "destructive" });
  }
};

return (
    <Card>
      <CardHeader>
        <CardTitle>Billing Approvals</CardTitle>
        <CardDescription>Submit and approve timesheets and milestones before invoicing</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <section>
          <div className="flex items-center justify-between">
            <h4 className="font-medium">Timesheets</h4>
            <div className="flex items-center gap-3">
              <Badge variant="outline">{visibleTimesheets.length}</Badge>
              <div className="flex items-center gap-2">
                <Switch id="ts-paid-filter" checked={showClientPaidOnly} onCheckedChange={(v) => setShowClientPaidOnly(Boolean(v))} />
                <Label htmlFor="ts-paid-filter" className="text-xs">Client paid only</Label>
              </div>
            </div>
          </div>
          <div className="mt-2 space-y-2">
            {loading && <div className="text-sm text-muted-foreground">Loading…</div>}
            {!loading && visibleTimesheets.length === 0 && (
              <div className="text-sm text-muted-foreground">No {showClientPaidOnly ? "client-paid " : ""}open or submitted timesheets.</div>
            )}
            {visibleTimesheets.map((t) => (
              <div key={t.id} className="flex items-center justify-between rounded-lg border p-3">
<div>
  <div className="text-sm font-medium">{new Date(t.period_start).toLocaleDateString()} – {new Date(t.period_end).toLocaleDateString()}</div>
  <div className="text-xs text-muted-foreground">{t.total_hours}h • ${t.total_amount?.toFixed(2) || 0} • {t.status}</div>
  <div className="mt-1 flex gap-2">
<Badge variant={t.status === 'approved' ? 'default' : 'outline'}>
  {t.status === 'approved' ? <CheckCircle className="h-3 w-3 mr-1" /> : null}
  {t.status}
</Badge>
{t.client_payment_confirmed_at && (
  <Badge variant="secondary"><DollarSign className="h-3 w-3 mr-1" />Client paid</Badge>
)}
  </div>
</div>
                <div className="flex gap-2">
                  {t.status === "open" && (
                    <Button size="sm" variant="outline" onClick={() => submitTimesheet(t.id)}>Submit</Button>
                  )}
                  {t.status !== "approved" && (
                    <Button size="sm" onClick={() => approveTimesheet(t.id)}>Approve</Button>
                  )}
                  <Button size="sm" variant="secondary" onClick={() => confirmClientPaidTimesheet(t.id)}>Client Paid</Button>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section>
<div className="flex items-center justify-between">
  <h4 className="font-medium">Milestones pending approval</h4>
  <div className="flex items-center gap-3">
    <Badge variant="outline">{visibleMilestones.length}</Badge>
    <div className="flex items-center gap-2">
      <Switch id="ms-paid-filter" checked={showMilestoneClientPaidOnly} onCheckedChange={(v) => setShowMilestoneClientPaidOnly(Boolean(v))} />
      <Label htmlFor="ms-paid-filter" className="text-xs">Client paid only</Label>
    </div>
  </div>
</div>
          <div className="mt-2 space-y-2">
            {loading && <div className="text-sm text-muted-foreground">Loading…</div>}
            {!loading && visibleMilestones.length === 0 && (
              <div className="text-sm text-muted-foreground">No {showMilestoneClientPaidOnly ? "client-paid " : ""}milestones awaiting approval.</div>
            )}
            {visibleMilestones.map((m) => (
<div key={m.id} className="flex items-center justify-between rounded-lg border p-3">
  <div>
    <div className="text-sm font-medium">{m.title}</div>
    <div className="text-xs text-muted-foreground">{m.due_date ? new Date(m.due_date).toLocaleDateString() : "No due date"} • ${m.amount ?? 0}</div>
    <div className="mt-1 flex gap-2">
      <Badge variant="outline">{m.status}</Badge>
      {m.client_payment_confirmed_at && (
        <Badge variant="secondary"><DollarSign className="h-3 w-3 mr-1" />Client paid</Badge>
      )}
    </div>
  </div>
                <div className="flex gap-2">
                  <Button size="sm" variant="outline" onClick={() => rejectMilestone(m.id)}>Reject</Button>
                  <Button size="sm" onClick={() => approveMilestone(m.id)}>Approve</Button>
                  <Button size="sm" variant="secondary" onClick={() => confirmClientPaidMilestone(m.id)}>Client Paid</Button>
                </div>
              </div>
            ))}
          </div>
        </section>
      </CardContent>
    </Card>
  );
};
