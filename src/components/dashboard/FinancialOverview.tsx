import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { DollarSign, TrendingUp } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useCurrency } from "@/hooks/useCurrency";

interface MoneyStats {
  pending: number;
  paid_last_30d: number;
  total_paid: number;
}

export function FinancialOverview() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [earnings, setEarnings] = useState<MoneyStats>({ pending: 0, paid_last_30d: 0, total_paid: 0 });
  const [billing, setBilling] = useState<MoneyStats>({ pending: 0, paid_last_30d: 0, total_paid: 0 });

  useEffect(() => {
    if (!user) return;

    const load = async () => {
      setLoading(true);
      try {
        const now = new Date();
        const last30 = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000).toISOString();

        // Lawyer earnings (work I'm doing for others)
        const { data: payouts } = await supabase
          .from('lawyer_payouts')
          .select('amount,status,paid_at')
          .eq('lawyer_id', user.id);

        const earningsAgg: MoneyStats = (payouts || []).reduce(
          (acc, p: any) => {
            const amt = Number(p.amount || 0);
            if (p.status !== 'paid') acc.pending += amt;
            if (p.status === 'paid') {
              acc.total_paid += amt;
              if (p.paid_at && new Date(p.paid_at).toISOString() >= last30) acc.paid_last_30d += amt;
            }
            return acc;
          },
          { pending: 0, paid_last_30d: 0, total_paid: 0 }
        );

        // Client billing (work others are doing for me)
        // First, get my job ids
        const { data: myJobs } = await supabase
          .from('jobs')
          .select('id')
          .eq('posted_by', user.id);
        const myJobIds = (myJobs || []).map((j: any) => j.id);

        let billingAgg: MoneyStats = { pending: 0, paid_last_30d: 0, total_paid: 0 };
        if (myJobIds.length > 0) {
          const { data: bills } = await supabase
            .from('client_bills')
            .select('amount,status,paid_at')
            .in('job_id', myJobIds);

          billingAgg = (bills || []).reduce(
            (acc, b: any) => {
              const amt = Number(b.amount || 0);
              if (b.status !== 'paid') acc.pending += amt;
              if (b.status === 'paid') {
                acc.total_paid += amt;
                if (b.paid_at && new Date(b.paid_at).toISOString() >= last30) acc.paid_last_30d += amt;
              }
              return acc;
            },
            { pending: 0, paid_last_30d: 0, total_paid: 0 }
          );
        }

        setEarnings(earningsAgg);
        setBilling(billingAgg);
      } finally {
        setLoading(false);
      }
    };

    load();
  }, [user]);

  const { code: currencyCode } = useCurrency();
  const fmt = (n: number) => new Intl.NumberFormat(undefined, { style: 'currency', currency: currencyCode || 'AUD', maximumFractionDigits: 2 }).format(n);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <DollarSign className="h-4 w-4" /> Financial Overview
        </CardTitle>
        <CardDescription>Snapshot of earnings and client billing</CardDescription>
      </CardHeader>
      <CardContent>
        {loading ? (
          <div className="text-sm text-muted-foreground">Loading financials...</div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <h4 className="text-sm font-medium mb-2">Earnings (as Lawyer)</h4>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <Metric label="Pending" value={fmt(earnings.pending)} trend="" />
                <Metric label="Paid (30d)" value={fmt(earnings.paid_last_30d)} trend="" />
                <Metric label="Total Paid" value={fmt(earnings.total_paid)} trend="" />
              </div>
            </div>

            <div>
              <h4 className="text-sm font-medium mb-2">Client Billing (as Poster)</h4>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <Metric label="Outstanding" value={fmt(billing.pending)} trend="" />
                <Metric label="Paid (30d)" value={fmt(billing.paid_last_30d)} trend="" />
                <Metric label="Total Paid" value={fmt(billing.total_paid)} trend="" />
              </div>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function Metric({ label, value, trend }: { label: string; value: string; trend?: string }) {
  return (
    <div className="rounded-md border p-3 min-w-0">
      <div className="text-xs text-muted-foreground truncate">{label}</div>
      <div className="text-sm font-semibold truncate tabular-nums">{value}</div>
      {trend ? (
        <div className="flex items-center gap-1 text-xs text-muted-foreground mt-1 truncate">
          <TrendingUp className="h-3 w-3 shrink-0" /> {trend}
        </div>
      ) : null}
    </div>
  );
}
