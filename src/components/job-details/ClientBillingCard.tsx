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

export const ClientBillingCard: React.FC<ClientBillingCardProps> = ({ jobId }) => {
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [creating, setCreating] = useState(false);
  const [bills, setBills] = useState<ClientBill[]>([]);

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

  useEffect(() => { loadBills(); }, []);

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
      toast({ title: "Marked as paid", description: "Bill has been marked as paid" });
      await loadBills();
    } catch (err) {
      console.error("Failed to mark paid", err);
      toast({ title: "Error", description: "Failed to mark bill as paid", variant: "destructive" });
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
      </CardContent>
    </Card>
  );
};
