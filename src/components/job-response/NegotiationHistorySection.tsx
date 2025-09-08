import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { ChevronDown, ChevronUp } from "lucide-react";
import { JobResponseWithLawyer } from "@/types/domains/negotiation.types";
import { Badge } from "@/components/ui/badge";
import { formatDistanceToNow } from "date-fns";

interface NegotiationHistorySectionProps {
  response: JobResponseWithLawyer;
}

const NegotiationHistorySection = ({ response }: NegotiationHistorySectionProps) => {
  const [isExpanded, setIsExpanded] = useState(false);
  
  // negotiationThread not available in domain types - simplified approach
  const hasHistory = response.negotiation_round > 1;

  if (!hasHistory) {
    return null;
  }

  return (
    <Collapsible open={isExpanded} onOpenChange={setIsExpanded}>
      <CollapsibleTrigger asChild>
        <Button variant="ghost" className="w-full justify-between p-0">
          <span className="text-sm font-medium">Negotiation History</span>
          {isExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
        </Button>
      </CollapsibleTrigger>
      <CollapsibleContent className="space-y-2 mt-2">
        <div className="text-sm text-muted-foreground">
          <Badge variant="outline" className="mb-2">
            Round {response.negotiation_round}
          </Badge>
          <p>Current round in negotiation sequence</p>
          <p className="text-xs mt-1">
            Last updated {formatDistanceToNow(new Date(response.updated_at))} ago
          </p>
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
};

export default NegotiationHistorySection;