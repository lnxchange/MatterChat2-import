import { Badge } from "@/components/ui/badge";
import { JobResponse } from "@/types/jobResponse";

interface LawyerInfoSectionProps {
  response: JobResponse;
}

const LawyerInfoSection = ({ response }: LawyerInfoSectionProps) => {
  return (
    <div className="border-t pt-4">
      <div className="space-y-2">
        {response.profiles.practice_name && (
          <div>
            <p className="text-sm text-muted-foreground">Practice</p>
            <p className="text-sm font-medium">{response.profiles.practice_name}</p>
          </div>
        )}
        <div>
          <p className="text-sm text-muted-foreground">Practice Areas</p>
          <div className="flex gap-2 mt-1 flex-wrap">
            {response.profiles.practice_areas?.slice(0, 3).map((area, index) => (
              <Badge key={index} variant="outline" className="text-xs">
                {area}
              </Badge>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export default LawyerInfoSection;