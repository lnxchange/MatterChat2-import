import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Users } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import Navigation from "@/components/Navigation";
import { MembersHeaderBar } from "@/components/members/MembersHeaderBar";
import { MembersList } from "@/components/members/MembersList";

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

const Members = () => {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [members, setMembers] = useState<Member[]>([]);
  const [filteredMembers, setFilteredMembers] = useState<Member[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [practiceAreaFilter, setPracticeAreaFilter] = useState("");
  const [collaborationFilter, setCollaborationFilter] = useState("");
  const [verificationFilter, setVerificationFilter] = useState("");
  const [sortBy, setSortBy] = useState("name");
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');
  
  // Message dialog state
  const [sendingMessage, setSendingMessage] = useState(false);

  useEffect(() => {
    loadMembers();
  }, []);

  useEffect(() => {
    filterMembers();
  }, [searchTerm, practiceAreaFilter, collaborationFilter, verificationFilter, members]);

  const loadMembers = async () => {
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('member_status', 'active')
        .neq('user_id', user?.id || 'none') // Exclude current user
        .order('first_name', { ascending: true });

      if (error) throw error;
      if (data) {
        setMembers(data);
        setFilteredMembers(data);
      }
    } catch (error) {
      console.error('Error loading members:', error);
      toast({
        title: "Error",
        description: "Failed to load members",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const filterMembers = () => {
    let filtered = members;

    if (searchTerm) {
      filtered = filtered.filter(member =>
        `${member.first_name} ${member.last_name}`.toLowerCase().includes(searchTerm.toLowerCase()) ||
        member.practice_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        member.practice_description?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        member.specialization_tags?.some(tag => tag.toLowerCase().includes(searchTerm.toLowerCase()))
      );
    }

    if (practiceAreaFilter && practiceAreaFilter !== "all" && practiceAreaFilter) {
      filtered = filtered.filter(member =>
        member.practice_areas?.includes(practiceAreaFilter)
      );
    }

    if (collaborationFilter && collaborationFilter !== "all" && collaborationFilter) {
      filtered = filtered.filter(member =>
        member.collaboration_interest === collaborationFilter
      );
    }

    if (verificationFilter && verificationFilter !== "all" && verificationFilter) {
      filtered = filtered.filter(member =>
        member.verification_status === verificationFilter
      );
    }

    // Apply sorting
    filtered.sort((a, b) => {
      let aValue: string | number;
      let bValue: string | number;
      
      switch (sortBy) {
        case 'name':
          aValue = `${a.first_name} ${a.last_name}`.toLowerCase();
          bValue = `${b.first_name} ${b.last_name}`.toLowerCase();
          break;
        case 'rating':
          aValue = a.rating_score || 0;
          bValue = b.rating_score || 0;
          break;
        default:
          aValue = `${a.first_name} ${a.last_name}`.toLowerCase();
          bValue = `${b.first_name} ${b.last_name}`.toLowerCase();
      }
      
      if (sortOrder === 'asc') {
        return aValue < bValue ? -1 : aValue > bValue ? 1 : 0;
      } else {
        return aValue > bValue ? -1 : aValue < bValue ? 1 : 0;
      }
    });

    setFilteredMembers(filtered);
  };

  const handleSendMessage = async (member: Member, subject: string, content: string) => {
    if (!member || !content.trim()) return;

    setSendingMessage(true);
    try {
      const { error } = await supabase
        .from('messages')
        .insert({
          sender_id: user?.id,
          recipient_id: member.user_id,
          subject: subject.trim() || "New Message",
          content: content.trim(),
        });

      if (error) throw error;

      toast({
        title: "Message Sent",
        description: `Your message has been sent to ${member.first_name} ${member.last_name}`,
      });
    } catch (error) {
      console.error('Error sending message:', error);
      toast({
        title: "Error",
        description: "Failed to send message",
        variant: "destructive",
      });
    } finally {
      setSendingMessage(false);
    }
  };

  const handleSortChange = (field: string, order: 'asc' | 'desc') => {
    setSortBy(field);
    setSortOrder(order);
  };


  // Get unique practice areas for filter
  const practiceAreas = Array.from(new Set(
    members.flatMap(member => member.practice_areas || [])
  )).sort();

  if (!user) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <h2 className="text-2xl font-semibold mb-2">Authentication Required</h2>
          <p className="text-muted-foreground">Please sign in to view community members.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Navigation */}
      <Navigation />

      {loading && (
        <div className="min-h-screen flex items-center justify-center">
          <div className="text-center">
            <Users className="h-8 w-8 mx-auto text-muted-foreground mb-2 animate-pulse" />
            <p className="text-muted-foreground">Loading community members...</p>
          </div>
        </div>
      )}

      {!loading && (
        <>
          {/* Page Header */}
          <header className="px-6 pt-6 pb-4">
            <h1 className="text-3xl font-bold text-foreground mb-2 flex items-center">
              <Users className="h-8 w-8 mr-3" />
              Community Members
            </h1>
            <p className="text-muted-foreground">Connect with legal practitioners across Australia</p>
          </header>

          {/* Sticky Header Bar with Search, Filters, and Sort */}
          <MembersHeaderBar
            searchTerm={searchTerm}
            onSearchChange={setSearchTerm}
            practiceAreaFilter={practiceAreaFilter}
            onPracticeAreaChange={setPracticeAreaFilter}
            collaborationFilter={collaborationFilter}
            onCollaborationChange={setCollaborationFilter}
            verificationFilter={verificationFilter}
            onVerificationChange={setVerificationFilter}
            practiceAreas={practiceAreas}
            membersCount={filteredMembers.length}
            loading={loading}
            sortBy={sortBy}
            sortOrder={sortOrder}
            onSortChange={handleSortChange}
          />

          {/* Members List */}
          <main className="px-6 pb-6">
            <MembersList
              members={filteredMembers}
              loading={loading}
              onSendMessage={handleSendMessage}
              sendingMessage={sendingMessage}
            />
          </main>
        </>
      )}
    </div>
  );
};

export default Members;