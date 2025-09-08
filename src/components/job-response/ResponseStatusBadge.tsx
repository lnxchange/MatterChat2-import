import { Badge } from "@/components/ui/badge";
import { Clock } from "lucide-react";
import { JobResponseWithLawyer } from "@/types/domains/negotiation.types";

interface ResponseStatusBadgeProps {
  response: JobResponseWithLawyer;
}

interface StatusInfo {
  label: string;
  variant: "default" | "secondary" | "destructive" | "outline";
}

const ResponseStatusBadge = ({ response }: ResponseStatusBadgeProps) => {
  // Use the actual domain status instead of deprecated negotiationStatus
  const getStatusInfo = (status: string): StatusInfo => {
    switch (status) {
      case 'submitted':
        return { label: 'Submitted', variant: 'default' };
      case 'under_review':
        return { label: 'Under Review', variant: 'secondary' };
      case 'accepted':
        return { label: 'Accepted', variant: 'default' };
      case 'rejected':
        return { label: 'Rejected', variant: 'destructive' };
      case 'expired':
        return { label: 'Expired', variant: 'outline' };
      default:
        return { label: 'Unknown', variant: 'outline' };
    }
  };

  const statusInfo = getStatusInfo(response.status);

  return (
    <div className="flex items-center gap-2">
      <Badge variant={statusInfo.variant} className="text-xs">
        <Clock className="h-3 w-3 mr-1" />
        {statusInfo.label}
      </Badge>
      {response.negotiation_round > 1 && (
        <Badge variant="outline" className="text-xs">
          Round {response.negotiation_round}
        </Badge>
      )}
    </div>
  );
};

export default ResponseStatusBadge;