import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Badge } from "@/components/ui/badge";
import { ChevronDown, History } from "lucide-react";
import { JobResponse } from "@/types/jobResponse";
import PaymentProposalSection from "./PaymentProposalSection";
import TimelineSection from "./TimelineSection";

interface NegotiationHistorySectionProps {
  response: JobResponse;
}

const NegotiationHistorySection = ({ response }: NegotiationHistorySectionProps) => {
  const [isOpen, setIsOpen] = useState(false);
  
  if (!response.negotiationThread || response.negotiationThread.length <= 1) {
    return null;
  }

  // Get all previous responses (excluding the latest one)
  const previousResponses = response.negotiationThread.slice(0, -1);

  return (
    <Collapsible open={isOpen} onOpenChange={setIsOpen}>
      <CollapsibleTrigger asChild>
        <div className="flex items-center gap-2 p-3 bg-muted/30 rounded-lg cursor-pointer hover:bg-muted/50 transition-colors">
          <History className="h-4 w-4" />
          <span className="text-sm font-medium">
            Previous Exchanges ({previousResponses.length})
          </span>
          <ChevronDown className={`h-4 w-4 ml-auto transition-transform ${isOpen ? 'rotate-180' : ''}`} />
        </div>
      </CollapsibleTrigger>
      <CollapsibleContent className="mt-3">
        <div className="space-y-3">
          {previousResponses.map((prevResponse, index) => (
            <Card key={prevResponse.id} className="border-l-2 border-l-muted">
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-sm">
                    Exchange #{index + 1}
                  </CardTitle>
                  <div className="flex items-center gap-2">
                    <Badge variant="outline" className="text-xs">
                      {prevResponse.status}
                    </Badge>
                    <span className="text-xs text-muted-foreground">
                      {new Date(prevResponse.created_at).toLocaleDateString()}
                    </span>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="pt-0 space-y-3">
                <PaymentProposalSection response={prevResponse} />
                <TimelineSection response={prevResponse} />
                
                {prevResponse.counter_terms && (
                  <div>
                    <p className="text-xs text-muted-foreground mb-1">Counter Terms</p>
                    <p className="text-xs bg-muted p-2 rounded text-muted-foreground">
                      {prevResponse.counter_terms}
                    </p>
                  </div>
                )}

                {prevResponse.special_requirements && (
                  <div>
                    <p className="text-xs text-muted-foreground mb-1">Special Requirements</p>
                    <p className="text-xs bg-muted p-2 rounded text-muted-foreground">
                      {prevResponse.special_requirements}
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
};

export default NegotiationHistorySection;