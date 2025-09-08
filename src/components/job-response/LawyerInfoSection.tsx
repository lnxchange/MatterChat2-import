import { Badge } from "@/components/ui/badge";
import { JobResponseWithLawyer } from "@/types/domains/negotiation.types";
import { getDisplayName } from "@/utils/displayHelpers";

interface LawyerInfoSectionProps {
  response: JobResponseWithLawyer;
}

const LawyerInfoSection = ({ response }: LawyerInfoSectionProps) => {
  const fullName = getDisplayName(response.lawyer);
  const displayName = fullName;
  const practiceName = response.lawyer.practice_name;
  
  const practiceAreas = response.lawyer.specialization_tags || [];
  
  const rating = response.lawyer.rating_score;
  const reviewCount = response.lawyer.review_count;

  return (
    <div className="border-t pt-4">
      <div className="space-y-2">
        <div>
          <p className="text-sm text-muted-foreground">Lawyer</p>
          <div className="flex items-center gap-2">
            {response.lawyer.profile_picture && (
              <img 
                src={response.lawyer.profile_picture} 
                alt={`${displayName}'s profile`} 
                className="w-10 h-10 rounded-full object-cover"
              />
            )}
            <p className="text-sm font-medium">{displayName}</p>
          </div>
        </div>
        {practiceName && (
          <div>
            <p className="text-sm text-muted-foreground">Practice</p>
            <p className="text-sm font-medium">{practiceName}</p>
          </div>
        )}
        <div>
          <p className="text-sm text-muted-foreground">Specializations</p>
          <div className="flex gap-2 mt-1 flex-wrap">
            {practiceAreas.slice(0, 3).map((area, index) => (
              <Badge key={index} variant="outline" className="text-xs">
                {area}
              </Badge>
            ))}
          </div>
        </div>
        {rating && (
          <div>
            <p className="text-sm text-muted-foreground">Rating</p>
            <p className="text-sm font-medium">
              {rating.toFixed(1)}/5 {reviewCount && `(${reviewCount} reviews)`}
            </p>
          </div>
        )}
      </div>
    </div>
  );
};

export default LawyerInfoSection;