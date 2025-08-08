import React, { useEffect, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

interface ClientBillingCardProps {
  jobId: string;
}

interface ClientBill {
  id: string;
  job_id: string;
  matter_id: string | null;
  invoice_number: string | null;
  amount: number;
  currency: string;
  status: string;
  issued_at: string;
  due_at: string | null;
  paid_at: string | null;
}

interface LawyerPayout {
  id: string;
  job_id: string | null;
  matter_id: string | null;
  lawyer_id: string;
  amount: number;
  currency: string;
  status: string;
  created_at?: string;
  paid_at?: string | null;
}

export const ClientBillingCard: React.FC<ClientBillingCardProps> = ({ jobId }) => {
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [creating, setCreating] = useState(false);
  const [bills, setBills] = useState<ClientBill[]>([]);
  const [payouts, setPayouts] = useState<LawyerPayout[]>([]);
  const [amount, setAmount] = useState<string>("");
  const [currency, setCurrency] = useState<string>("usd");
  const [dueAt, setDueAt] = useState<string>("");

  const loadBills = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from("client_bills")
        .select("id, job_id, matter_id, invoice_number, amount, currency, status, issued_at, due_at, paid_at")
        .eq("job_id", jobId)
        .order("issued_at", { ascending: false });
      if (error) throw error;
      setBills(data || []);
    } catch (err) {
      console.error("Failed to load bills", err);
      toast({ title: "Error", description: "Failed to load client bills", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const loadPayouts = async () => {
    try {
      const { data, error } = await supabase
        .from('lawyer_payouts')
        .select('id, job_id, matter_id, lawyer_id, amount, currency, status, created_at, paid_at')
        .eq('job_id', jobId)
        .order('created_at', { ascending: false });
      if (error) throw error;
      setPayouts(data || []);
    } catch (err) {
      console.error('Failed to load payouts', err);
    }
  };

  useEffect(() => { (async () => { await loadBills(); await loadPayouts(); })(); }, []);

  const createPayoutsForBill = async (billId: string) => {
    // Avoid duplicates
    const { data: existing } = await supabase
      .from('lawyer_payouts')
      .select('id')
      .eq('source_client_bill_id', billId);
    if (existing && existing.length > 0) return;

    const { data: bill, error: billErr } = await supabase
      .from('client_bills')
      .select('id, job_id, matter_id, amount, currency')
      .eq('id', billId)
      .single();
    if (billErr || !bill) throw billErr || new Error('Bill not found');

    const { data: job } = await supabase
      .from('jobs')
      .select('id, posted_by, fee_split_enabled, client_payment_contingent')
      .eq('id', bill.job_id)
      .single();

    const { data: matter } = await supabase
      .from('matters')
      .select('id, instructing_lawyer_id, responding_lawyer_id')
      .eq('job_id', bill.job_id)
      .maybeSingle();

    const { data: rules } = await supabase
      .from('fee_split_rules')
      .select('*')
      .eq('job_id', bill.job_id);

    const payouts: Array<{ lawyer_id: string; amount: number }> = [];

    const resolveLawyerId = (role: string, ruleBeneficiary?: string | null) => {
      if (role === 'responding_lawyer') return matter?.responding_lawyer_id || null;
      if (role === 'initiating_lawyer') return (matter?.instructing_lawyer_id || job?.posted_by) || null;
      if (role === 'third_party') return ruleBeneficiary || null;
      return null;
    };

    if (job?.fee_split_enabled && rules && rules.length > 0) {
      for (const r of rules) {
        const target = resolveLawyerId(r.beneficiary_role, r.beneficiary_profile_id);
        if (!target) continue;
        let amt = (bill.amount * (r.percentage || 0)) / 100;
        if (r.fixed_amount && Number(r.fixed_amount) > 0) amt += Number(r.fixed_amount);
        if (r.cap_amount && Number(r.cap_amount) > 0) amt = Math.min(amt, Number(r.cap_amount));
        if (amt > 0) payouts.push({ lawyer_id: target, amount: amt });
      }
    } else {
      // Default: full payout to responding if available, else initiating
      const target = matter?.responding_lawyer_id || matter?.instructing_lawyer_id || job?.posted_by;
      if (target) payouts.push({ lawyer_id: target, amount: bill.amount });
    }

    if (payouts.length > 0) {
      const rows = payouts.map(p => ({
        job_id: bill.job_id,
        matter_id: matter?.id || null,
        lawyer_id: p.lawyer_id,
        amount: p.amount,
        currency: bill.currency,
        status: 'pending',
        source_client_bill_id: bill.id,
        notes: 'Auto-created from client bill payment'
      }));
      const { error: insErr } = await supabase.from('lawyer_payouts').insert(rows);
      if (insErr) throw insErr;
    }

    // Release milestones if contingent on client payment
    if (job?.client_payment_contingent) {
      await supabase
        .from('milestones')
        .update({ released_at: new Date().toISOString() })
        .eq('job_id', bill.job_id)
        .eq('release_trigger', 'on_client_payment');
    }
  };

  const handleCreateBill = async () => {
    const amt = Number(amount);
    if (!amt || amt <= 0) {
      toast({ title: "Invalid amount", description: "Enter a positive number" });
      return;
    }
    setCreating(true);
    try {
      const { error } = await supabase.from("client_bills").insert({
        job_id: jobId,
        amount: amt,
        currency,
        due_at: dueAt || null,
        status: "sent",
      });
      if (error) throw error;
      toast({ title: "Bill created", description: "Client bill has been created" });
      setAmount("");
      setDueAt("");
      await loadBills();
    } catch (err) {
      console.error("Failed to create bill", err);
      toast({ title: "Error", description: "Failed to create client bill", variant: "destructive" });
    } finally {
      setCreating(false);
    }
  };

  const markPaid = async (id: string) => {
    try {
      const { error } = await supabase
        .from("client_bills")
        .update({ status: "paid", paid_at: new Date().toISOString() })
        .eq("id", id);
      if (error) throw error;

      // Create payouts and release milestones after payment
      await createPayoutsForBill(id);

      toast({ title: "Marked as paid", description: "Bill paid, payouts created and milestones released" });
      await loadBills();
      await loadPayouts();
    } catch (err) {
      console.error("Failed to mark paid", err);
      toast({ title: "Error", description: "Failed to process bill payment", variant: "destructive" });
    }
  };

  const markPayoutPaid = async (id: string) => {
    try {
      const { error } = await supabase
        .from('lawyer_payouts')
        .update({ status: 'paid', paid_at: new Date().toISOString() })
        .eq('id', id);
      if (error) throw error;
      toast({ title: 'Payout marked paid' });
      await loadPayouts();
    } catch (err) {
      console.error('Failed to mark payout paid', err);
      toast({ title: 'Error', description: 'Failed to mark payout as paid', variant: 'destructive' });
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Client Billing</CardTitle>
        <CardDescription>Create and track end-client invoices</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid md:grid-cols-3 gap-3">
          <div>
            <Label>Amount</Label>
            <Input type="number" min={0} value={amount} onChange={e => setAmount(e.target.value)} placeholder="e.g. 10000" />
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
            <Label>Due Date (optional)</Label>
            <Input type="date" value={dueAt} onChange={e => setDueAt(e.target.value)} />
          </div>
        </div>
        <div className="flex justify-end">
          <Button onClick={handleCreateBill} disabled={creating}>{creating ? "Creating…" : "Create Bill"}</Button>
        </div>

        <div className="space-y-2">
          <div className="text-sm text-muted-foreground">{loading ? "Loading…" : `Total bills: ${bills.length}`}</div>
          {bills.map(b => (
            <div key={b.id} className="flex items-center justify-between rounded-lg border p-3">
              <div className="space-y-1">
                <div className="text-sm font-medium">{b.invoice_number || "Invoice"} · {b.currency.toUpperCase()} ${b.amount}</div>
                <div className="text-xs text-muted-foreground">
                  Status: {b.status} · Issued: {new Date(b.issued_at).toLocaleDateString()}
                  {b.due_at ? ` · Due: ${new Date(b.due_at).toLocaleDateString()}` : ""}
                </div>
              </div>
              <div>
                {b.status !== "paid" ? (
                  <Button size="sm" variant="outline" onClick={() => markPaid(b.id)}>Mark Paid</Button>
                ) : (
                  <span className="text-xs text-muted-foreground">Paid {b.paid_at ? new Date(b.paid_at).toLocaleDateString() : ""}</span>
                )}
              </div>
            </div>
          ))}
        </div>

        <div className="space-y-2 mt-6">
          <div className="text-sm text-muted-foreground">Payouts: {payouts.length}</div>
          {payouts.map(p => (
            <div key={p.id} className="flex items-center justify-between rounded-lg border p-3">
              <div className="space-y-1">
                <div className="text-sm font-medium">{p.currency.toUpperCase()} ${p.amount}</div>
                <div className="text-xs text-muted-foreground">
                  Status: {p.status}
                  {p.created_at ? ` · Created: ${new Date(p.created_at).toLocaleDateString()}` : ""}
                  {p.paid_at ? ` · Paid: ${new Date(p.paid_at).toLocaleDateString()}` : ""}
                </div>
              </div>
              <div>
                {p.status !== 'paid' ? (
                  <Button size="sm" variant="outline" onClick={() => markPayoutPaid(p.id)}>Mark Payout Paid</Button>
                ) : (
                  <span className="text-xs text-muted-foreground">Paid</span>
                )}
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
};
