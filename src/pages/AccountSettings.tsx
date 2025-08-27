import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { ImageCropModal } from "@/components/ImageCropModal";
import { ProfileImage } from "@/components/ProfileImage";
import { ArrowLeft, Save, Trash2, Eye, Camera, User } from "lucide-react";
import { SecurityOverview } from "@/components/security/SecurityOverview";
import { SessionsPanel } from "@/components/security/SessionsPanel";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";

interface Profile {
  id: string;
  first_name: string | null;
  last_name: string | null;
  email: string;
  phone: string | null;
  practice_name: string | null;
  practice_areas: string[] | null;
  about_me: string | null;
  linkedin: string | null;
  website: string | null;
  address: string | null;
  preferred_communication: string | null;
  practice_description: string | null;
  collaboration_interest: 'instructing' | 'picking_up_work' | 'both' | null;
  abn: string | null;
  work_specialties: string | null;
  education: string | null;
  interests: string | null;
  achievements: string | null;
  profile_picture: string | null;
  specialization_tags: string[] | null;
}

const AccountSettings = () => {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [profile, setProfile] = useState<Profile | null>(null);
  
  // Form states - expanded to include all profile fields
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [practiceName, setPracticeName] = useState("");
  const [practiceAreas, setPracticeAreas] = useState("");
  const [aboutMe, setAboutMe] = useState("");
  const [linkedin, setLinkedin] = useState("");
  const [website, setWebsite] = useState("");
  const [address, setAddress] = useState("");
  const [preferredCommunication, setPreferredCommunication] = useState("");
  const [practiceDescription, setPracticeDescription] = useState("");
  const [collaborationInterest, setCollaborationInterest] = useState<'instructing' | 'picking_up_work' | 'both'>('both');
  const [abn, setAbn] = useState("");
  const [workSpecialties, setWorkSpecialties] = useState("");
  const [education, setEducation] = useState("");
  const [interests, setInterests] = useState("");
  const [achievements, setAchievements] = useState("");
  const [profilePicture, setProfilePicture] = useState("");
  const [specializationTags, setSpecializationTags] = useState("");
  const [uploading, setUploading] = useState(false);
  const [cropModalOpen, setCropModalOpen] = useState(false);
  const [selectedImageFile, setSelectedImageFile] = useState<File | null>(null);
  
  // Password change
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  
  // Notification settings
  const [emailNotifications, setEmailNotifications] = useState(true);
  const [jobAlerts, setJobAlerts] = useState(true);
  const [messageNotifications, setMessageNotifications] = useState(true);
  const [marketingEmails, setMarketingEmails] = useState(false);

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

      if (error) {
        toast({
          title: "Error loading profile",
          description: error.message,
          variant: "destructive",
        });
        return;
      }

      if (data) {
        setProfile(data);
        setFirstName(data.first_name || "");
        setLastName(data.last_name || "");
        setEmail(data.email || "");
        setPhone(data.phone || "");
        setPracticeName(data.practice_name || "");
        setPracticeAreas(data.practice_areas?.join(", ") || "");
        setAboutMe(data.about_me || "");
        setLinkedin(data.linkedin || "");
        setWebsite(data.website || "");
        setAddress(data.address || "");
        setPreferredCommunication(data.preferred_communication || "");
        setPracticeDescription(data.practice_description || "");
        setCollaborationInterest(data.collaboration_interest || 'both');
        setAbn(data.abn || "");
        setWorkSpecialties(data.work_specialties || "");
        setEducation(data.education || "");
        setInterests(data.interests || "");
        setAchievements(data.achievements || "");
        setProfilePicture(data.profile_picture || "");
        setSpecializationTags(data.specialization_tags?.join(", ") || "");
      }

      // Load notification settings
      await loadNotificationSettings();
    } catch (error) {
      console.error('Error loading profile:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadNotificationSettings = async () => {
    try {
      const { data, error } = await supabase
        .from('user_notification_settings')
        .select('*')
        .eq('user_id', user?.id)
        .maybeSingle();

      if (error) {
        console.error('Error loading notification settings:', error);
        return;
      }

      if (data) {
        // Update state with database values
        setEmailNotifications(data.email_notifications);
        setJobAlerts(data.job_alerts);
        setMessageNotifications(data.message_notifications);
        setMarketingEmails(data.marketing_emails);
      } else {
        // Create default settings for new users
        await createDefaultNotificationSettings();
      }
    } catch (error) {
      console.error('Error loading notification settings:', error);
    }
  };

  const createDefaultNotificationSettings = async () => {
    try {
      const { error } = await supabase
        .from('user_notification_settings')
        .insert({
          user_id: user?.id,
          email_notifications: true,
          job_alerts: true,
          message_notifications: true,
          marketing_emails: false
        });

      if (error) {
        console.error('Error creating default notification settings:', error);
      }
    } catch (error) {
      console.error('Error creating default notification settings:', error);
    }
  };

  const updateNotificationSettings = async () => {
    setSaving(true);
    try {
      const { error } = await supabase
        .from('user_notification_settings')
        .upsert({
          user_id: user?.id,
          email_notifications: emailNotifications,
          job_alerts: jobAlerts,
          message_notifications: messageNotifications,
          marketing_emails: marketingEmails,
          updated_at: new Date().toISOString()
        });

      if (error) {
        toast({
          title: "Error updating notification settings",
          description: error.message,
          variant: "destructive",
        });
        return;
      }

      toast({
        title: "Notification settings updated",
        description: "Your notification preferences have been saved.",
      });
    } catch (error) {
      toast({
        title: "Error",
        description: "An unexpected error occurred.",
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
  };

  const updateProfile = async () => {
    setSaving(true);
    try {
      const updates = {
        first_name: firstName,
        last_name: lastName,
        phone,
        practice_name: practiceName,
        practice_areas: practiceAreas ? practiceAreas.split(",").map(area => area.trim()) : null,
        about_me: aboutMe,
        linkedin,
        website,
        address,
        preferred_communication: preferredCommunication,
        practice_description: practiceDescription,
        collaboration_interest: collaborationInterest,
        abn,
        work_specialties: workSpecialties,
        education,
        interests,
        achievements,
        profile_picture: profilePicture,
        specialization_tags: specializationTags ? specializationTags.split(",").map(tag => tag.trim()) : null,
        updated_at: new Date().toISOString(),
      };

      const { error } = await supabase
        .from('profiles')
        .update(updates)
        .eq('user_id', user?.id);

      if (error) {
        toast({
          title: "Error updating profile",
          description: error.message,
          variant: "destructive",
        });
        return;
      }

      // Update email if changed
      if (email !== profile?.email) {
        const { error: emailError } = await supabase.auth.updateUser({
          email: email
        });

        if (emailError) {
          toast({
            title: "Error updating email",
            description: emailError.message,
            variant: "destructive",
          });
          return;
        }

        toast({
          title: "Email update initiated",
          description: "Please check both your old and new email addresses to confirm the change.",
        });
      }

      toast({
        title: "Profile updated",
        description: "Your profile has been successfully updated.",
      });
      
      loadProfile(); // Reload to get latest data
    } catch (error) {
      toast({
        title: "Error",
        description: "An unexpected error occurred.",
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
  };

  const updatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (newPassword !== confirmPassword) {
      toast({
        title: "Password mismatch",
        description: "New passwords do not match.",
        variant: "destructive",
      });
      return;
    }

    if (newPassword.length < 6) {
      toast({
        title: "Password too short",
        description: "Password must be at least 6 characters long.",
        variant: "destructive",
      });
      return;
    }

    setSaving(true);
    try {
      // First verify current password by attempting to sign in
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: user?.email || "",
        password: currentPassword,
      });

      if (signInError) {
        toast({
          title: "Current password incorrect",
          description: "Please check your current password and try again.",
          variant: "destructive",
        });
        setSaving(false);
        return;
      }

      // Update to new password
      const { error } = await supabase.auth.updateUser({
        password: newPassword
      });

      if (error) {
        toast({
          title: "Error updating password",
          description: error.message,
          variant: "destructive",
        });
      } else {
        toast({
          title: "Password updated",
          description: "Your password has been successfully updated.",
        });
        setCurrentPassword("");
        setNewPassword("");
        setConfirmPassword("");
      }
    } catch (error) {
      toast({
        title: "Error",
        description: "An unexpected error occurred.",
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
  };

  const deleteAccount = async () => {
    try {
      // Note: In a production app, you'd want to implement proper account deletion
      // This would typically involve an edge function to handle cleanup
      await signOut();
      toast({
        title: "Account deletion requested",
        description: "Please contact support to complete account deletion.",
      });
    } catch (error) {
      toast({
        title: "Error",
        description: "An unexpected error occurred.",
        variant: "destructive",
      });
    }
  };

  if (loading) {
    return <div>Loading...</div>;
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-4xl mx-auto p-6">
        <div className="flex items-center gap-4 mb-8">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate("/")}
          >
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back
          </Button>
          <div>
            <h1 className="text-3xl font-bold">Account Settings</h1>
            <p className="text-muted-foreground">
              Manage your account preferences and security settings
            </p>
          </div>
        </div>

        <Tabs defaultValue="profile" className="w-full">
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="profile">Profile</TabsTrigger>
            <TabsTrigger value="password">Password</TabsTrigger>
            <TabsTrigger value="notifications">Notifications</TabsTrigger>
            <TabsTrigger value="security">Security</TabsTrigger>
          </TabsList>

          <TabsContent value="profile" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <User className="h-5 w-5" />
                  Profile Information
                </CardTitle>
                <CardDescription>
                  Update your basic information and professional details.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center space-x-4">
                  <ProfileImage 
                    src={profilePicture} 
                    alt="Profile" 
                    size="lg"
                  />
                  <Button
                    variant="outline"
                    onClick={() => document.getElementById('profile-image-input')?.click()}
                    disabled={uploading}
                  >
                    <Camera className="h-4 w-4 mr-2" />
                    {uploading ? 'Uploading...' : 'Change Photo'}
                  </Button>
                  <input
                    id="profile-image-input"
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) {
                        setSelectedImageFile(file);
                        setCropModalOpen(true);
                      }
                    }}
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="firstName">First Name</Label>
                    <Input
                      id="firstName"
                      value={firstName}
                      onChange={(e) => setFirstName(e.target.value)}
                    />
                  </div>
                  <div>
                    <Label htmlFor="lastName">Last Name</Label>
                    <Input
                      id="lastName"
                      value={lastName}
                      onChange={(e) => setLastName(e.target.value)}
                    />
                  </div>
                </div>

                <div>
                  <Label htmlFor="email">Email</Label>
                  <Input
                    id="email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>

                <div>
                  <Label htmlFor="aboutMe">About Me</Label>
                  <Textarea
                    id="aboutMe"
                    value={aboutMe}
                    onChange={(e) => setAboutMe(e.target.value)}
                    placeholder="Tell us about yourself..."
                  />
                </div>

                <Button onClick={updateProfile} disabled={saving}>
                  <Save className="h-4 w-4 mr-2" />
                  {saving ? 'Saving...' : 'Save Changes'}
                </Button>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="security" className="space-y-6">
            <SecurityOverview />
            <SessionsPanel />
          </TabsContent>
        </Tabs>

        <ImageCropModal
          open={cropModalOpen}
          onClose={() => setCropModalOpen(false)}
          imageFile={selectedImageFile}
          onCropComplete={(croppedImageUrl) => {
            setProfilePicture(URL.createObjectURL(croppedImageUrl));
            setCropModalOpen(false);
          }}
        />
      </div>
    </div>
  );
};

export default AccountSettings;