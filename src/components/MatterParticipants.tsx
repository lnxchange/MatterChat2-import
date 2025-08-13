import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Users, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CapacityIndicator } from "@/components/CapacityIndicator";

interface MatterParticipant {
  id: string;
  role: string;
  joined_at: string;
  status: string;
  profiles: {
    id: string;
    first_name: string | null;
    last_name: string | null;
    practice_name: string | null;
    email: string;
    profile_picture: string | null;
    current_capacity?: number | null;
    capacity_last_updated?: string | null;
  };
}

interface MatterParticipantsProps {
  participants: MatterParticipant[];
  isOwner: boolean;
  onAddParticipant?: () => void;
}

export function MatterParticipants({ participants, isOwner, onAddParticipant }: MatterParticipantsProps) {
  const getRoleColor = (role: string) => {
    switch (role) {
      case 'lead_lawyer':
        return 'bg-primary text-primary-foreground';
      case 'contributing_lawyer':
        return 'bg-secondary text-secondary-foreground';
      default:
        return 'bg-muted text-muted-foreground';
    }
  };

  const formatRole = (role: string) => {
    return role.replace('_', ' ').replace(/\b\w/g, l => l.toUpperCase());
  };

  const getInitials = (firstName: string | null, lastName: string | null) => {
    const first = firstName?.charAt(0) || '';
    const last = lastName?.charAt(0) || '';
    return (first + last).toUpperCase() || '?';
  };

  const getDisplayName = (participant: MatterParticipant) => {
    const { first_name, last_name, practice_name } = participant.profiles;
    if (first_name && last_name) {
      return `${first_name} ${last_name}`;
    }
    return practice_name || 'Unknown';
  };

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="flex items-center gap-2">
          <Users className="w-5 h-5" />
          Team Members ({participants.length})
        </CardTitle>
        {isOwner && (
          <Button variant="outline" size="sm" onClick={onAddParticipant}>
            <UserPlus className="w-4 h-4 mr-2" />
            Add Lawyer
          </Button>
        )}
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          {participants.map((participant) => (
            <div
              key={participant.id}
              className="flex items-center justify-between p-3 rounded-lg border"
            >
              <div className="flex items-center space-x-3">
                <Avatar>
                  <AvatarImage src={participant.profiles.profile_picture || undefined} />
                  <AvatarFallback>
                    {getInitials(participant.profiles.first_name, participant.profiles.last_name)}
                  </AvatarFallback>
                </Avatar>
                <div>
                  <div className="font-medium flex items-center gap-2 flex-wrap">
                    {getDisplayName(participant)}
                    <CapacityIndicator
                      capacity={participant.profiles.current_capacity}
                      lastUpdated={participant.profiles.capacity_last_updated}
                    />
                  </div>
                  <div className="text-sm text-muted-foreground">
                    {participant.profiles.email}
                  </div>
                  <div className="text-xs text-muted-foreground">
                    Joined {new Date(participant.joined_at).toLocaleDateString()}
                  </div>
                </div>
              </div>
              <div className="flex items-center space-x-2">
                <Badge className={getRoleColor(participant.role)}>
                  {formatRole(participant.role)}
                </Badge>
                {participant.status === 'active' && (
                  <Badge variant="outline" className="text-green-600 border-green-600">
                    Active
                  </Badge>
                )}
              </div>
            </div>
          ))}
          
          {participants.length === 0 && (
            <div className="text-center py-8 text-muted-foreground">
              <Users className="w-12 h-12 mx-auto mb-4 opacity-50" />
              <p>No team members found</p>
              {isOwner && (
                <p className="text-sm mt-2">Add lawyers to collaborate on this matter</p>
              )}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}