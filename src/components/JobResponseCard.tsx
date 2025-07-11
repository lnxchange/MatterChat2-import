import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Check, X, Reply, MessageSquare, FileText, Calendar } from "lucide-react";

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
  return (
    <Card key={response.id} className="border-l-4 border-l-primary animate-fade-in">
      <CardHeader>
        <div className="flex items-start justify-between">
          <div>
            <CardTitle className="text-lg">
              {response.profiles.first_name} {response.profiles.last_name}
            </CardTitle>
            <CardDescription>
              Submitted {new Date(response.created_at).toLocaleDateString()}
            </CardDescription>
          </div>
          <Badge 
            variant={
              response.status === 'accepted' ? 'default' :
              response.status === 'rejected' ? 'destructive' :
              response.status === 'under_review' ? 'secondary' : 'outline'
            }
          >
            {response.status.replace('_', ' ')}
          </Badge>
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

        {/* Actions */}
        {response.status === 'submitted' && (
          <div className="flex flex-wrap gap-3 pt-4 border-t">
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
        )}
      </CardContent>
    </Card>
  );
};

export default JobResponseCard;