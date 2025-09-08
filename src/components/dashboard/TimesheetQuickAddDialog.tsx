import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated?: (timesheetId: string) => void;
}

interface MatterOption {
  id: string;
  job_title: string;
}

export function TimesheetQuickAddDialog({ open, onOpenChange, onCreated }: Props) {
  const { user } = useAuth();
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [matters, setMatters] = useState<MatterOption[]>([]);

  const today = new Date();
  const defaultStart = new Date(today);
  defaultStart.setDate(today.getDate() - ((today.getDay() + 6) % 7)); // Monday of this week
  const defaultEnd = new Date(defaultStart);
  defaultEnd.setDate(defaultStart.getDate() + 6); // Sunday

  const [form, setForm] = useState({
    matter_id: "",
    period_start: defaultStart.toISOString().slice(0, 10),
    period_end: defaultEnd.toISOString().slice(0, 10),
    notes: "",
  });

  useEffect(() => {
    if (!open || !user) return;
    const loadMatters = async () => {
      const { data, error } = await supabase
        .from("matters")
        .select(`id, jobs:jobs!matters_job_id_fkey(id, job_title)`) // alias mapping
        .order("start_date", { ascending: false })
        .limit(50);
      if (error) {
        console.error(error);
        return;
      }
      interface Matter {
        id: string;
        jobs: {
          job_title: string;
        } | null;
      }
      const options: MatterOption[] = (data || []).map((m: Matter) => ({ id: m.id, job_title: m.jobs?.job_title || m.id }));
      setMatters(options);
    };
    loadMatters();
  }, [open, user]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from("timesheets")
        .insert({
          matter_id: form.matter_id,
          user_id: user.id,
          period_start: form.period_start,
          period_end: form.period_end,
          status: 'open',
          notes: form.notes || null,
        })
        .select('id')
        .single();
      if (error) throw error;
      toast({ title: "Timesheet created" });
      onOpenChange(false);
      onCreated?.(data!.id);
    } catch (err) {
      console.error(err);
      const error = err as { message: string };
      toast({ title: "Failed to create timesheet", description: error.message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>New Timesheet</DialogTitle>
          <DialogDescription>Define a period to start logging time.</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="space-y-1">
            <Label htmlFor="matter">Matter</Label>
            <select
              id="matter"
              className="w-full h-9 rounded-md border bg-background px-3 text-sm"
              value={form.matter_id}
              onChange={(e) => setForm({ ...form, matter_id: e.target.value })}
              required
            >
              <option value="" disabled>
                Select a matter
              </option>
              {matters.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.job_title}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label htmlFor="period_start">Period start</Label>
              <Input id="period_start" type="date" value={form.period_start} onChange={(e) => setForm({ ...form, period_start: e.target.value })} required />
            </div>
            <div className="space-y-1">
              <Label htmlFor="period_end">Period end</Label>
              <Input id="period_end" type="date" value={form.period_end} onChange={(e) => setForm({ ...form, period_end: e.target.value })} required />
            </div>
          </div>

          <div className="space-y-1">
            <Label htmlFor="notes">Notes</Label>
            <Textarea id="notes" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={loading}>
              {loading ? "Creating..." : "Create"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
