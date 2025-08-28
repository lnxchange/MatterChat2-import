import { Users } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { MemberRow } from "./MemberRow";

interface Member {
  id: string;
  user_id: string;
  first_name: string;
  last_name: string;
  practice_name: string;
  practice_areas: string[];
  practice_description: string;
  collaboration_interest: string;
  verification_status: string;
  rating_score: number;
  review_count: number;
  address: string;
  membership_since: string;
  specialization_tags: string[];
  profile_picture?: string;
  original_profile_picture?: string;
  current_capacity?: number | null;
  capacity_last_updated?: string | null;
}

interface MembersListProps {
  members: Member[];
  loading: boolean;
  onSendMessage: (member: Member, subject: string, content: string) => void;
  sendingMessage: boolean;
}

function MemberRowSkeleton() {
  return (
    <div className="flex items-center gap-4 p-4 border-b">
      <div className="flex items-center gap-3 flex-1">
        <Skeleton className="h-10 w-10 rounded-full" />
        <div className="flex-1">
          <Skeleton className="h-4 w-32 mb-2" />
          <Skeleton className="h-3 w-24 mb-1" />
          <Skeleton className="h-3 w-40" />
        </div>
      </div>
      <div className="hidden md:flex gap-1">
        <Skeleton className="h-5 w-16" />
        <Skeleton className="h-5 w-20" />
      </div>
      <div className="hidden lg:block">
        <Skeleton className="h-5 w-16" />
      </div>
      <div className="flex gap-2">
        <Skeleton className="h-8 w-16" />
        <Skeleton className="h-8 w-20" />
      </div>
    </div>
  );
}

function EmptyState() {
  return (
    <div className="text-center py-16">
      <Users className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
      <h3 className="text-lg font-medium mb-2">No members found</h3>
      <p className="text-muted-foreground max-w-md mx-auto">
        Try adjusting your search criteria or filters to find community members.
      </p>
    </div>
  );
}

export function MembersList({ members, loading, onSendMessage, sendingMessage }: MembersListProps) {
  if (loading) {
    return (
      <div className="bg-background border rounded-lg">
        {Array.from({ length: 8 }).map((_, i) => (
          <MemberRowSkeleton key={i} />
        ))}
      </div>
    );
  }

  if (members.length === 0) {
    return <EmptyState />;
  }

  return (
    <div className="bg-background border rounded-lg">
      {members.map((member) => (
        <MemberRow
          key={member.id}
          member={member}
          onSendMessage={onSendMessage}
          sendingMessage={sendingMessage}
        />
      ))}
      
      {/* Future: Load More Button */}
      {/* <div className="p-4 border-t bg-muted/50">
        <Button variant="outline" className="w-full">
          Load More Members
        </Button>
      </div> */}
    </div>
  );
}