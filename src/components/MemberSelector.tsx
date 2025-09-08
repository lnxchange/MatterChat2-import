import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Search, X, Users } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { CapacityIndicator } from "@/components/CapacityIndicator";

interface Profile {
  id: string;
  first_name: string;
  last_name: string;
  email: string;
  practice_areas: string[];
  practice_name: string;
  profile_picture: string;
  specialization_tags: string[];
  member_status: string;
  current_capacity?: number | null;
  capacity_last_updated?: string | null;
}

interface MemberSelectorProps {
  selectedMembers: string[];
  onMembersChange: (memberIds: string[]) => void;
}

const MemberSelector = ({ selectedMembers, onMembersChange }: MemberSelectorProps) => {
  const { user } = useAuth();
  const [members, setMembers] = useState<Profile[]>([]);
  const [filteredMembers, setFilteredMembers] = useState<Profile[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [practiceAreaFilter, setPracticeAreaFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();

  const practiceAreas = [
    "Commercial Law", "Corporate Law", "Employment Law", "Property Law",
    "Litigation", "Family Law", "Criminal Law", "Immigration Law",
    "Intellectual Property", "Tax Law"
  ];

  const fetchMembers = useCallback(async () => {
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('id, first_name, last_name, email, practice_areas, practice_name, profile_picture, specialization_tags, member_status')
        .eq('member_status', 'active')
        .neq('user_id', user?.id || 'none') // Exclude current user
        .order('first_name');

      if (error) throw error;
      setMembers(data || []);
    } catch (error) {
      console.error('Error fetching members:', error);
      toast({
        title: "Error",
        description: "Failed to load members directory",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  }, [user?.id, toast]);

  useEffect(() => {
    if (user?.id) {
      fetchMembers();
    }
  }, [user?.id, fetchMembers]);

  const filterMembers = useCallback(() => {
    let filtered = members;

    if (searchTerm) {
      const search = searchTerm.toLowerCase();
      filtered = filtered.filter(member =>
        `${member.first_name} ${member.last_name}`.toLowerCase().includes(search) ||
        member.email.toLowerCase().includes(search) ||
        member.practice_name?.toLowerCase().includes(search) ||
        member.specialization_tags?.some(tag => tag.toLowerCase().includes(search))
      );
    }

    if (practiceAreaFilter) {
      filtered = filtered.filter(member =>
        member.practice_areas?.includes(practiceAreaFilter)
      );
    }

    setFilteredMembers(filtered);
  }, [members, searchTerm, practiceAreaFilter]);

  useEffect(() => {
    filterMembers();
  }, [members, searchTerm, practiceAreaFilter, filterMembers]);

  const toggleMemberSelection = (memberId: string) => {
    const newSelection = selectedMembers.includes(memberId)
      ? selectedMembers.filter(id => id !== memberId)
      : [...selectedMembers, memberId];
    
    onMembersChange(newSelection);
  };

  const removeSelectedMember = (memberId: string) => {
    onMembersChange(selectedMembers.filter(id => id !== memberId));
  };

  const getSelectedMemberDetails = () => {
    return members.filter(member => selectedMembers.includes(member.id));
  };

  if (loading) {
    return <div className="p-4 text-center">Loading members...</div>;
  }

  return (
    <div className="space-y-6">
      {/* Search and Filter Controls */}
      <div className="space-y-4">
        <div>
          <Label htmlFor="member-search">Search Members</Label>
          <div className="relative">
            <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
            <Input
              id="member-search"
              placeholder="Search by name, email, firm, or specialization..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                }
              }}
              className="pl-10"
            />
          </div>
        </div>

        <div>
          <Label htmlFor="practice-area-filter">Filter by Practice Area</Label>
          <select
            id="practice-area-filter"
            value={practiceAreaFilter}
            onChange={(e) => setPracticeAreaFilter(e.target.value)}
            className="w-full p-2 border rounded-md bg-background"
          >
            <option value="">All Practice Areas</option>
            {practiceAreas.map(area => (
              <option key={area} value={area}>{area}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Selected Members */}
      {selectedMembers.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Users className="h-5 w-5" />
              Selected Members ({selectedMembers.length})
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-2">
              {getSelectedMemberDetails().map(member => (
                <Badge
                  key={member.id}
                  variant="secondary"
                  className="flex items-center gap-2 p-2"
                >
                  <Avatar className="h-6 w-6">
                    <AvatarImage src={member.profile_picture} />
                    <AvatarFallback>
                      {member.first_name?.[0]}{member.last_name?.[0]}
                    </AvatarFallback>
                  </Avatar>
                  {member.first_name} {member.last_name}
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => removeSelectedMember(member.id)}
                    className="h-4 w-4 p-0 ml-1"
                  >
                    <X className="h-3 w-3" />
                  </Button>
                </Badge>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Member Directory */}
      <Card>
        <CardHeader>
          <CardTitle>Member Directory ({filteredMembers.length} members)</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 max-h-96 overflow-y-auto">
            {filteredMembers.map(member => {
              const isSelected = selectedMembers.includes(member.id);
              return (
                <div
                  key={member.id}
                  className={`p-4 border rounded-lg cursor-pointer transition-colors ${
                    isSelected ? 'bg-primary/10 border-primary' : 'hover:bg-muted/50'
                  }`}
                  onClick={() => toggleMemberSelection(member.id)}
                >
                  <div className="flex items-start gap-3">
                    <Avatar className="h-10 w-10">
                      <AvatarImage src={member.profile_picture} />
                      <AvatarFallback>
                        {member.first_name?.[0]}{member.last_name?.[0]}
                      </AvatarFallback>
                    </Avatar>
                    
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between">
                        <h4 className="font-medium flex items-center gap-2 flex-wrap">
                          {member.first_name} {member.last_name}
                          <CapacityIndicator capacity={member.current_capacity} lastUpdated={member.capacity_last_updated} />
                        </h4>
                        {isSelected && (
                          <Badge variant="default">Selected</Badge>
                        )}
                      </div>
                      
                      <p className="text-sm text-muted-foreground">{member.email}</p>
                      
                      {member.practice_name && (
                        <p className="text-sm font-medium text-foreground">
                          {member.practice_name}
                        </p>
                      )}
                      
                      {member.practice_areas && member.practice_areas.length > 0 && (
                        <div className="flex flex-wrap gap-1 mt-2">
                          {member.practice_areas.slice(0, 3).map(area => (
                            <Badge key={area} variant="outline" className="text-xs">
                              {area}
                            </Badge>
                          ))}
                          {member.practice_areas.length > 3 && (
                            <Badge variant="outline" className="text-xs">
                              +{member.practice_areas.length - 3} more
                            </Badge>
                          )}
                        </div>
                      )}
                      
                      {member.specialization_tags && member.specialization_tags.length > 0 && (
                        <div className="flex flex-wrap gap-1 mt-1">
                          {member.specialization_tags.slice(0, 2).map(tag => (
                            <Badge key={tag} variant="secondary" className="text-xs">
                              {tag}
                            </Badge>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
            
            {filteredMembers.length === 0 && (
              <div className="text-center py-8 text-muted-foreground">
                No members found matching your criteria
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default MemberSelector;
