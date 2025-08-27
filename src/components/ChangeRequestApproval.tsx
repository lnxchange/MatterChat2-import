import React, { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { useApproveChangeRequest } from "@/hooks/useMatterChangeRequests";
import type { ChangeRequestWithApprovals, ApprovalDecision } from "@/types/domains/matter-change.types";
import { 
  CheckCircle, 
  XCircle, 
  AlertTriangle, 
  FileText, 
  DollarSign, 
  Users, 
  Calendar,
  User
} from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { useToast } from "@/hooks/use-toast";

const approvalSchema = z.object({
  decision: z.enum(['approved', 'rejected'] as const),
  comments: z.string().optional(),
}).superRefine((data, ctx) => {
  if (data.decision === 'rejected' && (!data.comments || data.comments.trim().length === 0)) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['comments'],
      message: 'Comments are required when rejecting.',
    });
  }
});

type FormData = z.infer<typeof approvalSchema>;

interface ChangeRequestApprovalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  changeRequest: ChangeRequestWithApprovals;
}

const changeTypeIcons = {
  matter_details: FileText,
  payment_milestones: DollarSign,
  billing_terms: DollarSign,
  participants: Users,
};

const changeTypeLabels = {
  matter_details: "Matter Details",
  payment_milestones: "Payment Milestones",
  billing_terms: "Billing Terms", 
  participants: "Team Members",
};

