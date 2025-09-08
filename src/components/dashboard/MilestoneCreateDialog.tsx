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
  onCreated?: () => void;
}

interface MatterOption {
  id: string;
  job_title: string;
}

export function MilestoneCreateDialog({ open, onOpenChange, onCreated }: Props) {
  const { user } = useAuth();
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [matters, setMatters] = useState<MatterOption[]>([]);

  const [form, setForm] = useState({
    matter_id: "",
    title: "",
    due_date: "",
    description: "",
    amount: "",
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
      interface MilestonePayload {
        matter_id: string | null;
        job_id: null;
        title: string;
        description: string | null;
        due_date: string | null;
        amount: number | null;
        created_by: string;
      }
      const payload: MilestonePayload = {
        matter_id: form.matter_id || null,
        job_id: null,
        title: form.title,
        description: form.description || null,
        due_date: form.due_date ? new Date(form.due_date).toISOString() : null,
        amount: form.amount ? Number(form.amount) : null,
        created_by: user.id,
      };
      const { error } = await supabase.from("matter_milestones").insert(payload);
      if (error) throw error;
      toast({ title: "Milestone created" });
      onOpenChange(false);
      onCreated?.();
    } catch (err) {
      console.error(err);
      const error = err as { message: string };
      toast({ title: "Failed to create milestone", description: error.message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>New Milestone</DialogTitle>
          <DialogDescription>Track upcoming deliverables for a matter.</DialogDescription>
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

          <div className="space-y-1">
            <Label htmlFor="title">Title</Label>
            <Input id="title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label htmlFor="due_date">Due date</Label>
              <Input id="due_date" type="date" value={form.due_date} onChange={(e) => setForm({ ...form, due_date: e.target.value })} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="amount">Amount (optional)</Label>
              <Input id="amount" type="number" step="0.01" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} />
            </div>
          </div>

          <div className="space-y-1">
            <Label htmlFor="description">Description</Label>
            <Textarea id="description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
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
