import React, { useEffect, useMemo, useState, useCallback } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

interface FeeSplitRulesCardProps {
  jobId: string;
  enabled?: boolean | null;
}

interface FeeSplitRule {
  id: string;
  job_id: string;
  beneficiary_role: string;
  beneficiary_profile_id: string | null;
  percentage: number;
  fixed_amount: number | null;
  cap_amount: number | null;
  notes: string | null;
  created_at: string;
}

export const FeeSplitRulesCard: React.FC<FeeSplitRulesCardProps> = ({ jobId, enabled }) => {
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [creating, setCreating] = useState(false);
  const [rules, setRules] = useState<FeeSplitRule[]>([]);

  const [beneficiaryRole, setBeneficiaryRole] = useState<string>("responding_lawyer");
  const [percentage, setPercentage] = useState<string>("");
  const [fixedAmount, setFixedAmount] = useState<string>("");
  const [notes, setNotes] = useState<string>("");

  const totalPercentage = useMemo(() => rules.reduce((acc, r) => acc + (r.percentage || 0), 0), [rules]);

  const loadRules = useCallback(async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from("fee_split_rules")
        .select("*")
        .eq("job_id", jobId)
        .order("created_at", { ascending: false });
      if (error) throw error;
      setRules(data || []);
    } catch (err) {
      console.error("Failed to load fee split rules", err);
      toast({ title: "Error", description: "Failed to load fee split rules", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  }, [jobId, toast]);

  useEffect(() => {
    if (enabled) loadRules();
  }, [enabled, loadRules]);

  const handleCreate = async () => {
    const pct = Number(percentage);
    if (!pct || pct < 0 || pct > 100) {
      toast({ title: "Invalid percentage", description: "Enter a value between 0 and 100" });
      return;
    }
    if (totalPercentage + pct > 100) {
      toast({ title: "Exceeds 100%", description: "Total fee split cannot exceed 100%", variant: "destructive" });
      return;
    }

    setCreating(true);
    try {
      interface FeeSplitRulePayload {
        job_id: string;
        beneficiary_role: string;
        percentage: number;
        notes: string | null;
        fixed_amount?: number;
      }
      const payload: FeeSplitRulePayload = {
        job_id: jobId,
        beneficiary_role: beneficiaryRole,
        percentage: pct,
        notes: notes || null,
      };
      const fixed = Number(fixedAmount);
      if (!Number.isNaN(fixed) && fixed > 0) payload.fixed_amount = fixed;

      const { error } = await supabase.from("fee_split_rules").insert(payload);
      if (error) throw error;

      toast({ title: "Rule added", description: "Fee split rule created" });
      setPercentage("");
      setFixedAmount("");
      setNotes("");
      await loadRules();
    } catch (err) {
      console.error("Failed to create fee split rule", err);
      toast({ title: "Error", description: "Failed to create rule", variant: "destructive" });
    } finally {
      setCreating(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Fee Split</CardTitle>
        <CardDescription>Define how end-client payments are split</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {!enabled ? (
          <p className="text-sm text-muted-foreground">Fee split is disabled for this job.</p>
        ) : (
          <>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">Current total</span>
                <span className="text-sm font-medium">{totalPercentage}%</span>
              </div>
              <Separator />
              <div className="space-y-2">
                {loading ? (
                  <p className="text-sm text-muted-foreground">Loading rules…</p>
                ) : rules.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No rules yet</p>
                ) : (
                  rules.map(r => (
                    <div key={r.id} className="flex items-center justify-between rounded-lg border p-3">
                      <div className="space-y-1">
                        <div className="text-sm font-medium capitalize">{r.beneficiary_role.replace(/_/g, " ")}</div>
                        {r.notes && <div className="text-xs text-muted-foreground">{r.notes}</div>}
                      </div>
                      <div className="text-sm text-muted-foreground">
                        {r.percentage}%{r.fixed_amount ? ` + $${r.fixed_amount}` : ""}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            <Separator />

            <div className="grid md:grid-cols-3 gap-3">
              <div>
                <Label>Beneficiary</Label>
                <Select value={beneficiaryRole} onValueChange={setBeneficiaryRole}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="responding_lawyer">Responding Lawyer</SelectItem>
                    <SelectItem value="initiating_lawyer">Initiating Lawyer</SelectItem>
                    <SelectItem value="third_party">Third Party</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Percentage</Label>
                <Input type="number" min={0} max={100} value={percentage} onChange={e => setPercentage(e.target.value)} placeholder="e.g. 30" />
              </div>
              <div>
                <Label>Fixed Amount (optional)</Label>
                <Input type="number" min={0} value={fixedAmount} onChange={e => setFixedAmount(e.target.value)} placeholder="e.g. 500" />
              </div>
            </div>
            <div>
              <Label>Notes (optional)</Label>
              <Input value={notes} onChange={e => setNotes(e.target.value)} placeholder="Describe the split rationale" />
            </div>
            <div className="flex justify-end">
              <Button onClick={handleCreate} disabled={creating}>
                {creating ? "Adding…" : "Add Rule"}
              </Button>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
};
