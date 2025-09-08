import { Calendar } from "lucide-react";
import { JobResponseWithLawyer } from "@/types/domains/negotiation.types";

interface TimelineSectionProps {
  response: JobResponseWithLawyer;
}

const TimelineSection = ({ response }: TimelineSectionProps) => {
  if (!response.proposed_start_date && !response.estimated_delivery_date) {
    return null;
  }

  return (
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
  );
};

export default TimelineSection;