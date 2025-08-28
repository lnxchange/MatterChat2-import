import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Star, MapPin, MessageSquare, User, Calendar } from "lucide-react";
import { ProfileImageDialog } from "@/components/ProfileImageDialog";
import { CapacityIndicator } from "@/components/CapacityIndicator";
import { getDisplayName } from "@/utils/displayHelpers";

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

interface MemberRowProps {
  member: Member;
  onSendMessage: (member: Member, subject: string, content: string) => void;
  sendingMessage: boolean;
}

export function MemberRow({ member, onSendMessage, sendingMessage }: MemberRowProps) {
  const getCollaborationBadge = (interest: string) => {
    switch (interest) {
      case 'instructing': return { text: 'Instructing', variant: 'default' as const };
      case 'picking_up_work': return { text: 'Available', variant: 'secondary' as const };
      case 'both': return { text: 'Both', variant: 'outline' as const };
      default: return { text: interest, variant: 'outline' as const };
    }
  };

  const getVerificationColor = (status: string) => {
    switch (status) {
      case 'verified': return 'default';
      case 'pending': return 'secondary';
      default: return 'outline';
    }
  };

  const displayName = getDisplayName(member);

  return (
    <div className="flex items-center gap-4 p-4 border-b hover:bg-muted/50 transition-colors">
      {/* Profile Image & Basic Info */}
      <div className="flex items-center gap-3 flex-1 min-w-0">
        <ProfileImageDialog
          src={member.profile_picture}
          originalSrc={member.original_profile_picture}
          alt={displayName}
          fallbackText={displayName}
          size="sm"
          className="flex-shrink-0"
        />
        
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <h3 className="font-medium text-foreground truncate">
              {displayName}
            </h3>
            <CapacityIndicator
              capacity={member.current_capacity}
              lastUpdated={member.capacity_last_updated}
            />
            <Badge variant={getVerificationColor(member.verification_status) as "default" | "secondary" | "outline" | "destructive"} className="text-xs">
              {member.verification_status}
            </Badge>
          </div>
          
          {member.practice_name && (
            <p className="text-sm text-muted-foreground truncate mb-1">
              {member.practice_name}
            </p>
          )}
          
          <div className="flex items-center gap-4 text-xs text-muted-foreground">
            {member.rating_score > 0 && (
              <div className="flex items-center gap-1">
                <Star className="h-3 w-3 fill-current text-yellow-500" />
                <span>{member.rating_score.toFixed(1)} ({member.review_count})</span>
              </div>
            )}
            {member.address && (
              <div className="flex items-center gap-1">
                <MapPin className="h-3 w-3" />
                <span className="truncate">{member.address}</span>
              </div>
            )}
            <div className="flex items-center gap-1">
              <Calendar className="h-3 w-3" />
              <span>Since {new Date(member.membership_since).getFullYear()}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Practice Areas */}
      <div className="hidden md:flex flex-wrap gap-1 max-w-xs">
        {member.practice_areas?.slice(0, 2).map((area, index) => (
          <Badge key={index} variant="outline" className="text-xs">
            {area}
          </Badge>
        ))}
        {member.practice_areas?.length > 2 && (
          <Badge variant="outline" className="text-xs">
            +{member.practice_areas.length - 2}
          </Badge>
        )}
      </div>

      {/* Collaboration Interest */}
      <div className="hidden lg:block">
        <Badge variant={getCollaborationBadge(member.collaboration_interest).variant} className="text-xs">
          {getCollaborationBadge(member.collaboration_interest).text}
        </Badge>
      </div>

      {/* Actions */}
      <div className="flex items-center gap-2 flex-shrink-0">
        <Link to={`/members/${member.user_id}`}>
          <Button variant="outline" size="sm" className="h-8">
            <User className="h-3 w-3 mr-1" />
            Profile
          </Button>
        </Link>
        
        <MessageDialog
          member={member}
          onSendMessage={onSendMessage}
          sendingMessage={sendingMessage}
        />
      </div>
    </div>
  );
}

interface MessageDialogProps {
  member: Member;
  onSendMessage: (member: Member, subject: string, content: string) => void;
  sendingMessage: boolean;
}

function MessageDialog({ member, onSendMessage, sendingMessage }: MessageDialogProps) {
  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const subject = formData.get('subject') as string;
    const content = formData.get('content') as string;
    
    if (content.trim()) {
      onSendMessage(member, subject || "New Message", content);
    }
  };

  const displayName = getDisplayName(member);

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button size="sm" className="h-8">
          <MessageSquare className="h-3 w-3 mr-1" />
          Message
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            Send Message to {displayName}
          </DialogTitle>
          <DialogDescription>
            {member.practice_name && `${member.practice_name} • `}
            {member.practice_areas?.slice(0, 2).join(', ')}
          </DialogDescription>
        </DialogHeader>
        
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <Label htmlFor="subject">Subject</Label>
            <Input
              id="subject"
              name="subject"
              placeholder="Message subject"
            />
          </div>
          
          <div>
            <Label htmlFor="content">Message</Label>
            <Textarea
              id="content"
              name="content"
              placeholder="Type your message here..."
              rows={6}
              required
            />
          </div>
          
          <div className="flex justify-end space-x-2">
            <DialogTrigger asChild>
              <Button type="button" variant="outline">
                Cancel
              </Button>
            </DialogTrigger>
            <Button type="submit" disabled={sendingMessage}>
              {sendingMessage ? "Sending..." : "Send Message"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}