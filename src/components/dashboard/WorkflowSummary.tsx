import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { CalendarClock, ListChecks } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

export function WorkflowSummary() {
  const { toast } = useToast();

  const handleSetup = () => {
    toast({
      title: "Milestones & Timesheets",
      description: "I'll set up the database tables for milestones and timesheets next. Please approve when prompted.",
    });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Upcoming Workflow</CardTitle>
        <CardDescription>Key dates to keep you on track</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="rounded-md border p-4 flex items-start gap-3">
          <CalendarClock className="h-5 w-5 text-muted-foreground" />
          <div className="space-y-1">
            <p className="text-sm">No upcoming milestones or timesheet deadlines yet.</p>
            <p className="text-xs text-muted-foreground">Enable milestone tracking and timesheets to see upcoming due dates here.</p>
            <Button size="sm" variant="outline" className="mt-2" onClick={handleSetup}>
              <ListChecks className="h-4 w-4 mr-1" /> Set up now
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
