import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { DollarSign } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { formatMoneyExact } from "@/utils/currency";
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

        interface Payout {
          amount: number;
          status: string;
          paid_at: string | null;
        }
        const earningsAgg: MoneyStats = (payouts || []).reduce(
          (acc, p: Payout) => {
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
        interface Job {
          id: string;
        }
        const myJobIds = (myJobs || []).map((j: Job) => j.id);

        let billingAgg: MoneyStats = { pending: 0, paid_last_30d: 0, total_paid: 0 };
        if (myJobIds.length > 0) {
          const { data: bills } = await supabase
            .from('client_bills')
            .select('amount,status,paid_at')
            .in('job_id', myJobIds);

          interface Bill {
            amount: number;
            status: string;
            paid_at: string | null;
          }
          billingAgg = (bills || []).reduce(
            (acc, b: Bill) => {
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

  const fmt = (n: number) => formatMoneyExact(n);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <DollarSign className="h-4 w-4" /> Financial Overview
        </CardTitle>
        <CardDescription>Snapshot of earnings and client billing</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {loading ? (
          <div className="text-sm text-muted-foreground">Loading financials...</div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <section>
              <h4 className="text-sm font-medium mb-3 md:mb-4">Earnings (as Lawyer)</h4>
              <div className="rounded-lg border">
                <ul className="divide-y">
                  <Metric label="Pending" value={fmt(earnings.pending)} />
                  <Metric label="Paid (30d)" value={fmt(earnings.paid_last_30d)} />
                  <Metric label="Total Paid" value={fmt(earnings.total_paid)} />
                </ul>
              </div>
            </section>

            <section>
              <h4 className="text-sm font-medium mb-3 md:mb-4">Client Billing (as Poster)</h4>
              <div className="rounded-lg border">
                <ul className="divide-y">
                  <Metric label="Outstanding" value={fmt(billing.pending)} />
                  <Metric label="Paid (30d)" value={fmt(billing.paid_last_30d)} />
                  <Metric label="Total Paid" value={fmt(billing.total_paid)} />
                </ul>
              </div>
            </section>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <li className="flex items-baseline justify-between p-4">
      <span className="text-sm text-muted-foreground">{label}</span>
      <span className="text-lg md:text-xl font-semibold tabular-nums">{value}</span>
    </li>
  );
}
