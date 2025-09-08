import React, { useEffect, useMemo, useState, useCallback } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

interface RetainerAgreementCardProps {
  jobId: string;
}

interface MatterRow { id: string }

interface RetainerAgreement {
  id: string;
  matter_id: string;
  amount: number;
  currency: string;
  billing_interval: string; // month | quarter | year
  next_charge_at: string | null;
  status: string; // active | paused | cancelled | ended
  started_at: string;
  ended_at: string | null;
}

export const RetainerAgreementCard: React.FC<RetainerAgreementCardProps> = ({ jobId }) => {
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [matterId, setMatterId] = useState<string | null>(null);
  const [agreement, setAgreement] = useState<RetainerAgreement | null>(null);

  const [amount, setAmount] = useState<string>("");
  const [currency, setCurrency] = useState<string>("usd");
  const [interval, setInterval] = useState<string>("month");
  const [nextChargeAt, setNextChargeAt] = useState<string>("");

  const hasAgreement = useMemo(() => !!agreement, [agreement]);

  const loadMatterAndAgreement = useCallback(async () => {
    setLoading(true);
    try {
      const { data: matter, error: matterErr } = await supabase
        .from("matters")
        .select("id")
        .eq("job_id", jobId)
        .maybeSingle<MatterRow>();
      if (matterErr) throw matterErr;
      setMatterId(matter?.id || null);

      if (matter?.id) {
        const { data: agreements, error: aErr } = await supabase
          .from("retainer_agreements")
          .select("*")
          .eq("matter_id", matter.id)
          .order("created_at", { ascending: false })
          .limit(1);
        if (aErr) throw aErr;
        setAgreement(agreements && agreements.length > 0 ? agreements[0] : null);
      } else {
        setAgreement(null);
      }
    } catch (err) {
      console.error("Failed to load retainer", err);
      toast({ title: "Error", description: "Failed to load retainer info", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  }, [jobId, toast]);

  useEffect(() => { loadMatterAndAgreement(); }, [loadMatterAndAgreement]);

  const createAgreement = async () => {
    if (!matterId) {
      toast({ title: "No matter yet", description: "Retainers can be set after a matter is created", variant: "destructive" });
      return;
    }
    const amt = Number(amount);
    if (!amt || amt <= 0) {
      toast({ title: "Invalid amount", description: "Enter a positive number" });
      return;
    }
    try {
      const payload = {
        matter_id: matterId,
        amount: amt,
        currency,
        billing_interval: interval,
        next_charge_at: nextChargeAt || null,
        status: 'active',
      };
      const { data, error } = await supabase.from('retainer_agreements').insert(payload).select().single();
      if (error) throw error;
      setAgreement(data);
      toast({ title: "Retainer created" });
    } catch (err) {
      console.error("Failed to create retainer", err);
      toast({ title: "Error", description: "Failed to create retainer", variant: "destructive" });
    }
  };

  const updateStatus = async (status: string) => {
    if (!agreement) return;
    try {
      const { data, error } = await supabase
        .from('retainer_agreements')
        .update({ status, ended_at: status === 'cancelled' || status === 'ended' ? new Date().toISOString() : agreement.ended_at })
        .eq('id', agreement.id)
        .select()
        .single();
      if (error) throw error;
      setAgreement(data);
      toast({ title: `Retainer ${status}` });
    } catch (err) {
      console.error("Failed to update retainer", err);
      toast({ title: "Error", description: "Failed to update retainer", variant: "destructive" });
    }
  };

  const issueCurrentPeriodInvoice = async () => {
    if (!agreement || !matterId) return;
    try {
      const { error } = await supabase.from('client_bills').insert({
        job_id: jobId,
        matter_id: matterId,
        amount: agreement.amount,
        currency: agreement.currency,
        status: 'sent',
        due_at: agreement.next_charge_at || null,
        metadata: { type: 'retainer', agreement_id: agreement.id }
      });
      if (error) throw error;
      toast({ title: 'Retainer invoice created' });
    } catch (err) {
      console.error('Failed to invoice retainer', err);
      toast({ title: 'Error', description: 'Failed to create retainer invoice', variant: 'destructive' });
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Retainer</CardTitle>
        <CardDescription>Configure and bill recurring retainers</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {!matterId ? (
          <p className="text-sm text-muted-foreground">A matter has not been created yet for this job.</p>
        ) : !hasAgreement ? (
          <>
            <div className="grid md:grid-cols-4 gap-3">
              <div>
                <Label>Amount</Label>
                <Input type="number" min={0} value={amount} onChange={e => setAmount(e.target.value)} placeholder="e.g. 5000" />
              </div>
              <div>
                <Label>Currency</Label>
                <Select value={currency} onValueChange={setCurrency}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="usd">USD</SelectItem>
                    <SelectItem value="aud">AUD</SelectItem>
                    <SelectItem value="eur">EUR</SelectItem>
                    <SelectItem value="gbp">GBP</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Interval</Label>
                <Select value={interval} onValueChange={setInterval}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="month">Monthly</SelectItem>
                    <SelectItem value="quarter">Quarterly</SelectItem>
                    <SelectItem value="year">Yearly</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Next Charge (optional)</Label>
                <Input type="date" value={nextChargeAt} onChange={e => setNextChargeAt(e.target.value)} />
              </div>
            </div>
            <div className="flex justify-end">
              <Button onClick={createAgreement} disabled={loading}>Create Retainer</Button>
            </div>
          </>
        ) : (
          <>
            <div className="grid md:grid-cols-3 gap-3">
              <div>
                <div className="text-sm text-muted-foreground">Status</div>
                <div className="text-sm font-medium capitalize">{agreement.status}</div>
              </div>
              <div>
                <div className="text-sm text-muted-foreground">Amount</div>
                <div className="text-sm font-medium">{agreement.currency.toUpperCase()} ${agreement.amount}</div>
              </div>
              <div>
                <div className="text-sm text-muted-foreground">Next Charge</div>
                <div className="text-sm font-medium">{agreement.next_charge_at ? new Date(agreement.next_charge_at).toLocaleDateString() : 'Not set'}</div>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {agreement.status !== 'paused' && agreement.status !== 'cancelled' && (
                <Button variant="outline" onClick={() => updateStatus('paused')}>Pause</Button>
              )}
              {agreement.status === 'paused' && (
                <Button variant="outline" onClick={() => updateStatus('active')}>Resume</Button>
              )}
              {agreement.status !== 'cancelled' && agreement.status !== 'ended' && (
                <Button variant="outline" onClick={() => updateStatus('cancelled')}>Cancel</Button>
              )}
              <Button onClick={issueCurrentPeriodInvoice}>Issue Current Period Invoice</Button>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
};
