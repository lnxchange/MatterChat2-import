import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Check, X, Reply, MessageSquare, FileText, Calendar, History, Clock } from "lucide-react";
import { useState } from "react";

interface JobResponse {
  id: string;
  payment_type: string;
  proposed_rate: number;
  fixed_price_amount: number;
  estimated_hours: number;
  proposed_start_date: string;
  estimated_delivery_date: string;
  payment_terms: string;
  counter_terms: string;
  special_requirements: string;
  status: string;
  created_at: string;
  lawyer_id: string;
  negotiationStatus?: string;
  threadCount?: number;
  negotiationThread?: JobResponse[];
  profiles: {
    id: string;
    user_id: string;
    first_name: string;
    last_name: string;
    practice_areas: string[];
    rating_score: number;
    review_count: number;
    practice_description: string;
  };
}

interface JobResponseCardProps {
  response: JobResponse;
  onAccept: (responseId: string, lawyerId: string) => void;
  onReject: (responseId: string) => void;
  onCounterOffer: (response: JobResponse) => void;
  onMessage: (response: JobResponse) => void;
  onViewProfile: (lawyerId: string) => void;
  processingResponse: string | null;
}

const JobResponseCard = ({
  response,
  onAccept,
  onReject,
  onCounterOffer,
  onMessage,
  onViewProfile,
  processingResponse
}: JobResponseCardProps) => {
  const [showHistory, setShowHistory] = useState(false);

  const getStatusBadge = () => {
    if (response.status === 'accepted') return { variant: 'default', text: 'Accepted' };
    if (response.status === 'rejected') return { variant: 'destructive', text: 'Rejected' };
    
    switch (response.negotiationStatus) {
      case 'awaiting_your_response':
        return { variant: 'default', text: 'Your Turn' };
      case 'awaiting_their_response':
        return { variant: 'secondary', text: 'Awaiting Response' };
      case 'new_response':
        return { variant: 'outline', text: 'New Response' };
      default:
        return { variant: 'outline', text: 'Submitted' };
    }
  };

  const statusInfo = getStatusBadge();
  const showActions = response.status === 'submitted' && response.negotiationStatus === 'awaiting_your_response';

  return (
    <Card key={response.id} className="border-l-4 border-l-primary animate-fade-in">
      <CardHeader>
        <div className="flex items-start justify-between">
          <div>
            <CardTitle className="text-lg">
              {response.profiles.first_name} {response.profiles.last_name}
            </CardTitle>
            <CardDescription className="flex items-center gap-2">
              <span>Latest: {new Date(response.created_at).toLocaleDateString()}</span>
              {response.threadCount && response.threadCount > 1 && (
                <Badge variant="outline" className="text-xs">
                  <History className="h-3 w-3 mr-1" />
                  {response.threadCount} exchanges
                </Badge>
              )}
            </CardDescription>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant={statusInfo.variant as any}>
              {response.negotiationStatus === 'awaiting_your_response' && (
                <Clock className="h-3 w-3 mr-1" />
              )}
              {statusInfo.text}
            </Badge>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Proposal Details */}
        <div className="space-y-4">
          {/* Payment Information */}
          <div className="bg-muted/50 p-4 rounded-lg">
            <h4 className="font-medium mb-3">Payment Proposal</h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <p className="text-sm text-muted-foreground">Payment Type</p>
                <p className="font-medium capitalize">{response.payment_type}</p>
              </div>
              
              {response.payment_type === "hourly" ? (
                <div>
                  <p className="text-sm text-muted-foreground">Hourly Rate</p>
                  <p className="font-medium">${response.proposed_rate}/hour</p>
                </div>
              ) : (
                <div>
                  <p className="text-sm text-muted-foreground">Fixed Price</p>
                  <p className="font-medium">${response.fixed_price_amount?.toLocaleString()}</p>
                </div>
              )}
              
              {response.estimated_hours && (
                <div>
                  <p className="text-sm text-muted-foreground">Estimated Hours</p>
                  <p className="font-medium">{response.estimated_hours} hours</p>
                </div>
              )}
              
              {response.payment_terms && (
                <div>
                  <p className="text-sm text-muted-foreground">Payment Terms</p>
                  <p className="font-medium">{response.payment_terms}</p>
                </div>
              )}
            </div>
          </div>

          {/* Timeline Information */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {response.proposed_start_date && (
              <div className="flex items-center gap-2">
                <Calendar className="h-4 w-4 text-muted-foreground" />
                <div>
                  <p className="text-sm text-muted-foreground">Proposed Start Date</p>
                  <p className="font-medium">
                    {new Date(response.proposed_start_date).toLocaleDateString()}
                  </p>
                </div>
              </div>
            )}
            
            {response.estimated_delivery_date && (
              <div className="flex items-center gap-2">
                <Calendar className="h-4 w-4 text-muted-foreground" />
                <div>
                  <p className="text-sm text-muted-foreground">Estimated Delivery</p>
                  <p className="font-medium">
                    {new Date(response.estimated_delivery_date).toLocaleDateString()}
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Counter Terms */}
        {response.counter_terms && (
          <div>
            <p className="text-sm text-muted-foreground mb-2">Counter Terms</p>
            <p className="text-sm bg-muted p-3 rounded">{response.counter_terms}</p>
          </div>
        )}

        {/* Special Requirements */}
        {response.special_requirements && (
          <div>
            <p className="text-sm text-muted-foreground mb-2">Special Requirements</p>
            <p className="text-sm bg-muted p-3 rounded">{response.special_requirements}</p>
          </div>
        )}

        {/* Lawyer Info - ratings hidden for members */}
        <div className="border-t pt-4">
          <div>
            <p className="text-sm text-muted-foreground">Practice Areas</p>
            <div className="flex gap-2 mt-1">
              {response.profiles.practice_areas?.slice(0, 3).map((area, index) => (
                <Badge key={index} variant="outline" className="text-xs">
                  {area}
                </Badge>
              ))}
            </div>
          </div>
        </div>

        {/* Negotiation History */}
        {response.negotiationThread && response.threadCount && response.threadCount > 1 && (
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
        )}

        {/* Actions */}
        <div className="flex flex-wrap gap-3 pt-4 border-t">
          {/* Show Accept/Reject/Counter if awaiting poster's response */}
          {showActions && (
            <>
              <Button
                onClick={() => onAccept(response.id, response.profiles.id)}
                disabled={processingResponse === response.id}
                className="flex-1 min-w-[140px] hover-scale"
              >
                <Check className="h-4 w-4 mr-2" />
                Accept Response
              </Button>
              
              <Button
                variant="outline"
                onClick={() => onReject(response.id)}
                disabled={processingResponse === response.id}
                className="hover-scale"
              >
                <X className="h-4 w-4 mr-2" />
                Reject
              </Button>
              
              <Button
                variant="outline"
                onClick={() => onCounterOffer(response)}
                className="hover-scale"
              >
                <Reply className="h-4 w-4 mr-2" />
                Counter Offer
              </Button>
            </>
          )}

          {/* Always show Message and View Profile */}
          <Button
            variant="outline"
            onClick={() => onMessage(response)}
            className="hover-scale"
          >
            <MessageSquare className="h-4 w-4 mr-2" />
            Message
          </Button>
          
          <Button
            variant="outline"
            onClick={() => onViewProfile(response.lawyer_id)}
            className="hover-scale"
          >
            <FileText className="h-4 w-4 mr-2" />
            View Profile
          </Button>
        </div>
      </CardContent>
    </Card>
  );
};

export default JobResponseCard;