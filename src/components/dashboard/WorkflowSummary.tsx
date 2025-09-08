import { useEffect, useState, useCallback } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { CalendarClock, ListChecks, Flag, Timer } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { MilestoneCreateDialog } from "@/components/dashboard/MilestoneCreateDialog";
import { TimesheetQuickAddDialog } from "@/components/dashboard/TimesheetQuickAddDialog";

interface Milestone {
  id: string;
  title: string;
  due_date: string | null;
  status: string;
}

interface Timesheet {
  id: string;
  period_start: string;
  period_end: string;
  status: string;
  total_hours: number;
  total_amount: number;
}

export function WorkflowSummary() {
  const { toast } = useToast();
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [milestones, setMilestones] = useState<Milestone[]>([]);
  const [nextTimesheet, setNextTimesheet] = useState<Timesheet | null>(null);
  const [milestoneOpen, setMilestoneOpen] = useState(false);
  const [timesheetOpen, setTimesheetOpen] = useState(false);

  const fetchData = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const nowIso = new Date().toISOString();

      const [msRes, tsRes] = await Promise.all([
        supabase
          .from('matter_milestones')
          .select('id, title, due_date, status')
          .gte('due_date', nowIso)
          .order('due_date', { ascending: true })
          .limit(5),
        supabase
          .from('timesheets')
          .select('id, period_start, period_end, status, total_hours, total_amount')
          .eq('user_id', user.id)
          .in('status', ['open', 'submitted'])
          .order('period_end', { ascending: true })
          .limit(1)
      ]);

      if (msRes.error) console.error('Milestones error', msRes.error);
      if (tsRes.error) console.error('Timesheets error', tsRes.error);

      setMilestones(msRes.data || []);
      setNextTimesheet(tsRes.data?.[0] || null);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    fetchData();
  }, [user, fetchData]);

  const empty = !milestones.length && !nextTimesheet;

  const handleSetup = () => {
    toast({
      title: "Milestones & Timesheets",
      description: "Schema created. Next, we can add creation forms and approval flows.",
    });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Upcoming Workflow</CardTitle>
        <CardDescription>Key dates and deadlines to stay on track</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="flex justify-end gap-2 mb-3">
          <Button size="sm" variant="outline" onClick={() => setMilestoneOpen(true)}>
            Add Milestone
          </Button>
          <Button size="sm" variant="outline" onClick={() => setTimesheetOpen(true)}>
            New Timesheet
          </Button>
        </div>

        {loading ? (
          <div className="text-sm text-muted-foreground">Loading workflow...</div>
        ) : empty ? (
          <div className="rounded-md border p-4 flex items-start gap-3">
            <CalendarClock className="h-5 w-5 text-muted-foreground" />
            <div className="space-y-1">
              <p className="text-sm">No upcoming milestones or timesheet deadlines yet.</p>
              <p className="text-xs text-muted-foreground">Start tracking milestones and timesheets to see them here.</p>
              <Button size="sm" variant="outline" className="mt-2" onClick={() => setMilestoneOpen(true)}>
                <ListChecks className="h-4 w-4 mr-1" /> Add first milestone
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {milestones.length > 0 && (
              <div>
                <div className="text-xs font-medium mb-2 flex items-center gap-2">
                  <Flag className="h-3.5 w-3.5" /> Next Milestones
                </div>
                <div className="space-y-2">
                  {milestones.map(m => (
                    <div key={m.id} className="rounded-md border p-3 text-sm flex items-center justify-between">
                      <div className="space-y-0.5">
                        <div className="font-medium">{m.title}</div>
                        <div className="text-xs text-muted-foreground">Due {m.due_date ? new Date(m.due_date).toLocaleDateString() : 'TBA'}</div>
                      </div>
                      <div className="text-xs text-muted-foreground capitalize">{m.status}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {nextTimesheet && (
              <div>
                <div className="text-xs font-medium mb-2 flex items-center gap-2">
                  <Timer className="h-3.5 w-3.5" /> Next Timesheet
                </div>
                <div className="rounded-md border p-3 text-sm flex items-center justify-between">
                  <div className="space-y-0.5">
                    <div className="font-medium">Period ends {new Date(nextTimesheet.period_end).toLocaleDateString()}</div>
                    <div className="text-xs text-muted-foreground">
                      {nextTimesheet.total_hours}h logged • ${nextTimesheet.total_amount.toFixed(2)}
                    </div>
                  </div>
                  <div className="text-xs text-muted-foreground capitalize">{nextTimesheet.status}</div>
                </div>
              </div>
            )}
          </div>
        )}

        <MilestoneCreateDialog open={milestoneOpen} onOpenChange={setMilestoneOpen} onCreated={fetchData} />
        <TimesheetQuickAddDialog open={timesheetOpen} onOpenChange={setTimesheetOpen} onCreated={() => fetchData()} />
      </CardContent>
    </Card>
  );
}
