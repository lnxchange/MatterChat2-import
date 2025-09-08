// @ts-nocheck
import { useEffect, useState, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { ArrowLeft, MessageSquare, Star, CheckCircle, MapPin, Calendar, User, Mail, Phone, Globe, Linkedin } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import Navigation from "@/components/Navigation";
import { ProfileImage } from "@/components/ProfileImage";
import { ProfileImageDialog } from "@/components/ProfileImageDialog";

interface MemberProfile {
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
  email: string;
  phone?: string;
  website?: string;
  linkedin?: string;
  about_me?: string;
  work_specialties?: string;
  education?: string;
  interests?: string;
  achievements?: string;
  preferred_communication?: string;
}

const MemberProfile = () => {
  const { userId } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [member, setMember] = useState<MemberProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [messageSubject, setMessageSubject] = useState("");
  const [messageContent, setMessageContent] = useState("");
  const [sendingMessage, setSendingMessage] = useState(false);

  useEffect(() => {
    if (user && userId) {
      loadMemberProfile();
    }
  }, [user, userId, loadMemberProfile]);

  const loadMemberProfile = useCallback(async () => {
    if (!userId) return;
    console.log('Loading member profile for userId:', userId);
    try {
      // First try with user_id (for auth user links)
      let { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('user_id', userId)
        .maybeSingle();

      // If no result and no error, try with profile id (for legacy/direct profile links)
      if (!data && !error) {
        const { data: profileData, error: profileError } = await supabase
          .from('profiles')
          .select('*')
          .eq('id', userId)
          .maybeSingle();
        
        data = profileData;
        error = profileError;
      }

      if (error) throw error;
      if (data) {
        setMember(data);
      } else {
        // No profile found
        throw new Error('Profile not found');
      }
    } catch (error) {
      console.error('Error loading member profile:', error);
      toast({
        title: "Error",
        description: "Failed to load member profile",
        variant: "destructive",
      });
      navigate("/members");
    } finally {
      setLoading(false);
    }
  }, [userId, navigate, toast]);

  const handleSendMessage = async () => {
    if (!member || !messageContent.trim()) return;

    setSendingMessage(true);
    try {
      const { error } = await supabase
        .from('messages')
        .insert({
          sender_id: user?.id,
          recipient_id: member.user_id,
          subject: messageSubject.trim() || "New Message",
          content: messageContent.trim(),
        });

      if (error) throw error;

      toast({
        title: "Message Sent",
        description: `Your message has been sent to ${member.first_name} ${member.last_name}`,
      });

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

  if (!user) return null;

  if (loading) {
    return (
      <div className="min-h-screen bg-background">
        <Navigation />
        <div className="max-w-4xl mx-auto px-3 sm:px-6 py-8 flex items-center justify-center">
          <p className="text-muted-foreground">Loading member profile...</p>
        </div>
      </div>
    );
  }

  if (!member) {
    return (
      <div className="min-h-screen bg-background">
        <Navigation />
        <div className="max-w-4xl mx-auto px-3 sm:px-6 py-8">
          <div className="text-center">
            <h1 className="text-2xl font-bold mb-4">Member Not Found</h1>
            <p className="text-muted-foreground mb-6">The member profile you're looking for doesn't exist.</p>
            <Button onClick={() => navigate("/members")}>
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back to Members
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <Navigation />
      
      <div className="max-w-4xl mx-auto px-3 sm:px-6 py-8">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <Button variant="ghost" onClick={() => navigate("/members")}>
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Members
          </Button>
          
          <Dialog>
            <DialogTrigger asChild>
              <Button>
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
                  <Button variant="outline">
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
        </div>

        <div className="space-y-8">
          {/* Profile Header */}
          <Card>
            <CardHeader>
              <div className="flex items-start justify-between">
                 <div className="flex items-start space-x-4">
                   <ProfileImageDialog
                     src={member.profile_picture}
                     originalSrc={member.original_profile_picture}
                     alt={`${member.first_name} ${member.last_name}`}
                     fallbackText={`${member.first_name} ${member.last_name}`}
                     size="xl"
                   />
                  <div>
                    <CardTitle className="text-2xl">
                      {member.first_name} {member.last_name}
                    </CardTitle>
                    {member.practice_name && (
                      <CardDescription className="text-lg font-medium">
                        {member.practice_name}
                      </CardDescription>
                    )}
                    <div className="flex items-center space-x-4 mt-2 text-sm text-muted-foreground">
                      {member.address && (
                        <div className="flex items-center">
                          <MapPin className="h-4 w-4 mr-1" />
                          <span>{member.address}</span>
                        </div>
                      )}
                      <div className="flex items-center">
                        <Calendar className="h-4 w-4 mr-1" />
                        <span>Member since {new Date(member.membership_since).getFullYear()}</span>
                      </div>
                    </div>
                  </div>
                </div>
                <div className="flex flex-col items-end space-y-2">
                  <Badge {...getCollaborationBadge(member.collaboration_interest)}>
                    {getCollaborationBadge(member.collaboration_interest).text}
                  </Badge>
                </div>
              </div>
            </CardHeader>
          </Card>

          {/* About Me */}
          {member.about_me && (
            <Card>
              <CardHeader>
                <CardTitle>About Me</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-muted-foreground whitespace-pre-wrap">{member.about_me}</p>
              </CardContent>
            </Card>
          )}

          {/* Professional Information */}
          <Card>
            <CardHeader>
              <CardTitle>Professional Information</CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              {member.practice_description && (
                <div>
                  <h4 className="font-medium mb-2">Practice Description</h4>
                  <p className="text-muted-foreground whitespace-pre-wrap">{member.practice_description}</p>
                </div>
              )}

              {member.work_specialties && (
                <div>
                  <h4 className="font-medium mb-2">Work I Like Doing / Am Particularly Good At</h4>
                  <p className="text-muted-foreground whitespace-pre-wrap">{member.work_specialties}</p>
                </div>
              )}

              {member.practice_areas && member.practice_areas.length > 0 && (
                <div>
                  <h4 className="font-medium mb-2">Practice Areas</h4>
                  <div className="flex flex-wrap gap-2">
                    {member.practice_areas.map((area, index) => (
                      <Badge key={index} variant="outline">
                        {area}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}

              {member.specialization_tags && member.specialization_tags.length > 0 && (
                <div>
                  <h4 className="font-medium mb-2">Specializations</h4>
                  <div className="flex flex-wrap gap-2">
                    {member.specialization_tags.map((tag, index) => (
                      <Badge key={index} variant="secondary">
                        {tag}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Education & Achievements */}
          {(member.education || member.achievements) && (
            <Card>
              <CardHeader>
                <CardTitle>Education & Achievements</CardTitle>
              </CardHeader>
              <CardContent className="space-y-6">
                {member.education && (
                  <div>
                    <h4 className="font-medium mb-2">Education</h4>
                    <p className="text-muted-foreground whitespace-pre-wrap">{member.education}</p>
                  </div>
                )}

                {member.achievements && (
                  <div>
                    <h4 className="font-medium mb-2">Achievements</h4>
                    <p className="text-muted-foreground whitespace-pre-wrap">{member.achievements}</p>
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {/* Personal Interests */}
          {member.interests && (
            <Card>
              <CardHeader>
                <CardTitle>Personal Interests</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-muted-foreground whitespace-pre-wrap">{member.interests}</p>
              </CardContent>
            </Card>
          )}

          {/* Contact Information */}
          <Card>
            <CardHeader>
              <CardTitle>Contact Information</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid md:grid-cols-2 gap-4">
                <div className="flex items-center">
                  <Mail className="h-4 w-4 mr-2 text-muted-foreground" />
                  <span className="text-sm">{member.email}</span>
                </div>
                
                {member.phone && (
                  <div className="flex items-center">
                    <Phone className="h-4 w-4 mr-2 text-muted-foreground" />
                    <span className="text-sm">{member.phone}</span>
                  </div>
                )}
                
                {member.website && (
                  <div className="flex items-center">
                    <Globe className="h-4 w-4 mr-2 text-muted-foreground" />
                    <a href={member.website} target="_blank" rel="noopener noreferrer" className="text-sm text-primary hover:underline">
                      {member.website}
                    </a>
                  </div>
                )}
                
                {member.linkedin && (
                  <div className="flex items-center">
                    <Linkedin className="h-4 w-4 mr-2 text-muted-foreground" />
                    <a href={member.linkedin} target="_blank" rel="noopener noreferrer" className="text-sm text-primary hover:underline">
                      LinkedIn Profile
                    </a>
                  </div>
                )}
              </div>
              
              {member.preferred_communication && (
                <div>
                  <h4 className="font-medium mb-1">Preferred Communication</h4>
                  <p className="text-sm text-muted-foreground">{member.preferred_communication}</p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
};

export default MemberProfile;