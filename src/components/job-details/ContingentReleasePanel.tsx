import React, { useEffect, useMemo, useState, useCallback } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { CheckCircle, DollarSign } from "lucide-react";

interface ContingentReleasePanelProps {
  jobId: string;
}

interface JobRow {
  id: string;
  posted_by: string;
  payment_type: string | null;
  client_payment_contingent: boolean;
  contingent_release_days?: number | null;
  release_grace_business_days?: number | null;
}

interface MilestoneRow {
  id: string;
  job_id: string;
  title: string;
  amount: number;
  due_date: string | null;
  status: string;
  release_trigger?: string | null;
  released_at?: string | null;
  completed_at?: string | null;
  client_payment_confirmed_at?: string | null;
  contingent_deadline_at?: string | null;
  release_due_at?: string | null;
}

interface FeeSplitRuleRow {
  id: string;
  job_id: string;
  beneficiary_role: string; // 'responding_lawyer' | 'instructing_lawyer' | ...
  beneficiary_profile_id: string | null;
  percentage: number | null;
  fixed_amount: number | null;
  cap_amount: number | null;
  notes: string | null;
}

interface MatterRow {
  id: string;
  job_id: string;
  instructing_lawyer_id: string | null;
  responding_lawyer_id: string | null;
}


export const ContingentReleasePanel: React.FC<ContingentReleasePanelProps> = ({ jobId }) => {
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [job, setJob] = useState<JobRow | null>(null);
  const [milestones, setMilestones] = useState<MilestoneRow[]>([]);
  const [matters, setMatters] = useState<MatterRow | null>(null);
  const [requestMessage, setRequestMessage] = useState<Record<string, string>>({});

  // Grace period removed per new payout policy
  const contingentDays = useMemo(() => job?.contingent_release_days ?? 60, [job]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [{ data: jobData, error: jobErr }, { data: msData, error: msErr }, { data: matterData, error: matterErr }] = await Promise.all([
        supabase.from("jobs").select("id, posted_by, payment_type, client_payment_contingent, contingent_release_days, release_grace_business_days").eq("id", jobId).maybeSingle(),
        supabase.from("milestones").select("id, job_id, title, amount, due_date, status, release_trigger, released_at, completed_at, client_payment_confirmed_at, contingent_deadline_at, release_due_at").eq("job_id", jobId).order("order_index", { ascending: true }),
        supabase.from("matters").select("id, job_id, instructing_lawyer_id, responding_lawyer_id").eq("job_id", jobId).maybeSingle(),
      ]);
      if (jobErr) throw jobErr;
      if (msErr) throw msErr;
      if (matterErr) console.warn("No matter found for job", jobId);

      setJob(jobData || null);
      setMilestones(msData || []);
      setMatters(matterData || null);
    } catch (e) {
      const error = e as { message: string };
      console.error(error);
      toast({ title: "Error", description: error.message || "Failed to load contingent release data", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  }, [jobId, toast]);

  useEffect(() => { load(); }, [jobId, load]);

  const markCompleted = async (milestone: MilestoneRow) => {
    try {
      const completion = new Date();
      const deadline = new Date(completion);
      deadline.setDate(deadline.getDate() + contingentDays);

      const { error } = await supabase
        .from("milestones")
        .update({ status: "completed", completed_at: completion.toISOString(), contingent_deadline_at: deadline.toISOString() })
        .eq("id", milestone.id);
      if (error) throw error;
      toast({ title: "Milestone marked completed" });
      await load();
    } catch (e) {
      const error = e as { message: string };
      console.error(error);
      toast({ title: "Action failed", description: error.message, variant: "destructive" });
    }
  };

  const requestRelease = async (milestone: MilestoneRow) => {
    try {
      if (!job) throw new Error("Job not loaded");
      const message = requestMessage[milestone.id] || "Please release funds for this completed milestone.";
      const requested_to = job.posted_by; // default to job poster
      const { error } = await supabase.from("payout_release_requests").insert({
        job_id: jobId,
        milestone_id: milestone.id,
        requested_by: (await supabase.auth.getUser()).data.user?.id,
        requested_to,
        message,
      });
      if (error) throw error;
      toast({ title: "Release request sent" });
      setRequestMessage((prev) => ({ ...prev, [milestone.id]: "" }));
    } catch (e) {
      const error = e as { message: string };
      console.error(error);
      toast({ title: "Request failed", description: error.message, variant: "destructive" });
    }
  };

  const confirmClientPaid = async (milestone: MilestoneRow) => {
    try {
      const now = new Date();
      const { error } = await supabase
        .from("milestones")
        .update({ client_payment_confirmed_at: now.toISOString() })
        .eq("id", milestone.id);
      if (error) throw error;
      toast({ title: "Client payment confirmed" });
      await load();
    } catch (e) {
      const error = e as { message: string };
      console.error(error);
      toast({ title: "Update failed", description: error.message, variant: "destructive" });
    }
  };

  const releaseFundsNow = async (milestone: MilestoneRow) => {
    try {
      if (!job) throw new Error("Job not loaded");
      // Fetch fee split rules and matter participants
      const [{ data: rules, error: ruleErr }, { data: matter, error: matterErr }] = await Promise.all([
        supabase.from("fee_split_rules").select("id, job_id, beneficiary_role, beneficiary_profile_id, percentage, fixed_amount, cap_amount, notes").eq("job_id", jobId),
        supabase.from("matters").select("id, job_id, instructing_lawyer_id, responding_lawyer_id").eq("job_id", jobId).maybeSingle(),
      ]);
      if (ruleErr) throw ruleErr;
      if (matterErr) console.warn("No matter found when releasing funds", matterErr);

      const responding = matter?.responding_lawyer_id || null;
      const instructing = matter?.instructing_lawyer_id || job.posted_by;
      const amount = Number(milestone.amount || 0);
      if (!amount || amount <= 0) throw new Error("Milestone has no amount to release");

      interface PayoutPayload {
        job_id: string;
        milestone_id: string;
        lawyer_id: string;
        amount: number;
        status: string;
        notes: string;
        release_trigger: string;
      }
      const rows: PayoutPayload[] = [];
      if (rules && rules.length > 0) {
        for (const r of rules as FeeSplitRuleRow[]) {
          let target = r.beneficiary_profile_id;
          if (!target) {
            if (r.beneficiary_role === "responding_lawyer") target = responding || undefined;
            else if (r.beneficiary_role === "instructing_lawyer") target = instructing || undefined;
          }
          if (!target) continue;
          const perc = r.percentage ?? 0;
          const fixed = r.fixed_amount ?? 0;
          let share = (amount * perc) / 100 + fixed;
          if (r.cap_amount != null) share = Math.min(share, Number(r.cap_amount));
          // Ensure we don't exceed total amount (best-effort client-side)
          if (share <= 0) continue;
          rows.push({
            job_id: jobId,
            milestone_id: milestone.id,
            lawyer_id: target,
            amount: Number(share.toFixed(2)),
            status: "released",
            notes: `Release for milestone: ${milestone.title}`,
            release_trigger: milestone.client_payment_confirmed_at ? "client_payment" : "timeout",
          });
        }
      } else {
        // Default 100% to responding lawyer
        if (!responding) throw new Error("No responding lawyer assigned yet for this job");
        rows.push({
          job_id: jobId,
          milestone_id: milestone.id,
          lawyer_id: responding,
          amount: Number(amount.toFixed(2)),
          status: "released",
          notes: `Release for milestone: ${milestone.title}`,
          release_trigger: milestone.client_payment_confirmed_at ? "client_payment" : "timeout",
        });
      }

      if (rows.length > 0) {
        const { error: insErr } = await supabase.from("lawyer_payouts").insert(rows);
        if (insErr) throw insErr;
      }

      const { error: upErr } = await supabase
        .from("milestones")
        .update({ released_at: new Date().toISOString(), status: "released" })
        .eq("id", milestone.id);
      if (upErr) throw upErr;

      toast({ title: "Funds released" });
      await load();
    } catch (e) {
      const error = e as { message: string };
      console.error(error);
      toast({ title: "Release failed", description: error.message, variant: "destructive" });
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Contingent Releases</CardTitle>
        <CardDescription>
          Earlier of client payment or {contingentDays} days after milestone completion.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {loading && <div className="text-sm text-muted-foreground">Loading…</div>}
        {!loading && milestones.length === 0 && (
          <div className="text-sm text-muted-foreground">No milestones found.</div>
        )}
        <div className="space-y-3">
          {milestones.map((m) => {
            const completed = m.completed_at ? new Date(m.completed_at) : null;
            const clientPaid = m.client_payment_confirmed_at ? new Date(m.client_payment_confirmed_at) : null;
            const deadline = m.contingent_deadline_at ? new Date(m.contingent_deadline_at) : null;
            const due = m.release_due_at ? new Date(m.release_due_at) : null;
            return (
              <div key={m.id} className="rounded-lg border p-3">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-sm font-medium">{m.title}</div>
                    <div className="text-xs text-muted-foreground">
                      ${Number(m.amount || 0).toLocaleString()} • Status: {m.status}
                      {completed && <> • Completed: {completed.toLocaleDateString()}</>}
                      {clientPaid && <> • Client paid: {clientPaid.toLocaleDateString()}</>}
                      {deadline && <> • Auto-release after: {deadline.toLocaleDateString()}</>}
                      {due && <> • Release due by: {due.toLocaleDateString()}</>}
                      {m.released_at && <> • Released: {new Date(m.released_at).toLocaleDateString()}</>}
                    </div>
                    <div className="mt-2 flex flex-wrap gap-2">
{m.client_payment_confirmed_at && <Badge variant="secondary"><DollarSign className="h-3 w-3 mr-1" />Client paid</Badge>}
{m.released_at && <Badge><CheckCircle className="h-3 w-3 mr-1" />Released</Badge>}
{m.status === 'completed' && !m.released_at && <Badge variant="outline"><CheckCircle className="h-3 w-3 mr-1" />Completed</Badge>}
                    </div>
                  </div>
                  <Badge variant="outline">{m.release_trigger?.replace(/_/g, " ") || "on approval"}</Badge>
                </div>

                <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
                  {!completed && (
                    <Button size="sm" variant="outline" onClick={() => markCompleted(m)}>Mark Completed</Button>
                  )}
                  {completed && !m.released_at && (
                    <>
                      <div className="flex-1 min-w-[200px]">
                        <Textarea
                          placeholder="Optional note to instructing lawyer"
                          value={requestMessage[m.id] || ""}
                          onChange={(e) => setRequestMessage((prev) => ({ ...prev, [m.id]: e.target.value }))}
                        />
                      </div>
                      <Button size="sm" onClick={() => requestRelease(m)}>Send Reminder / Request Release</Button>
                    </>
                  )}
                  {!m.released_at && (
                    <>
                      <Button size="sm" variant="secondary" onClick={() => confirmClientPaid(m)}>Confirm Client Paid</Button>
                      <Button size="sm" onClick={() => releaseFundsNow(m)}>Release Funds Now</Button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
};
