import React from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Separator } from "@/components/ui/separator";
import { Progress } from "@/components/ui/progress";
import type { ChangeRequestWithApprovals } from "@/types/domains/matter-change.types";
import { 
  FileText, 
  DollarSign, 
  Users, 
  Calendar, 
  Clock, 
  CheckCircle, 
  XCircle, 
  AlertCircle,
  User,
  ChevronRight
} from "lucide-react";
import { formatDistanceToNow } from "date-fns";

interface ChangeRequestCardProps {
  changeRequest: ChangeRequestWithApprovals;
  onViewDetails: (requestId: string) => void;
  onApprove?: (requestId: string) => void;
  onImplement?: (requestId: string) => void;
  currentUserId: string;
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

const statusColors = {
  proposed: "bg-blue-100 text-blue-800 border-blue-200",
  under_review: "bg-yellow-100 text-yellow-800 border-yellow-200",
  approved: "bg-green-100 text-green-800 border-green-200",
  rejected: "bg-red-100 text-red-800 border-red-200",
  implemented: "bg-gray-100 text-gray-800 border-gray-200",
};

const statusIcons = {
  proposed: AlertCircle,
  under_review: Clock,
  approved: CheckCircle,
  rejected: XCircle,
  implemented: CheckCircle,
};

export function ChangeRequestCard({
  changeRequest,
  onViewDetails,
  onApprove,
  onImplement,
  currentUserId,
}: ChangeRequestCardProps) {
  const Icon = changeTypeIcons[changeRequest.change_payload.type];
  const StatusIcon = statusIcons[changeRequest.status];
  
  const approvalProgress = changeRequest.approvals_needed > 0 
    ? (changeRequest.approvals_received / changeRequest.approvals_needed) * 100 
    : 0;

  const canApprove = changeRequest.can_approve && changeRequest.status === 'under_review';
  const canImplement = changeRequest.can_implement && changeRequest.status === 'approved';
  
  const isOwnRequest = changeRequest.requested_by_user_id === currentUserId;

  const renderChangeSummary = () => {
    const { changes } = changeRequest.change_payload;
    const changeKeys = Object.keys(changes);
    
    if (changeKeys.length === 0) {
      return <span className="text-muted-foreground">No specific changes defined</span>;
    }

    if (changeKeys.length === 1) {
      return <span>Updates <strong>{changeKeys[0].replace(/_/g, ' ')}</strong></span>;
    }

    return (
      <span>
        Updates <strong>{changeKeys.length} fields</strong>: {changeKeys.slice(0, 2).join(', ')}
        {changeKeys.length > 2 && ` and ${changeKeys.length - 2} more`}
      </span>
    );
  };

  return (
    <Card className="hover:shadow-md transition-shadow">
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between">
          <div className="flex items-start gap-3 flex-1">
            <div className="p-2 rounded-lg bg-muted">
              <Icon className="h-4 w-4" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-1">
                <CardTitle className="text-base truncate">
                  {changeTypeLabels[changeRequest.change_payload.type]}
                </CardTitle>
                <Badge 
                  variant="outline" 
                  className={statusColors[changeRequest.status]}
                >
                  <StatusIcon className="h-3 w-3 mr-1" />
                  {changeRequest.status.replace(/_/g, ' ')}
                </Badge>
              </div>
              <CardDescription className="text-sm">
                {renderChangeSummary()}
              </CardDescription>
            </div>
          </div>
          
          {isOwnRequest && (
            <Badge variant="secondary" className="text-xs">
              <User className="h-3 w-3 mr-1" />
              Your request
            </Badge>
          )}
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {/* Reason */}
        <div>
          <p className="text-sm text-muted-foreground line-clamp-2">
            {changeRequest.change_payload.reason}
          </p>
        </div>

        {/* Approval Progress */}
        {changeRequest.status !== 'implemented' && changeRequest.status !== 'rejected' && (
          <div className="space-y-2">
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Approval Progress</span>
              <span className="font-medium">
                {changeRequest.approvals_received} of {changeRequest.approvals_needed} required
              </span>
            </div>
            <Progress value={approvalProgress} className="h-2" />
            
            {/* Show recent approvals */}
            {changeRequest.approvals.length > 0 && (
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <div className="flex -space-x-1">
                  {changeRequest.approvals.slice(0, 3).map((approval, index) => (
                    <div
                      key={approval.id}
                      className={`w-6 h-6 rounded-full border-2 border-background flex items-center justify-center ${
                        approval.decision === 'approved' 
                          ? 'bg-green-100 text-green-600' 
                          : 'bg-red-100 text-red-600'
                      }`}
                      title={`${approval.decision} by ${approval.approver_role}`}
                    >
                      {approval.decision === 'approved' ? (
                        <CheckCircle className="h-3 w-3" aria-label="Approved" />
                      ) : (
                        <XCircle className="h-3 w-3" aria-label="Rejected" />
                      )}
                    </div>
                  ))}
                  {changeRequest.approvals.length > 3 && (
                    <div className="w-6 h-6 rounded-full border-2 border-background bg-muted flex items-center justify-center text-xs">
                      +{changeRequest.approvals.length - 3}
                    </div>
                  )}
                </div>
                {changeRequest.approvals.length > 0 && (
                  <span>
                    Last activity {formatDistanceToNow(new Date(changeRequest.approvals[0].decided_at), { addSuffix: true })}
                  </span>
                )}
              </div>
            )}
          </div>
        )}

        <Separator />

        {/* Footer */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Avatar className="h-6 w-6">
              <AvatarFallback className="text-xs">
                {changeRequest.requested_by.first_name?.[0]}
                {changeRequest.requested_by.last_name?.[0]}
              </AvatarFallback>
            </Avatar>
            <span>
              {changeRequest.requested_by.first_name} {changeRequest.requested_by.last_name}
            </span>
            <span>•</span>
            <span>{formatDistanceToNow(new Date(changeRequest.created_at), { addSuffix: true })}</span>
          </div>

          <div className="flex items-center gap-2">
            {canApprove && onApprove && (
              <Button
                size="sm"
                variant="outline"
                onClick={(e) => {
                  e.stopPropagation();
                  onApprove(changeRequest.id);
                }}
              >
                <CheckCircle className="h-4 w-4 mr-1" />
                Approve
              </Button>
            )}
            
            {canImplement && onImplement && (
              <Button
                size="sm"
                onClick={(e) => {
                  e.stopPropagation();
                  onImplement(changeRequest.id);
                }}
              >
                <CheckCircle className="h-4 w-4 mr-1" />
                Implement
              </Button>
            )}

            <Button 
              size="sm" 
              variant="ghost"
              onClick={() => onViewDetails(changeRequest.id)}
              className="text-muted-foreground hover:text-foreground"
            >
              View Details
              <ChevronRight className="h-4 w-4 ml-1" />
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}