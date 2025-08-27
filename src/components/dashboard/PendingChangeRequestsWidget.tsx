import React, { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useUserPendingChangeRequests, useApproveChangeRequest } from "@/hooks/useMatterChangeRequests";
import { useNavigate } from "react-router-dom";
import { FileText, DollarSign, Users } from "lucide-react";
import { formatDistanceToNow } from "date-fns";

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

interface PendingChangeRequestsWidgetProps {
  hideWhenEmpty?: boolean;
}

export function PendingChangeRequestsWidget({ hideWhenEmpty = true }: PendingChangeRequestsWidgetProps) {
  const navigate = useNavigate();
  const { data: requests = [], isLoading } = useUserPendingChangeRequests();
  const approveMutation = useApproveChangeRequest();
  const [submitting, setSubmitting] = useState<Record<string, boolean>>({});

  if (!isLoading && hideWhenEmpty && requests.length === 0) {
    return null;
  }

  const handleQuickApprove = async (requestId: string) => {
    try {
      setSubmitting((s) => ({ ...s, [requestId]: true }));
      await approveMutation.mutateAsync({ request_id: requestId, decision: 'approved' });
    } finally {
      setSubmitting((s) => ({ ...s, [requestId]: false }));
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Pending Change Requests</CardTitle>
        <CardDescription>Items awaiting your review</CardDescription>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="text-sm text-muted-foreground py-4">Loading…</div>
        ) : requests.length === 0 ? (
          <div className="text-sm text-muted-foreground py-4">No pending approvals.</div>
        ) : (
          <div className="space-y-3">
            {requests.slice(0, 5).map((req) => {
              const Icon = changeTypeIcons[req.change_payload.type as keyof typeof changeTypeIcons];
              const approved = req.approvals_received;
              const needed = req.approvals_needed;
              const isSubmitting = !!submitting[req.id];
              return (
                <div key={req.id} className="flex items-start justify-between p-3 border rounded-lg">
                  <div className="flex items-start gap-3">
                    <div className="p-2 rounded-lg bg-muted">
                      <Icon className="h-4 w-4" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <span className="font-medium text-sm">{changeTypeLabels[req.change_payload.type as keyof typeof changeTypeLabels]}</span>
                        <Badge variant="outline" className="text-xs">
                          {approved} / {needed} approvals
                        </Badge>
                      </div>
                      <div className="text-xs text-muted-foreground line-clamp-2">
                        {req.change_payload.reason}
                      </div>
                      <div className="text-[11px] text-muted-foreground mt-1">
                        Requested {formatDistanceToNow(new Date(req.created_at), { addSuffix: true })}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button size="sm" variant="outline" onClick={() => navigate(`/matters/${req.matter_id}`)}>
                      Review
                    </Button>
                    <Button size="sm" onClick={() => handleQuickApprove(req.id)} disabled={isSubmitting}>
                      {isSubmitting ? 'Approving…' : 'Approve'}
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
