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
  const [saving, setSaving] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [uploading, setUploading] = useState(false);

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

  const handleImageUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file || !user) return;

    // Check file size (limit to 5MB)
    if (file.size > 5 * 1024 * 1024) {
      toast({
        title: "File Too Large",
        description: "Please select an image smaller than 5MB.",
        variant: "destructive",
      });
      return;
    }

    // Check file type
    if (!file.type.startsWith('image/')) {
      toast({
        title: "Invalid File Type",
        description: "Please select an image file.",
        variant: "destructive",
      });
      return;
    }

    setUploading(true);
    try {
      // Delete old profile image if exists
      if (profile?.profile_picture) {
        const oldImagePath = profile.profile_picture.split('/').pop();
        if (oldImagePath) {
          await supabase.storage
            .from('profile-images')
            .remove([`${user.id}/${oldImagePath}`]);
        }
      }

      // Upload new image
      const fileExt = file.name.split('.').pop();
      const fileName = `${Date.now()}.${fileExt}`;
      const filePath = `${user.id}/${fileName}`;

      const { error: uploadError } = await supabase.storage
        .from('profile-images')
        .upload(filePath, file);

      if (uploadError) throw uploadError;

      // Get public URL
      const { data: { publicUrl } } = supabase.storage
        .from('profile-images')
        .getPublicUrl(filePath);

      // Update profile with new image URL
      const { error: updateError } = await supabase
        .from('profiles')
        .update({ profile_picture: publicUrl })
        .eq('user_id', user.id);

      if (updateError) throw updateError;

      // Update local state
      updateProfile('profile_picture', publicUrl);

      toast({
        title: "Profile Image Updated",
        description: "Your profile image has been successfully updated.",
      });
    } catch (error) {
      console.error('Error uploading image:', error);
      toast({
        title: "Upload Failed",
        description: "Failed to upload profile image. Please try again.",
        variant: "destructive",
      });
    } finally {
      setUploading(false);
    }
  };

  const handleSave = async () => {
    if (!profile || !user) return;

    setSaving(true);
    try {
      const { error } = await supabase
        .from('profiles')
        .update({
          practice_name: profile.practice_name,
          first_name: profile.first_name,
          last_name: profile.last_name,
          phone: profile.phone,
          address: profile.address,
          practice_areas: profile.practice_areas,
          practice_description: profile.practice_description,
          collaboration_interest: profile.collaboration_interest,
          website: profile.website,
          abn: profile.abn,
          linkedin: profile.linkedin,
          preferred_communication: profile.preferred_communication,
          specialization_tags: profile.specialization_tags,
          profile_picture: profile.profile_picture,
          about_me: profile.about_me,
          work_specialties: profile.work_specialties,
          education: profile.education,
          interests: profile.interests,
          achievements: profile.achievements
        })
        .eq('user_id', user.id);

      if (error) throw error;

      toast({
        title: "Profile Updated",
        description: "Your profile has been successfully updated.",
      });
      setIsEditing(false);
    } catch (error) {
      console.error('Error updating profile:', error);
      toast({
        title: "Error Updating Profile",
        description: "There was an error updating your profile.",
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
  };

  const updateProfile = (field: keyof Profile, value: any) => {
    if (profile) {
      setProfile({ ...profile, [field]: value });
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

      <div className="max-w-4xl mx-auto px-6 py-8">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-3xl font-bold mb-2">Professional Profile</h1>
            <p className="text-muted-foreground">Manage your professional information and credentials</p>
          </div>
          <div className="flex items-center space-x-2">
            {isEditing ? (
              <>
                <Button variant="outline" onClick={() => setIsEditing(false)}>
                  Cancel
                </Button>
                <Button onClick={handleSave} disabled={saving}>
                  {saving ? "Saving..." : "Save Changes"}
                </Button>
              </>
            ) : (
              <Button onClick={() => setIsEditing(true)}>
                Edit Profile
              </Button>
            )}
          </div>
        </div>

        {profile && (
          <div className="space-y-8">
            {/* Profile Summary */}
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-4">
                    <div className="relative">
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
                      {isEditing && (
                        <div className="absolute -bottom-1 -right-1">
                          <label htmlFor="profile-image-upload" className="cursor-pointer">
                            <div className="h-6 w-6 bg-primary rounded-full flex items-center justify-center hover:bg-primary/80 transition-colors">
                              <Camera className="h-3 w-3 text-primary-foreground" />
                            </div>
                          </label>
                          <input
                            id="profile-image-upload"
                            type="file"
                            accept="image/*"
                            onChange={handleImageUpload}
                            className="hidden"
                            disabled={uploading}
                          />
                        </div>
                      )}
                    </div>
                    <div>
                      <CardTitle>
                        {profile.first_name} {profile.last_name}
                        {uploading && <span className="text-sm text-muted-foreground ml-2">(Uploading...)</span>}
                      </CardTitle>
                      <CardDescription>
                        {profile.practice_name || "Legal Professional"}
                      </CardDescription>
                    </div>
                  </div>
                  <div className="flex items-center space-x-2">
                    <Badge variant={profile.verification_status === 'verified' ? 'default' : 'secondary'}>
                      {profile.verification_status === 'verified' ? (
                        <>
                          <CheckCircle className="h-3 w-3 mr-1" />
                          Verified
                        </>
                      ) : (
                        'Pending Verification'
                      )}
                    </Badge>
                    <div className="flex items-center">
                      <Star className="h-4 w-4 text-yellow-500 mr-1" />
                      <span className="font-medium">{profile.rating_score.toFixed(1)}</span>
                      <span className="text-sm text-muted-foreground ml-1">
                        ({profile.review_count} reviews)
                      </span>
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
                      onChange={(e) => updateProfile('first_name', e.target.value)}
                      disabled={!isEditing}
                    />
                  </div>
                  <div>
                    <Label htmlFor="last_name">Last Name</Label>
                    <Input
                      id="last_name"
                      value={profile.last_name || ""}
                      onChange={(e) => updateProfile('last_name', e.target.value)}
                      disabled={!isEditing}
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
                      onChange={(e) => updateProfile('phone', e.target.value)}
                      disabled={!isEditing}
                      placeholder="+61 xxx xxx xxx"
                    />
                  </div>
                </div>

                <div>
                  <Label htmlFor="address">Address</Label>
                  <Input
                    id="address"
                    value={profile.address || ""}
                    onChange={(e) => updateProfile('address', e.target.value)}
                    disabled={!isEditing}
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
                    onChange={(e) => updateProfile('about_me', e.target.value)}
                    disabled={!isEditing}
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
                    onChange={(e) => updateProfile('practice_name', e.target.value)}
                    disabled={!isEditing}
                    placeholder="Your law firm or practice name"
                  />
                </div>

                <div>
                  <Label htmlFor="practice_description">Practice Description</Label>
                  <Textarea
                    id="practice_description"
                    value={profile.practice_description || ""}
                    onChange={(e) => updateProfile('practice_description', e.target.value)}
                    disabled={!isEditing}
                    placeholder="Brief description of your practice and expertise..."
                    rows={4}
                  />
                </div>

                <div>
                  <Label htmlFor="work_specialties">Work I Like Doing / Am Particularly Good At</Label>
                  <Textarea
                    id="work_specialties"
                    value={profile.work_specialties || ""}
                    onChange={(e) => updateProfile('work_specialties', e.target.value)}
                    disabled={!isEditing}
                    placeholder="Describe the type of work you enjoy most or excel at..."
                    rows={3}
                  />
                </div>

                <div className="grid md:grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="collaboration_interest">Collaboration Interest</Label>
                    <Select
                      value={profile.collaboration_interest}
                      onValueChange={(value) => updateProfile('collaboration_interest', value)}
                      disabled={!isEditing}
                    >
                      <SelectTrigger>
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
                      onChange={(e) => updateProfile('preferred_communication', e.target.value)}
                      disabled={!isEditing}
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
                      onChange={(e) => updateProfile('website', e.target.value)}
                      disabled={!isEditing}
                      placeholder="https://yourfirm.com.au"
                    />
                  </div>
                  <div>
                    <Label htmlFor="linkedin">LinkedIn Profile</Label>
                    <Input
                      id="linkedin"
                      value={profile.linkedin || ""}
                      onChange={(e) => updateProfile('linkedin', e.target.value)}
                      disabled={!isEditing}
                      placeholder="https://linkedin.com/in/yourprofile"
                    />
                  </div>
                </div>

                <div>
                  <Label htmlFor="abn">ABN</Label>
                  <Input
                    id="abn"
                    value={profile.abn || ""}
                    onChange={(e) => updateProfile('abn', e.target.value)}
                    disabled={!isEditing}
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
                    onChange={(e) => updateProfile('education', e.target.value)}
                    disabled={!isEditing}
                    placeholder="University degrees, certifications, professional qualifications..."
                    rows={4}
                  />
                </div>

                <div>
                  <Label htmlFor="achievements">Achievements</Label>
                  <Textarea
                    id="achievements"
                    value={profile.achievements || ""}
                    onChange={(e) => updateProfile('achievements', e.target.value)}
                    disabled={!isEditing}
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
                    onChange={(e) => updateProfile('interests', e.target.value)}
                    disabled={!isEditing}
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