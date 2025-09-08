import { Badge } from "@/components/ui/badge";
import { Clock } from "lucide-react";
import { JobResponse } from "@/types/jobResponse";

interface ResponseStatusBadgeProps {
  response: JobResponse;
}

interface StatusInfo {
  variant: 'default' | 'destructive' | 'outline' | 'secondary';
  text: string;
}

const ResponseStatusBadge = ({ response }: ResponseStatusBadgeProps) => {
  const getStatusBadge = (): StatusInfo => {
    if (response.status === 'accepted') return { variant: 'default', text: 'Accepted' };
    if (response.status === 'rejected') return { variant: 'destructive', text: 'Rejected' };
    
    switch (response.negotiationStatus) {
      case 'accepted_awaiting_finalization':
        return { variant: 'default', text: 'Your Turn' };
      case 'awaiting_your_response':
        return { variant: 'default', text: 'Your Turn' };
      case 'awaiting_lawyer_response':
        return { variant: 'secondary', text: 'Awaiting Lawyer Response' };
      case 'new_response':
        return { variant: 'outline', text: 'New Response' };
      default:
        return { variant: 'outline', text: 'Submitted' };
    }
  };

  const statusInfo = getStatusBadge();

  return (
    <Badge variant={statusInfo.variant}>
      {(response.negotiationStatus === 'awaiting_your_response' || response.negotiationStatus === 'accepted_awaiting_finalization') && (
        <Clock className="h-3 w-3 mr-1" />
      )}
      {statusInfo.text}
    </Badge>
  );
};

export default ResponseStatusBadge;