export const getNegotiationStatus = (responses: any[]): string => {
  if (responses.length === 0) return "Not Responded";
  
  const latest = responses[responses.length - 1];
  switch (latest.status) {
    case "submitted": return "Awaiting Review";
    case "accepted": return "Accepted";
    case "rejected": return "Rejected";
    default: return "Under Review";
  }
};

export const getNegotiationStatusColor = (status: string): "default" | "secondary" | "outline" | "destructive" => {
  switch (status) {
    case "Accepted": return "default";
    case "Awaiting Review": return "secondary";
    case "Under Review": return "secondary";
    case "Rejected": return "destructive";
    default: return "outline";
  }
};

export const getStatusColor = (status: string): "default" | "secondary" | "outline" | "destructive" => {
  switch (status) {
    case 'accepted': return 'default';
    case 'submitted': return 'secondary';
    case 'under_review': return 'outline';
    case 'rejected': return 'destructive';
    default: return 'outline';
  }
};