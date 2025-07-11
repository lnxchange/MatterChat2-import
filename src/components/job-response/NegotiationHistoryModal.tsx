import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { History } from "lucide-react";
import { JobResponse } from "@/types/jobResponse";

interface NegotiationHistoryModalProps {
  response: JobResponse;
}

const NegotiationHistoryModal = ({ response }: NegotiationHistoryModalProps) => {
  if (!response.negotiationThread || !response.threadCount || response.threadCount <= 1) {
    return null;
  }

  return (
    <div className="border-t pt-4">
      <Dialog>
        <DialogTrigger asChild>
          <Button variant="outline" size="sm">
            <History className="h-4 w-4 mr-2" />
            View Negotiation History ({response.threadCount} exchanges)
          </Button>
        </DialogTrigger>
        <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Negotiation History</DialogTitle>
            <DialogDescription>
              Complete negotiation thread with {response.profiles.first_name} {response.profiles.last_name}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            {response.negotiationThread.map((threadResponse, index) => (
              <div key={threadResponse.id} className="border rounded-lg p-4">
                <div className="flex justify-between items-start mb-3">
                  <div>
                    <Badge variant="outline" className="mb-2">
                      Exchange #{index + 1}
                    </Badge>
                    <p className="text-sm text-muted-foreground">
                      {new Date(threadResponse.created_at).toLocaleString()}
                    </p>
                  </div>
                  <Badge variant={threadResponse.status === 'accepted' ? 'default' : 
                                threadResponse.status === 'rejected' ? 'destructive' : 'secondary'}>
                    {threadResponse.status}
                  </Badge>
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                  <div>
                    <p className="font-medium">Payment: {threadResponse.payment_type}</p>
                    <p>
                      {threadResponse.payment_type === "hourly" 
                        ? `$${threadResponse.proposed_rate}/hour`
                        : `$${threadResponse.fixed_price_amount?.toLocaleString()} fixed`
                      }
                    </p>
                  </div>
                  {threadResponse.estimated_hours && (
                    <div>
                      <p className="font-medium">Hours: {threadResponse.estimated_hours}</p>
                    </div>
                  )}
                  {threadResponse.counter_terms && (
                    <div className="md:col-span-2">
                      <p className="font-medium">Terms:</p>
                      <p className="text-muted-foreground">{threadResponse.counter_terms}</p>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default NegotiationHistoryModal;