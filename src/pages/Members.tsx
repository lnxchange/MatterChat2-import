import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Link } from "react-router-dom";
import { Users, Search, MessageSquare, Star, MapPin, Calendar, User } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import Navigation from "@/components/Navigation";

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
  
  // Message dialog state
  const [selectedMember, setSelectedMember] = useState<Member | null>(null);
  const [messageSubject, setMessageSubject] = useState("");
  const [messageContent, setMessageContent] = useState("");
  const [sendingMessage, setSendingMessage] = useState(false);

  useEffect(() => {
    if (!user) {
      navigate("/auth");
      return;
    }
    loadMembers();
  }, [user, navigate]);

  useEffect(() => {
    filterMembers();
  }, [searchTerm, practiceAreaFilter, collaborationFilter, verificationFilter, members]);

  const loadMembers = async () => {
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .neq('user_id', user?.id) // Exclude current user
        .order('membership_since', { ascending: false });

      if (error) throw error;
      
      // Mock test data for messaging functionality
      const mockMembers = [
        {
          id: '11111111-1111-1111-1111-111111111111',
          user_id: '11111111-1111-1111-1111-111111111111',
          first_name: 'Sarah',
          last_name: 'Wilson',
          practice_name: 'Wilson & Associates',
          practice_areas: ['Corporate Law', 'Commercial Law'],
          practice_description: 'Experienced corporate lawyer specializing in mergers and acquisitions with over 15 years of practice.',
          collaboration_interest: 'both',
          verification_status: 'verified',
          rating_score: 4.8,
          review_count: 24,
          address: 'Melbourne VIC',
          membership_since: '2020-01-15T00:00:00Z',
          specialization_tags: ['M&A', 'Due Diligence', 'Corporate Governance'],
          profile_picture: null
        },
        {
          id: '22222222-2222-2222-2222-222222222222',
          user_id: '22222222-2222-2222-2222-222222222222',
          first_name: 'Michael',
          last_name: 'Chen',
          practice_name: 'Chen Legal Services',
          practice_areas: ['Family Law', 'Property Law'],
          practice_description: 'Dedicated family law practitioner with a focus on mediation and collaborative dispute resolution.',
          collaboration_interest: 'picking_up_work',
          verification_status: 'verified',
          rating_score: 4.6,
          review_count: 18,
          address: 'Sydney NSW',
          membership_since: '2021-03-20T00:00:00Z',
          specialization_tags: ['Mediation', 'Property Settlement', 'Child Custody'],
          profile_picture: null
        },
        {
          id: '33333333-3333-3333-3333-333333333333',
          user_id: '33333333-3333-3333-3333-333333333333',
          first_name: 'Emma',
          last_name: 'Rodriguez',
          practice_name: 'Rodriguez Criminal Defence',
          practice_areas: ['Criminal Law', 'Civil Litigation'],
          practice_description: 'Criminal defence barrister with extensive trial experience in both District and Supreme Courts.',
          collaboration_interest: 'instructing',
          verification_status: 'verified',
          rating_score: 4.9,
          review_count: 31,
          address: 'Brisbane QLD',
          membership_since: '2019-08-10T00:00:00Z',
          specialization_tags: ['Criminal Defence', 'Appeals', 'White Collar Crime'],
          profile_picture: null
        },
        {
          id: '44444444-4444-4444-4444-444444444444',
          user_id: '44444444-4444-4444-4444-444444444444',
          first_name: 'James',
          last_name: 'Thompson',
          practice_name: 'Thompson IP Law',
          practice_areas: ['Intellectual Property', 'Technology Law'],
          practice_description: 'IP specialist focusing on patent prosecution, trademark registration, and technology licensing.',
          collaboration_interest: 'both',
          verification_status: 'verified',
          rating_score: 4.7,
          review_count: 15,
          address: 'Perth WA',
          membership_since: '2022-01-05T00:00:00Z',
          specialization_tags: ['Patents', 'Trademarks', 'Tech Licensing'],
          profile_picture: null
        },
        {
          id: '55555555-5555-5555-5555-555555555555',
          user_id: '55555555-5555-5555-5555-555555555555',
          first_name: 'Lisa',
          last_name: 'Parker',
          practice_name: 'Parker Employment Solutions',
          practice_areas: ['Employment Law', 'Industrial Relations'],
          practice_description: 'Employment law expert specializing in workplace disputes, unfair dismissals, and enterprise agreements.',
          collaboration_interest: 'picking_up_work',
          verification_status: 'pending',
          rating_score: 4.5,
          review_count: 12,
          address: 'Adelaide SA',
          membership_since: '2023-06-12T00:00:00Z',
          specialization_tags: ['Workplace Disputes', 'Enterprise Agreements', 'HR Compliance'],
          profile_picture: null
        }
      ];
      
      // Combine real profiles with mock profiles for testing
      const allMembers = [...(data || []), ...mockMembers];
      setMembers(allMembers);
      setFilteredMembers(allMembers);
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

    if (practiceAreaFilter && practiceAreaFilter !== "all") {
      filtered = filtered.filter(member =>
        member.practice_areas?.includes(practiceAreaFilter)
      );
    }

    if (collaborationFilter && collaborationFilter !== "all") {
      filtered = filtered.filter(member =>
        member.collaboration_interest === collaborationFilter
      );
    }

    if (verificationFilter && verificationFilter !== "all") {
      filtered = filtered.filter(member =>
        member.verification_status === verificationFilter
      );
    }

    setFilteredMembers(filtered);
  };

  const handleSendMessage = async () => {
    if (!selectedMember || !messageContent.trim()) return;

    setSendingMessage(true);
    try {
      const { error } = await supabase
        .from('messages')
        .insert({
          sender_id: user?.id,
          recipient_id: selectedMember.user_id,
          subject: messageSubject.trim() || "New Message",
          content: messageContent.trim(),
        });

      if (error) throw error;

      toast({
        title: "Message Sent",
        description: `Your message has been sent to ${selectedMember.first_name} ${selectedMember.last_name}`,
      });

      setSelectedMember(null);
      setMessageSubject("");
      setMessageContent("");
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

  // Get unique practice areas for filter
  const practiceAreas = Array.from(new Set(
    members.flatMap(member => member.practice_areas || [])
  )).sort();

  if (!user) return null;

  return (
    <div className="min-h-screen bg-background">
      {/* Navigation */}
      <Navigation />

      <div className="max-w-7xl mx-auto px-6 py-8">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-3xl font-bold flex items-center">
              <Users className="h-8 w-8 mr-3" />
              Community Members
            </h1>
            <p className="text-muted-foreground">Connect with legal practitioners across Australia</p>
          </div>
        </div>

        {/* Filters */}
        <Card className="mb-8">
          <CardHeader>
            <CardTitle className="text-lg">Search & Filter</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="relative">
                <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search members..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-10"
                />
              </div>
              
              <Select value={practiceAreaFilter} onValueChange={setPracticeAreaFilter}>
                <SelectTrigger>
                  <SelectValue placeholder="Practice Area" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Areas</SelectItem>
                  {practiceAreas.map(area => (
                    <SelectItem key={area} value={area}>{area}</SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select value={collaborationFilter} onValueChange={setCollaborationFilter}>
                <SelectTrigger>
                  <SelectValue placeholder="Collaboration Type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Types</SelectItem>
                  <SelectItem value="instructing">Instructing</SelectItem>
                  <SelectItem value="picking_up_work">Available</SelectItem>
                  <SelectItem value="both">Both</SelectItem>
                </SelectContent>
              </Select>

              <Select value={verificationFilter} onValueChange={setVerificationFilter}>
                <SelectTrigger>
                  <SelectValue placeholder="Verification Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Statuses</SelectItem>
                  <SelectItem value="verified">Verified</SelectItem>
                  <SelectItem value="pending">Pending</SelectItem>
                  <SelectItem value="unverified">Unverified</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>

        {loading ? (
          <div className="text-center py-12">
            <p className="text-muted-foreground">Loading members...</p>
          </div>
        ) : (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredMembers.map((member) => (
              <Card key={member.id} className="hover:shadow-lg transition-shadow">
                 <CardHeader>
                   <div className="flex items-start justify-between">
                     <div className="flex items-start space-x-3">
                       <div className="h-12 w-12 bg-primary/10 rounded-full flex items-center justify-center overflow-hidden flex-shrink-0">
                         {member.profile_picture ? (
                           <img 
                             src={member.profile_picture} 
                             alt={`${member.first_name} ${member.last_name}`}
                             className="h-full w-full object-cover"
                           />
                         ) : (
                           <User className="h-6 w-6 text-primary" />
                         )}
                       </div>
                       <div>
                         <CardTitle className="text-lg">
                           {member.first_name} {member.last_name}
                         </CardTitle>
                         {member.practice_name && (
                           <CardDescription className="font-medium">
                             {member.practice_name}
                           </CardDescription>
                         )}
                       </div>
                     </div>
                    <Badge variant={getVerificationColor(member.verification_status)}>
                      {member.verification_status}
                    </Badge>
                  </div>
                  
                  <div className="flex items-center space-x-4 text-sm text-muted-foreground">
                    {member.rating_score > 0 && (
                      <div className="flex items-center">
                        <Star className="h-4 w-4 mr-1 fill-current text-yellow-500" />
                        <span>{member.rating_score.toFixed(1)} ({member.review_count})</span>
                      </div>
                    )}
                    {member.address && (
                      <div className="flex items-center">
                        <MapPin className="h-4 w-4 mr-1" />
                        <span>{member.address}</span>
                      </div>
                    )}
                  </div>
                </CardHeader>
                
                <CardContent className="space-y-4">
                  {member.practice_description && (
                    <p className="text-sm text-muted-foreground line-clamp-3">
                      {member.practice_description}
                    </p>
                  )}
                  
                  {member.practice_areas && member.practice_areas.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {member.practice_areas.slice(0, 3).map((area, index) => (
                        <Badge key={index} variant="outline" className="text-xs">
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

                  <div className="flex items-center justify-between">
                    <div className="flex items-center text-xs text-muted-foreground">
                      <Calendar className="h-3 w-3 mr-1" />
                      Member since {new Date(member.membership_since).getFullYear()}
                    </div>
                    <Badge {...getCollaborationBadge(member.collaboration_interest)}>
                      {getCollaborationBadge(member.collaboration_interest).text}
                    </Badge>
                  </div>

                  <Dialog>
                    <DialogTrigger asChild>
                      <Button 
                        className="w-full" 
                        onClick={() => setSelectedMember(member)}
                      >
                        <MessageSquare className="h-4 w-4 mr-2" />
                        Send Message
                      </Button>
                    </DialogTrigger>
                    <DialogContent>
                      <DialogHeader>
                        <DialogTitle>
                          Send Message to {member.first_name} {member.last_name}
                        </DialogTitle>
                        <DialogDescription>
                          {member.practice_name && `${member.practice_name} • `}
                          {member.practice_areas?.slice(0, 2).join(', ')}
                        </DialogDescription>
                      </DialogHeader>
                      
                      <div className="space-y-4">
                        <div>
                          <Label htmlFor="subject">Subject</Label>
                          <Input
                            id="subject"
                            placeholder="Message subject"
                            value={messageSubject}
                            onChange={(e) => setMessageSubject(e.target.value)}
                          />
                        </div>
                        
                        <div>
                          <Label htmlFor="content">Message</Label>
                          <Textarea
                            id="content"
                            placeholder="Type your message here..."
                            rows={6}
                            value={messageContent}
                            onChange={(e) => setMessageContent(e.target.value)}
                          />
                        </div>
                        
                        <div className="flex justify-end space-x-2">
                          <Button
                            variant="outline"
                            onClick={() => setSelectedMember(null)}
                          >
                            Cancel
                          </Button>
                          <Button
                            onClick={handleSendMessage}
                            disabled={!messageContent.trim() || sendingMessage}
                          >
                            {sendingMessage ? "Sending..." : "Send Message"}
                          </Button>
                        </div>
                      </div>
                    </DialogContent>
                  </Dialog>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        {!loading && filteredMembers.length === 0 && (
          <div className="text-center py-12">
            <Users className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
            <h3 className="text-lg font-medium mb-2">No members found</h3>
            <p className="text-muted-foreground">
              Try adjusting your search criteria or filters
            </p>
          </div>
        )}
      </div>
    </div>
  );
};

export default Members;