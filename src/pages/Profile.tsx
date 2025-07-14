import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { ArrowLeft, User, CheckCircle, MapPin, Calendar, Mail, Phone, Globe, Linkedin, Settings } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import Navigation from "@/components/Navigation";

interface Profile {
  id: string;
  user_id: string;
  first_name?: string;
  last_name?: string;
  practice_name?: string;
  practice_areas?: string[];
  practice_description?: string;
  collaboration_interest?: 'instructing' | 'picking_up_work' | 'both';
  verification_status?: string;
  rating_score?: number;
  review_count?: number;
  address?: string;
  membership_since?: string;
  specialization_tags?: string[];
  profile_picture?: string;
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

const Profile = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) {
      navigate("/auth");
      return;
    }
    loadProfile();
  }, [user, navigate]);

  const loadProfile = async () => {
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('user_id', user?.id)
        .single();

      if (error && error.code !== 'PGRST116') {
        throw error;
      }

      if (data) {
        setProfile(data);
      } else {
        // Create a basic profile if none exists
        const { data: newProfile, error: createError } = await supabase
          .from('profiles')
          .insert([{
            user_id: user?.id,
            email: user?.email || '',
            first_name: user?.user_metadata?.first_name || '',
            last_name: user?.user_metadata?.last_name || ''
          }])
          .select()
          .single();

        if (createError) throw createError;
        setProfile(newProfile);
      }
    } catch (error) {
      console.error('Error loading profile:', error);
      toast({
        title: "Error Loading Profile",
        description: "There was an error loading your profile.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const getCollaborationBadge = (interest?: string) => {
    switch (interest) {
      case 'instructing': return { text: 'Instructing', variant: 'default' as const };
      case 'picking_up_work': return { text: 'Available', variant: 'secondary' as const };
      case 'both': return { text: 'Both', variant: 'outline' as const };
      default: return { text: interest || 'Not specified', variant: 'outline' as const };
    }
  };

  const getVerificationColor = (status?: string) => {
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
          <p className="text-muted-foreground">Loading profile...</p>
        </div>
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="min-h-screen bg-background">
        <Navigation />
        <div className="max-w-4xl mx-auto px-3 sm:px-6 py-8">
          <div className="text-center">
            <h1 className="text-2xl font-bold mb-4">Profile Not Found</h1>
            <p className="text-muted-foreground mb-6">Your profile information could not be loaded.</p>
            <Button onClick={() => navigate("/account-settings")}>
              <Settings className="h-4 w-4 mr-2" />
              Go to Settings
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
          <Button variant="ghost" onClick={() => navigate("/dashboard")}>
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Dashboard
          </Button>
          
          <Button onClick={() => navigate("/account-settings")}>
            <Settings className="h-4 w-4 mr-2" />
            Edit Profile
          </Button>
        </div>

        <div className="space-y-8">
          {/* Profile Header */}
          <Card>
            <CardHeader>
              <div className="flex items-start justify-between">
                <div className="flex items-start space-x-6">
                  <div className="relative h-32 w-32 bg-primary/10 rounded-full flex items-center justify-center overflow-hidden flex-shrink-0">
                    {profile.profile_picture ? (
                      <Dialog>
                        <DialogTrigger asChild>
                          <div className="relative h-full w-full cursor-pointer group">
                            <img 
                              src={profile.profile_picture} 
                              alt={`${profile.first_name} ${profile.last_name}`}
                              className="absolute inset-0 h-full w-full object-cover object-center transition-transform group-hover:scale-105"
                              style={{ aspectRatio: '1/1' }}
                            />
                          </div>
                        </DialogTrigger>
                        <DialogContent className="max-w-2xl">
                          <img 
                            src={profile.profile_picture} 
                            alt={`${profile.first_name} ${profile.last_name}`}
                            className="w-full h-auto max-h-[80vh] object-contain rounded-lg"
                          />
                        </DialogContent>
                      </Dialog>
                    ) : (
                      <User className="h-16 w-16 text-primary" />
                    )}
                  </div>
                  <div>
                    <CardTitle className="text-2xl">
                      {profile.first_name} {profile.last_name}
                    </CardTitle>
                    {profile.practice_name && (
                      <CardDescription className="text-lg font-medium">
                        {profile.practice_name}
                      </CardDescription>
                    )}
                    <div className="flex items-center space-x-4 mt-2 text-sm text-muted-foreground">
                      {profile.address && (
                        <div className="flex items-center">
                          <MapPin className="h-4 w-4 mr-1" />
                          <span>{profile.address}</span>
                        </div>
                      )}
                      {profile.membership_since && (
                        <div className="flex items-center">
                          <Calendar className="h-4 w-4 mr-1" />
                          <span>Member since {new Date(profile.membership_since).getFullYear()}</span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
                <div className="flex flex-col items-end space-y-2">
                  <Badge {...getCollaborationBadge(profile.collaboration_interest)}>
                    {getCollaborationBadge(profile.collaboration_interest).text}
                  </Badge>
                  {profile.verification_status && (
                    <Badge variant={getVerificationColor(profile.verification_status) as any}>
                      <CheckCircle className="h-3 w-3 mr-1" />
                      {profile.verification_status === 'verified' ? 'Verified' : 
                       profile.verification_status === 'pending' ? 'Pending' : 'Unverified'}
                    </Badge>
                  )}
                </div>
              </div>
            </CardHeader>
          </Card>

          {/* About Me */}
          {profile.about_me && (
            <Card>
              <CardHeader>
                <CardTitle>About Me</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-muted-foreground whitespace-pre-wrap">{profile.about_me}</p>
              </CardContent>
            </Card>
          )}

          {/* Professional Information */}
          <Card>
            <CardHeader>
              <CardTitle>Professional Information</CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              {profile.practice_description && (
                <div>
                  <h4 className="font-medium mb-2">Practice Description</h4>
                  <p className="text-muted-foreground whitespace-pre-wrap">{profile.practice_description}</p>
                </div>
              )}

              {profile.work_specialties && (
                <div>
                  <h4 className="font-medium mb-2">Work I Like Doing / Am Particularly Good At</h4>
                  <p className="text-muted-foreground whitespace-pre-wrap">{profile.work_specialties}</p>
                </div>
              )}

              {profile.practice_areas && profile.practice_areas.length > 0 && (
                <div>
                  <h4 className="font-medium mb-2">Practice Areas</h4>
                  <div className="flex flex-wrap gap-2">
                    {profile.practice_areas.map((area, index) => (
                      <Badge key={index} variant="outline">
                        {area}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}

              {profile.specialization_tags && profile.specialization_tags.length > 0 && (
                <div>
                  <h4 className="font-medium mb-2">Specializations</h4>
                  <div className="flex flex-wrap gap-2">
                    {profile.specialization_tags.map((tag, index) => (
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
          {(profile.education || profile.achievements) && (
            <Card>
              <CardHeader>
                <CardTitle>Education & Achievements</CardTitle>
              </CardHeader>
              <CardContent className="space-y-6">
                {profile.education && (
                  <div>
                    <h4 className="font-medium mb-2">Education</h4>
                    <p className="text-muted-foreground whitespace-pre-wrap">{profile.education}</p>
                  </div>
                )}

                {profile.achievements && (
                  <div>
                    <h4 className="font-medium mb-2">Achievements</h4>
                    <p className="text-muted-foreground whitespace-pre-wrap">{profile.achievements}</p>
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {/* Personal Interests */}
          {profile.interests && (
            <Card>
              <CardHeader>
                <CardTitle>Personal Interests</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-muted-foreground whitespace-pre-wrap">{profile.interests}</p>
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
                  <span className="text-sm">{profile.email}</span>
                </div>
                
                {profile.phone && (
                  <div className="flex items-center">
                    <Phone className="h-4 w-4 mr-2 text-muted-foreground" />
                    <span className="text-sm">{profile.phone}</span>
                  </div>
                )}
                
                {profile.website && (
                  <div className="flex items-center">
                    <Globe className="h-4 w-4 mr-2 text-muted-foreground" />
                    <a href={profile.website} target="_blank" rel="noopener noreferrer" className="text-sm text-primary hover:underline">
                      {profile.website}
                    </a>
                  </div>
                )}
                
                {profile.linkedin && (
                  <div className="flex items-center">
                    <Linkedin className="h-4 w-4 mr-2 text-muted-foreground" />
                    <a href={profile.linkedin} target="_blank" rel="noopener noreferrer" className="text-sm text-primary hover:underline">
                      LinkedIn Profile
                    </a>
                  </div>
                )}
              </div>
              
              {profile.preferred_communication && (
                <div>
                  <h4 className="font-medium mb-1">Preferred Communication</h4>
                  <p className="text-sm text-muted-foreground">{profile.preferred_communication}</p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
};

export default Profile;