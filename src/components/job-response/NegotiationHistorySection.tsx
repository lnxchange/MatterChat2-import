import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { ChevronDown, ChevronUp } from "lucide-react";
import { JobResponse } from "@/types/jobResponse";
import { Badge } from "@/components/ui/badge";
import { formatDistanceToNow } from "date-fns";

interface NegotiationHistorySectionProps {
  response: JobResponse;
}

const NegotiationHistorySection = ({ response }: NegotiationHistorySectionProps) => {
  const [isOpen, setIsOpen] = useState(false);
  
  const negotiationThread = response.negotiationThread || [];
  // Exclude the current active response from history to avoid duplication
  const historyThread = negotiationThread.slice(0, -1).reverse(); // Show newest first, excluding current
  const hasHistory = historyThread.length > 0;

  if (!hasHistory) {
    return null;
  }

  const formatPrice = (resp: JobResponse) => {
    if (resp.payment_type === "fixed_price") {
      return `$${resp.fixed_price_amount?.toLocaleString() || 0}`;
    }
    if (resp.payment_type === "hourly" && resp.proposed_rate) {
      const total = resp.estimated_hours ? resp.proposed_rate * resp.estimated_hours : 0;
      return `$${resp.proposed_rate}/hr${resp.estimated_hours ? ` (Est. $${total.toLocaleString()})` : ''}`;
    }
    return "Not specified";
  };

  const getRoundType = (round: JobResponse, originalIndex: number) => {
    if (originalIndex === 0) return "Initial Response";
    return round.response_type === "counter_offer" ? `Counter Offer ${round.negotiation_round || originalIndex + 1}` : "Response";
  };

  const getResponseAuthor = (round: JobResponse) => {
    // Check if this is a job poster's counter-offer (response_type is counter_offer and it's not from lawyer)
    if (round.response_type === "counter_offer" && !round.lawyer_id) {
      return "Job Poster";
    }
    // Otherwise it's from the lawyer
    return round.profiles ? `${round.profiles.first_name} ${round.profiles.last_name}` : "Lawyer";
  };

  return (
    <div className="border-t pt-4">
      <Collapsible open={isOpen} onOpenChange={setIsOpen}>
        <CollapsibleTrigger asChild>
          <Button variant="ghost" size="sm" className="flex items-center gap-2 p-0 h-auto">
            {isOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
            <span className="text-sm text-muted-foreground">
              View Negotiation History ({historyThread.length} previous round{historyThread.length !== 1 ? 's' : ''})
            </span>
          </Button>
        </CollapsibleTrigger>
        
        <CollapsibleContent className="pt-4">
          <div className="space-y-4">
            {historyThread.map((round, historyIndex) => {
              // Calculate original index in the full thread
              const originalIndex = negotiationThread.length - 2 - historyIndex;
              const roundType = getRoundType(round, originalIndex);
              const author = getResponseAuthor(round);
              
              return (
                <div
                  key={round.id}
                  className="p-4 rounded-lg border border-muted bg-muted/30"
                >
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2">
                      <h4 className="font-medium text-sm">{roundType}</h4>
                      <Badge variant="secondary" className="text-xs">
                        by {author}
                      </Badge>
                    </div>
                    <span className="text-xs text-muted-foreground">
                      {formatDistanceToNow(new Date(round.created_at), { addSuffix: true })}
                    </span>
                  </div>
                  
                  <div className="grid grid-cols-2 gap-4 text-sm">
                    <div>
                      <span className="text-muted-foreground">Price: </span>
                      <span className="font-medium">{formatPrice(round)}</span>
                    </div>
                    <div>
                      <span className="text-muted-foreground">Payment: </span>
                      <span className="font-medium capitalize">{round.payment_type?.replace('_', ' ')}</span>
                    </div>
                    {round.payment_terms && (
                      <div className="col-span-2">
                        <span className="text-muted-foreground">Terms: </span>
                        <span className="font-medium">{round.payment_terms}</span>
                      </div>
                    )}
                    {round.proposed_start_date && (
                      <div>
                        <span className="text-muted-foreground">Start: </span>
                        <span className="font-medium">
                          {new Date(round.proposed_start_date).toLocaleDateString()}
                        </span>
                      </div>
                    )}
                    {round.estimated_delivery_date && (
                      <div>
                        <span className="text-muted-foreground">Delivery: </span>
                        <span className="font-medium">
                          {new Date(round.estimated_delivery_date).toLocaleDateString()}
                        </span>
                      </div>
                    )}
                    {round.counter_terms && (
                      <div className="col-span-2">
                        <span className="text-muted-foreground">Notes: </span>
                        <span className="font-medium">{round.counter_terms}</span>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </CollapsibleContent>
      </Collapsible>
    </div>
  );
};

export default NegotiationHistorySection;