export function ChangeRequestApproval({
  open,
  onOpenChange,
  changeRequest,
}: ChangeRequestApprovalProps) {
  const approveChangeRequest = useApproveChangeRequest();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { toast } = useToast();

  const form = useForm<FormData>({
    resolver: zodResolver(approvalSchema),
    defaultValues: {
      comments: "",
    },
  });

  const watchedDecision = form.watch("decision");

  const onSubmit = async (data: FormData) => {
    setIsSubmitting(true);
    try {
      await approveChangeRequest.mutateAsync({
        request_id: changeRequest.id,
        decision: data.decision,
        comments: data.comments,
      });
      toast({
        title: "Decision submitted",
        description: `You ${data.decision} this change request.`,
      });
      form.reset();
      onOpenChange(false);
    } catch (error) {
      console.error('Error submitting approval:', error);
      toast({
        title: "Submission failed",
        description: "There was a problem submitting your decision.",
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const renderChangeDetails = () => {
    const { changes, type, reason, impact_description } = changeRequest.change_payload;
    const Icon = changeTypeIcons[type];

    return (
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <Icon className="h-4 w-4" />
            {changeTypeLabels[type]} Changes
          </CardTitle>
          <CardDescription>
            Requested by {changeRequest.requested_by.first_name} {changeRequest.requested_by.last_name}
            {' '}{formatDistanceToNow(new Date(changeRequest.created_at), { addSuffix: true })}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Reason */}
          <div>
            <h5 className="font-medium text-sm mb-1">Reason for Change</h5>
            <p className="text-sm text-muted-foreground">{reason}</p>
          </div>

          {/* Impact */}
          {impact_description && (
            <div>
              <h5 className="font-medium text-sm mb-1">Expected Impact</h5>
              <p className="text-sm text-muted-foreground">{impact_description}</p>
            </div>
          )}

          {/* Specific Changes */}
          {Object.keys(changes).length > 0 && (
            <div>
              <h5 className="font-medium text-sm mb-2">Proposed Changes</h5>
              <div className="space-y-2">
                {Object.entries(changes).map(([field, newValue]) => (
                  <div key={field} className="flex items-center justify-between p-2 bg-muted/50 rounded text-sm">
                    <span className="font-medium">{field.replace(/_/g, ' ')}:</span>
                    <Badge variant="outline">{String(newValue)}</Badge>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Approval Progress */}
          <div>
            <h5 className="font-medium text-sm mb-2">Approval Status</h5>
            <div className="flex items-center justify-between text-sm mb-2">
              <span className="text-muted-foreground">Progress</span>
              <span>
                {changeRequest.approvals_received} of {changeRequest.approvals_needed} required approvals
              </span>
            </div>
            
            {/* Existing Approvals */}
            {changeRequest.approvals.length > 0 && (
              <div className="space-y-2">
                {changeRequest.approvals.map((approval) => (
                  <div 
                    key={approval.id} 
                    className="flex items-center justify-between p-2 border rounded text-sm"
                  >
                    <div className="flex items-center gap-2">
                      {approval.decision === 'approved' ? (
                        <CheckCircle className="h-4 w-4 text-green-600" />
                      ) : (
                        <XCircle className="h-4 w-4 text-red-600" />
                      )}
                      <span className="font-medium">{approval.approver_role}</span>
                    </div>
                    <div className="text-right">
                      <div className="font-medium capitalize">{approval.decision}</div>
                      <div className="text-xs text-muted-foreground">
                        {formatDistanceToNow(new Date(approval.decided_at), { addSuffix: true })}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Review Change Request</DialogTitle>
          <DialogDescription>
            Review and approve or reject this change request. Your decision will be recorded and 
            the requester will be notified.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6">
          {/* Change Details */}
          {renderChangeDetails()}

          {/* Approval Form */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Your Decision</CardTitle>
              <CardDescription>
                Provide your approval decision and any additional comments
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Form {...form}>
                <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                  <FormField
                    control={form.control}
                    name="decision"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Decision *</FormLabel>
                        <Select onValueChange={field.onChange} defaultValue={field.value}>
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue placeholder="Select your decision" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="approved">
                              <div className="flex items-center gap-2">
                                <CheckCircle className="h-4 w-4 text-green-600" />
                                Approve Changes
                              </div>
                            </SelectItem>
                            <SelectItem value="rejected">
                              <div className="flex items-center gap-2">
                                <XCircle className="h-4 w-4 text-red-600" />
                                Reject Changes
                              </div>
                            </SelectItem>
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="comments"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>
                          Comments {watchedDecision === 'rejected' && <span className="text-red-600">*</span>}
                        </FormLabel>
                        <FormControl>
                          <Textarea
                            placeholder={
                              watchedDecision === 'approved' 
                                ? "Optional: Add any comments about your approval..."
                                : watchedDecision === 'rejected'
                                ? "Please explain why you're rejecting this change request..."
                                : "Add your comments..."
                            }
                            className="min-h-[80px]"
                            {...field}
                          />
                        </FormControl>
                        <FormDescription>
                          {watchedDecision === 'rejected' 
                            ? "Please provide a reason for rejection to help the requester understand your concerns"
                            : "Optional: Provide additional context or feedback about your decision"
                          }
                        </FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  {watchedDecision === 'rejected' && (
                    <div className="flex items-start gap-2 p-3 bg-yellow-50 border border-yellow-200 rounded-lg">
                      <AlertTriangle className="h-5 w-5 text-yellow-600 mt-0.5 shrink-0" />
                      <div className="text-sm">
                        <p className="font-medium text-yellow-800">Rejection Notice</p>
                        <p className="text-yellow-700">
                          This change request will be marked as rejected and the requester will be notified. 
                          They may submit a revised request if needed.
                        </p>
                      </div>
                    </div>
                  )}

                  <DialogFooter>
                    <Button 
                      type="button" 
                      variant="outline" 
                      onClick={() => onOpenChange(false)}
                      disabled={isSubmitting}
                    >
                      Cancel
                    </Button>
                    <Button 
                      type="submit" 
                      disabled={isSubmitting || !watchedDecision}
                      variant={watchedDecision === 'rejected' ? 'destructive' : 'default'}
                    >
                      {isSubmitting ? 'Submitting...' : 
                       watchedDecision === 'approved' ? 'Approve Changes' : 
                       watchedDecision === 'rejected' ? 'Reject Changes' : 
                       'Submit Decision'}
                    </Button>
                  </DialogFooter>
                </form>
              </Form>
            </CardContent>
          </Card>
        </div>
      </DialogContent>
    </Dialog>
  );
}
