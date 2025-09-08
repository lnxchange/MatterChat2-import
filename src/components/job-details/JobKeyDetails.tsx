import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { DollarSign, Clock } from "lucide-react";

interface Milestone {
  id: string;
  order_index: number;
  title: string;
  status: 'completed' | 'in_progress' | 'pending';
  amount: number;
  due_date: string | null;
  release_trigger: string | null;
  released_at: string | null;
}

interface Job {
  practice_area_required: string;
  matter_complexity: string;
  client_payment_contingent: boolean;
  fee_split_enabled: boolean;
  payment_type: 'hourly' | 'fixed_price';
  hourly_rate: number | null;
  fixed_budget: number | null;
  payment_terms: string | null;
  milestones: Milestone[];
  estimated_hours: number | null;
}

interface JobKeyDetailsProps {
  job: Job;
}

export const JobKeyDetails = ({ job }: JobKeyDetailsProps) => {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">Key Details</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-center">
          <Badge variant="outline" className="mr-2">{job.practice_area_required}</Badge>
        </div>
        <div className="flex items-center">
          <Badge variant="outline">{job.matter_complexity} complexity</Badge>
        </div>

        {/* Advanced Billing Flags */}
        {(job.client_payment_contingent || job.fee_split_enabled) && (
          <div className="flex flex-wrap gap-2">
            {job.client_payment_contingent && (
              <Badge variant="secondary">Client-payment contingent</Badge>
            )}
            {job.fee_split_enabled && (
              <Badge variant="secondary">Fee split enabled</Badge>
            )}
          </div>
        )}
        
        {/* Payment Information */}
        {job.payment_type && (
          <div className="space-y-3">
            <div className="flex items-start space-x-2">
              <DollarSign className="h-4 w-4 mt-0.5 text-muted-foreground flex-shrink-0" />
              <div className="space-y-2 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium text-sm">Payment:</span>
                  <Badge variant="outline">
                    {job.payment_type === 'hourly' ? 'Hourly Rate' : 
                     job.payment_type === 'fixed_price' ? 'Fixed Price' : 'Open to Offer'}
                  </Badge>
                </div>
                
                {job.payment_type === 'hourly' && job.hourly_rate && (
                  <div className="text-lg font-semibold text-primary">
                    ${job.hourly_rate.toLocaleString()}/hour
                  </div>
                )}
                
                {job.payment_type === 'fixed_price' && job.fixed_budget && (
                  <div className="text-lg font-semibold text-primary">
                    ${job.fixed_budget.toLocaleString()}
                  </div>
                )}
                
                {job.payment_terms && (
                  <div className="text-sm text-muted-foreground">
                    Terms: {job.payment_terms}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
        
        {/* Enhanced Milestones for fixed-price jobs */}
        {job.payment_type === 'fixed_price' && job.milestones && job.milestones.length > 0 && (
          <div className="space-y-3">
            <div className="flex items-center space-x-2">
              <DollarSign className="h-4 w-4 text-muted-foreground flex-shrink-0" />
              <span className="font-medium text-sm">Payment Milestones:</span>
            </div>
            <div className="ml-6 space-y-3">
              {job.milestones
                .sort((a: Milestone, b: Milestone) => a.order_index - b.order_index)
                .map((milestone: Milestone) => (
                  <div key={milestone.id} className="border rounded-lg p-3 bg-muted/30">
                    <div className="flex items-center justify-between mb-2">
                      <div className="font-medium text-sm">{milestone.title}</div>
                      <Badge 
                        variant={milestone.status === 'completed' ? 'default' : 
                                milestone.status === 'in_progress' ? 'secondary' : 'outline'}
                        className="text-xs"
                      >
                        {milestone.status}
                      </Badge>
                    </div>
                    <div className="text-sm text-muted-foreground">
                      ${milestone.amount.toLocaleString()}
                      {milestone.due_date && (
                        <span> • Due: {new Date(milestone.due_date).toLocaleDateString()}</span>
                      )}
                    </div>
                    <div className="text-xs text-muted-foreground mt-1">
                      Trigger: {milestone.release_trigger?.replace(/_/g, ' ') || 'on approval'}
                      {milestone.released_at ? ` • Released: ${new Date(milestone.released_at).toLocaleDateString()}` : ''}
                    </div>
                  </div>
                ))}
            </div>
          </div>
        )}
        
        {job.estimated_hours && (
          <div className="flex items-center">
            <Clock className="h-4 w-4 mr-2 text-muted-foreground" />
            <span>{job.estimated_hours} hours estimated</span>
          </div>
        )}
      </CardContent>
    </Card>
  );
};