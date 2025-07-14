import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Link } from "react-router-dom";
import { Save, User, Star, CheckCircle, Camera, Upload } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import Navigation from "@/components/Navigation";

interface Profile {
  id: string;
  practice_name?: string;
  first_name?: string;
  last_name?: string;
  email: string;
  phone?: string;
  address?: string;
  practice_areas?: string[];
  member_status: string;
  membership_since: string;
  practice_description?: string;
  collaboration_interest: 'instructing' | 'picking_up_work' | 'both';
  website?: string;
  abn?: string;
  linkedin?: string;
  about_me?: string;
  work_specialties?: string;
  education?: string;
  interests?: string;
  achievements?: string;
  verification_status: string;
  rating_score: number;
  review_count: number;
  preferred_communication?: string;
  time_zone: string;
  specialization_tags?: string[];
  profile_picture?: string;
}

const Profile = () => {
  const { user, signOut } = useAuth();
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


  if (!user) return null;

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <p className="text-muted-foreground">Loading profile...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Navigation */}
      <Navigation />

      <div className="max-w-4xl mx-auto px-3 sm:px-6 py-8">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-3xl font-bold mb-2">Professional Profile</h1>
            <p className="text-muted-foreground">View your profile as others see it</p>
          </div>
          <div className="flex items-center space-x-2">
            <Button onClick={() => navigate("/account-settings")}>
              Edit Profile
            </Button>
          </div>
        </div>

        {profile && (
          <div className="space-y-8">
            {/* Profile Summary */}
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-4">
                    <div className="h-16 w-16 bg-primary/10 rounded-full flex items-center justify-center overflow-hidden">
                      {profile.profile_picture ? (
                        <img 
                          src={profile.profile_picture} 
                          alt="Profile" 
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <User className="h-8 w-8 text-primary" />
                      )}
                    </div>
                    <div>
                      <CardTitle>
                        {profile.first_name} {profile.last_name}
                      </CardTitle>
                      <CardDescription>
                        {profile.practice_name || "Legal Professional"}
                      </CardDescription>
                    </div>
                  </div>
                </div>
              </CardHeader>
            </Card>

            {/* Basic Information */}
            <Card>
              <CardHeader>
                <CardTitle>Basic Information</CardTitle>
                <CardDescription>Your fundamental professional details</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid md:grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="first_name">First Name</Label>
                    <Input
                      id="first_name"
                      value={profile.first_name || ""}
                      disabled
                      className="bg-muted"
                    />
                  </div>
                  <div>
                    <Label htmlFor="last_name">Last Name</Label>
                    <Input
                      id="last_name"
                      value={profile.last_name || ""}
                      disabled
                      className="bg-muted"
                    />
                  </div>
                </div>


                <div className="grid md:grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="email">Email</Label>
                    <Input
                      id="email"
                      value={profile.email}
                      disabled
                      className="bg-muted"
                    />
                  </div>
                  <div>
                    <Label htmlFor="phone">Phone</Label>
                    <Input
                      id="phone"
                      value={profile.phone || ""}
                      disabled
                      className="bg-muted"
                      placeholder="+61 xxx xxx xxx"
                    />
                  </div>
                </div>

                <div>
                  <Label htmlFor="address">Address</Label>
                  <Input
                    id="address"
                    value={profile.address || ""}
                    disabled
                    className="bg-muted"
                    placeholder="Professional address"
                  />
                </div>
              </CardContent>
            </Card>

            {/* About Me */}
            <Card>
              <CardHeader>
                <CardTitle>About Me</CardTitle>
                <CardDescription>Tell others about yourself</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <Label htmlFor="about_me">About Me</Label>
                  <Textarea
                    id="about_me"
                    value={profile.about_me || ""}
                    disabled
                    className="bg-muted"
                    placeholder="Tell others about yourself, your background, and what drives you..."
                    rows={4}
                  />
                </div>
              </CardContent>
            </Card>

            {/* Professional Details */}
            <Card>
              <CardHeader>
                <CardTitle>Professional Details</CardTitle>
                <CardDescription>Your legal expertise and practice information</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <Label htmlFor="practice_name">Practice Name</Label>
                  <Input
                    id="practice_name"
                    value={profile.practice_name || ""}
                    disabled
                    className="bg-muted"
                    placeholder="Your law firm or practice name"
                  />
                </div>

                <div>
                  <Label htmlFor="practice_description">Practice Description</Label>
                  <Textarea
                    id="practice_description"
                    value={profile.practice_description || ""}
                    disabled
                    className="bg-muted"
                    placeholder="Brief description of your practice and expertise..."
                    rows={4}
                  />
                </div>

                <div>
                  <Label htmlFor="work_specialties">Work I Like Doing / Am Particularly Good At</Label>
                  <Textarea
                    id="work_specialties"
                    value={profile.work_specialties || ""}
                    disabled
                    className="bg-muted"
                    placeholder="Describe the type of work you enjoy most or excel at..."
                    rows={3}
                  />
                </div>

                <div className="grid md:grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="collaboration_interest">Collaboration Interest</Label>
                    <Select
                      value={profile.collaboration_interest}
                      disabled
                    >
                      <SelectTrigger className="bg-muted">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="instructing">Instructing Others</SelectItem>
                        <SelectItem value="picking_up_work">Picking Up Work</SelectItem>
                        <SelectItem value="both">Both</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label htmlFor="preferred_communication">Preferred Communication</Label>
                    <Input
                      id="preferred_communication"
                      value={profile.preferred_communication || ""}
                      disabled
                      className="bg-muted"
                      placeholder="Email, Phone, Video"
                    />
                  </div>
                </div>

                <div className="grid md:grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="website">Website</Label>
                    <Input
                      id="website"
                      value={profile.website || ""}
                      disabled
                      className="bg-muted"
                      placeholder="https://yourfirm.com.au"
                    />
                  </div>
                  <div>
                    <Label htmlFor="linkedin">LinkedIn Profile</Label>
                    <Input
                      id="linkedin"
                      value={profile.linkedin || ""}
                      disabled
                      className="bg-muted"
                      placeholder="https://linkedin.com/in/yourprofile"
                    />
                  </div>
                </div>

                <div>
                  <Label htmlFor="abn">ABN</Label>
                  <Input
                    id="abn"
                    value={profile.abn || ""}
                    disabled
                    className="bg-muted"
                    placeholder="Australian Business Number"
                  />
                </div>
              </CardContent>
            </Card>

            {/* Education & Qualifications */}
            <Card>
              <CardHeader>
                <CardTitle>Education & Qualifications</CardTitle>
                <CardDescription>Your educational background and achievements</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <Label htmlFor="education">Education</Label>
                  <Textarea
                    id="education"
                    value={profile.education || ""}
                    disabled
                    className="bg-muted"
                    placeholder="University degrees, certifications, professional qualifications..."
                    rows={4}
                  />
                </div>

                <div>
                  <Label htmlFor="achievements">Achievements</Label>
                  <Textarea
                    id="achievements"
                    value={profile.achievements || ""}
                    disabled
                    className="bg-muted"
                    placeholder="Professional achievements, awards, notable cases, publications..."
                    rows={3}
                  />
                </div>
              </CardContent>
            </Card>

            {/* Personal Interests */}
            <Card>
              <CardHeader>
                <CardTitle>Personal Interests</CardTitle>
                <CardDescription>What you enjoy outside of work</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <Label htmlFor="interests">Interests & Hobbies</Label>
                  <Textarea
                    id="interests"
                    value={profile.interests || ""}
                    disabled
                    className="bg-muted"
                    placeholder="What do you enjoy doing outside of work? Hobbies, sports, travel, reading..."
                    rows={3}
                  />
                </div>
              </CardContent>
            </Card>

            {/* Membership Status */}
            <Card>
              <CardHeader>
                <CardTitle>Membership Information</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid md:grid-cols-2 gap-4">
                  <div>
                    <Label>Member Since</Label>
                    <p className="text-sm text-muted-foreground mt-1">
                      {new Date(profile.membership_since).toLocaleDateString()}
                    </p>
                  </div>
                  <div>
                    <Label>Member Status</Label>
                    <div className="mt-1">
                      <Badge variant={profile.member_status === 'active' ? 'default' : 'secondary'}>
                        {profile.member_status}
                      </Badge>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </div>
  );
};

export default Profile;