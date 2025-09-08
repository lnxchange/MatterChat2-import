import React, { useEffect, useState, useCallback } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { DollarSign, CheckCircle } from "lucide-react";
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

interface TimesheetEntryItem {
  id: string;
  description: string | null;
  entry_date: string;
  hours: number;
  approved_rate: number | null;
  approved_amount: number | null;
  created_by: string;
}

interface MilestoneItem {
  id: string;
  title: string;
  amount: number | null;
  due_date: string | null;
}


export const ClientBillingCard: React.FC<ClientBillingCardProps> = ({ jobId }) => {
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [creating, setCreating] = useState(false);
  const [bills, setBills] = useState<ClientBill[]>([]);
  const [payouts, setPayouts] = useState<LawyerPayout[]>([]);

  // Approved items available to invoice
  const [approvedEntries, setApprovedEntries] = useState<TimesheetEntryItem[]>([]);
  const [approvedMilestones, setApprovedMilestones] = useState<MilestoneItem[]>([]);
  const [selectedEntryIds, setSelectedEntryIds] = useState<string[]>([]);
  const [selectedMilestoneIds, setSelectedMilestoneIds] = useState<string[]>([]);
  const [currency, setCurrency] = useState<string>("usd");
  const [dueAt, setDueAt] = useState<string>("");

  const loadBills = useCallback(async () => {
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
  }, [jobId, toast]);

  const loadPayouts = useCallback(async () => {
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
  }, [jobId]);

  useEffect(() => { (async () => { await loadBills(); await loadPayouts(); })(); }, [loadBills, loadPayouts]);

  const loadAvailableItems = useCallback(async () => {
    try {
      const billIds = bills.map(b => b.id);
      const billedEntryIds = new Set<string>();
      const billedMilestoneIds = new Set<string>();
      if (billIds.length > 0) {
        const { data: items } = await supabase
          .from('client_bill_items')
          .select('timesheet_entry_id, milestone_id, client_bill_id')
          .in('client_bill_id', billIds);
        interface BillItem {
          timesheet_entry_id: string | null;
          milestone_id: string | null;
        }
        (items || []).forEach((i: BillItem) => {
          if (i.timesheet_entry_id) billedEntryIds.add(i.timesheet_entry_id);
          if (i.milestone_id) billedMilestoneIds.add(i.milestone_id);
        });
      }

      // Approved timesheet entries for this job
      const { data: entries, error: entErr } = await supabase
        .from('timesheet_entries')
        .select('id, description, entry_date, hours, approved_rate, approved_amount, created_by, job_id, status')
        .eq('job_id', jobId)
        .eq('status', 'approved')
        .order('entry_date', { ascending: true });
      if (entErr) throw entErr;
      const filteredEntries = (entries || []).filter((e: TimesheetEntryItem) => !billedEntryIds.has(e.id));
      setApprovedEntries(filteredEntries);

      // Approved milestones for this job
      const { data: ms, error: msErr } = await supabase
        .from('matter_milestones')
        .select('id, title, amount, due_date, status, job_id')
        .eq('job_id', jobId)
        .eq('status', 'approved')
        .order('due_date', { ascending: true });
      if (msErr) throw msErr;
      const filteredMilestones = (ms || []).filter((m: MilestoneItem) => !billedMilestoneIds.has(m.id));
      setApprovedMilestones(filteredMilestones);
    } catch (err) {
      console.error('Failed to load available bill items', err);
    }
  }, [bills, jobId]);

  useEffect(() => { loadAvailableItems(); }, [bills, jobId, loadAvailableItems]);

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

  const computeSelectedTotal = () => {
    const entriesTotal = approvedEntries
      .filter(e => selectedEntryIds.includes(e.id))
      .reduce((sum, e) => sum + (Number(e.approved_amount) || 0), 0);
    const milestonesTotal = approvedMilestones
      .filter(m => selectedMilestoneIds.includes(m.id))
      .reduce((sum, m) => sum + (Number(m.amount) || 0), 0);
    return entriesTotal + milestonesTotal;
  };

  const handleCreateBillFromSelected = async () => {
    const total = computeSelectedTotal();
    if (total <= 0) {
      toast({ title: "Select approved work", description: "Choose timesheet entries and/or milestones to invoice." });
      return;
    }
    setCreating(true);
    try {
      // Create the bill first
      const { data: billIns, error: billErr } = await supabase
        .from('client_bills')
        .insert({ job_id: jobId, amount: total, currency, due_at: dueAt || null, status: 'sent' })
        .select('id')
        .single();
      if (billErr) throw billErr;
      const billId = billIns!.id;

      // Prepare bill items
      const entryItems = approvedEntries
        .filter(e => selectedEntryIds.includes(e.id))
        .map(e => ({
          client_bill_id: billId,
          item_type: 'timesheet_entry',
          timesheet_entry_id: e.id,
          milestone_id: null,
          description: e.description || `Timesheet entry ${new Date(e.entry_date).toLocaleDateString()}`,
          quantity: 1,
          unit_amount: e.approved_rate ?? null,
          amount: e.approved_amount ?? 0,
          currency,
          metadata: { hours: e.hours, created_by: e.created_by }
        }));

      const milestoneItems = approvedMilestones
        .filter(m => selectedMilestoneIds.includes(m.id))
        .map(m => ({
          client_bill_id: billId,
          item_type: 'milestone',
          timesheet_entry_id: null,
          milestone_id: m.id,
          description: m.title,
          quantity: 1,
          unit_amount: m.amount ?? 0,
          amount: m.amount ?? 0,
          currency,
          metadata: { due_date: m.due_date }
        }));

      const items = [...entryItems, ...milestoneItems];
      if (items.length > 0) {
        const { error: itemsErr } = await supabase.from('client_bill_items').insert(items);
        if (itemsErr) throw itemsErr;
      }

      toast({ title: 'Bill created', description: `${items.length} items added` });
      setSelectedEntryIds([]);
      setSelectedMilestoneIds([]);
      setDueAt("");
      await loadBills();
    } catch (err) {
      console.error(err);
      const error = err as { message: string };
      toast({ title: 'Error', description: error.message || 'Failed to create bill', variant: 'destructive' });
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

      // If contingent, set client payment confirmation on billed milestones and compute release due window
      const { data: bill } = await supabase
        .from('client_bills')
        .select('id, job_id')
        .eq('id', id)
        .maybeSingle();

        if (bill) {
          const [{ data: job }, { data: items }] = await Promise.all([
            supabase.from('jobs').select('id, client_payment_contingent').eq('id', bill.job_id).maybeSingle(),
            supabase.from('client_bill_items').select('milestone_id').eq('client_bill_id', id).not('milestone_id', 'is', null),
          ]);
          if (job?.client_payment_contingent && items && items.length > 0) {
            const now = new Date();
            const milestoneIds = items.map((i: { milestone_id: string }) => i.milestone_id);
            await supabase
              .from('milestones')
              .update({ client_payment_confirmed_at: now.toISOString() })
              .in('id', milestoneIds);
          }
        }

      toast({ title: "Marked as paid", description: "Bill paid. Any billed milestones marked as client-paid; release pending." });
      await loadBills();
      await loadPayouts();
    } catch (err) {
      const error = err as { message: string };
      console.error("Failed to mark paid", error);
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
        <div className="grid gap-4">
          <div className="grid md:grid-cols-3 gap-3">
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
            <div className="flex items-end">
              <Button className="w-full" onClick={handleCreateBillFromSelected} disabled={creating}>
                {creating ? "Creating…" : `Create Bill (${currency.toUpperCase()} $${computeSelectedTotal().toFixed(2)})`}
              </Button>
            </div>
          </div>

          <div className="grid md:grid-cols-2 gap-4">
            <div>
              <div className="text-sm font-medium mb-2">Approved Timesheet Entries</div>
              <div className="space-y-2 max-h-64 overflow-auto pr-1">
                {approvedEntries.length === 0 && <div className="text-xs text-muted-foreground">No approved entries available.</div>}
                {approvedEntries.map(e => {
                  const checked = selectedEntryIds.includes(e.id);
                  return (
                    <label key={e.id} className="flex items-center justify-between rounded-md border p-2 gap-3">
                      <div className="flex items-center gap-2">
                        <Checkbox
                          checked={checked}
                          onCheckedChange={(c) => {
                            const on = Boolean(c);
                            setSelectedEntryIds(on ? [...selectedEntryIds, e.id] : selectedEntryIds.filter(id => id !== e.id));
                          }}
                        />
                        <span className="text-sm">{new Date(e.entry_date).toLocaleDateString()}</span>
                      </div>
                      <div className="text-xs text-muted-foreground">{e.hours}h • ${e.approved_amount ?? 0}</div>
                    </label>
                  );
                })}
              </div>
            </div>
            <div>
              <div className="text-sm font-medium mb-2">Approved Milestones</div>
              <div className="space-y-2 max-h-64 overflow-auto pr-1">
                {approvedMilestones.length === 0 && <div className="text-xs text-muted-foreground">No approved milestones available.</div>}
                {approvedMilestones.map(m => {
                  const checked = selectedMilestoneIds.includes(m.id);
                  return (
                    <label key={m.id} className="flex items-center justify-between rounded-md border p-2 gap-3">
                      <div className="flex items-center gap-2">
                        <Checkbox
                          checked={checked}
                          onCheckedChange={(c) => {
                            const on = Boolean(c);
                            setSelectedMilestoneIds(on ? [...selectedMilestoneIds, m.id] : selectedMilestoneIds.filter(id => id !== m.id));
                          }}
                        />
                        <span className="text-sm">{m.title}</span>
                      </div>
                      <div className="text-xs text-muted-foreground">{m.due_date ? new Date(m.due_date).toLocaleDateString() : 'No due date'} • ${m.amount ?? 0}</div>
                    </label>
                  );
                })}
              </div>
            </div>
          </div>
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
                <div className="mt-1 flex gap-2">
{b.status === 'paid' ? (
  <Badge variant="secondary"><DollarSign className="h-3 w-3 mr-1" />Client paid</Badge>
) : (
  <Badge variant="outline">{b.status}</Badge>
)}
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
<div className="mt-1 flex gap-2">
  {p.status === 'paid' ? (
    <Badge variant="secondary"><CheckCircle className="h-3 w-3 mr-1" />Paid</Badge>
  ) : (
    <Badge variant="outline">{p.status}</Badge>
  )}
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
