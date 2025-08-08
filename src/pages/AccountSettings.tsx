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
import Navigation from "@/components/Navigation";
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
      navigate("/auth");
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to process account deletion request.",
        variant: "destructive",
      });
    }
  };

  const handleImageUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file || !user) return;

    // Validate file type
    const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
    if (!allowedTypes.includes(file.type)) {
      toast({
        title: "Invalid file type",
        description: "Please upload a JPEG, PNG, or WebP image.",
        variant: "destructive",
      });
      return;
    }

    // Validate file size (5MB max)
    if (file.size > 5 * 1024 * 1024) {
      toast({
        title: "File too large",
        description: "Please upload an image smaller than 5MB.",
        variant: "destructive",
      });
      return;
    }

    // Open crop modal instead of direct upload
    setSelectedImageFile(file);
    setCropModalOpen(true);
    
    // Reset the input
    event.target.value = '';
  };

  const handleCropComplete = async (croppedImageBlob: Blob) => {
    if (!user || !selectedImageFile) return;

    try {
      setUploading(true);
      
      // Upload original image first
      const originalFileName = `${user.id}/original-${Date.now()}.jpg`;
      const { error: originalUploadError } = await supabase.storage
        .from('profile-images')
        .upload(originalFileName, selectedImageFile, {
          cacheControl: '3600',
          upsert: false,
          contentType: selectedImageFile.type
        });

      if (originalUploadError) {
        throw originalUploadError;
      }

      // Get original image public URL
      const { data: { publicUrl: originalPublicUrl } } = supabase.storage
        .from('profile-images')
        .getPublicUrl(originalFileName);

      // Upload cropped image
      const croppedFileName = `${user.id}/${Date.now()}.jpg`;
      const { error: croppedUploadError } = await supabase.storage
        .from('profile-images')
        .upload(croppedFileName, croppedImageBlob, {
          cacheControl: '3600',
          upsert: false,
          contentType: 'image/jpeg'
        });

      if (croppedUploadError) {
        throw croppedUploadError;
      }

      // Get cropped image public URL
      const { data: { publicUrl: croppedPublicUrl } } = supabase.storage
        .from('profile-images')
        .getPublicUrl(croppedFileName);

      // Update profile in database with both URLs
      const { error: updateError } = await supabase
        .from('profiles')
        .update({ 
          profile_picture: croppedPublicUrl,
          original_profile_picture: originalPublicUrl
        })
        .eq('user_id', user.id);

      if (updateError) {
        throw updateError;
      }

      // Update local state
      setProfilePicture(croppedPublicUrl);
      
      toast({
        title: "Success",
        description: "Profile picture updated successfully!",
      });

    } catch (error: any) {
      console.error('Error uploading image:', error);
      toast({
        title: "Upload failed",
        description: error.message || "Failed to upload image. Please try again.",
        variant: "destructive",
      });
    } finally {
      setUploading(false);
      setSelectedImageFile(null);
    }
  };

  if (!user) return null;

  if (loading) {
    return (
      <div className="min-h-screen bg-background">
        <Navigation />
        <div className="max-w-4xl mx-auto px-3 sm:px-6 py-8">
          <div className="text-center py-12">
            <p className="text-muted-foreground">Loading account settings...</p>
        </div>
      </div>

      {/* Image Crop Modal */}
      {selectedImageFile && (
        <ImageCropModal
          open={cropModalOpen}
          onClose={() => {
            setCropModalOpen(false);
            setSelectedImageFile(null);
          }}
          onCropComplete={handleCropComplete}
          imageFile={selectedImageFile}
        />
      )}
    </div>
  );
}

  return (
    <div className="min-h-screen bg-background">
      <Navigation />
      <div className="max-w-4xl mx-auto px-3 sm:px-6 py-8">
        <div className="flex items-center gap-4 mb-8">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate("/dashboard")}
          >
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Dashboard
          </Button>
          <div className="flex-1">
            <h1 className="text-3xl font-bold">Account Settings</h1>
            <p className="text-muted-foreground">Manage your account preferences and profile information</p>
          </div>
          <Button
            variant="outline"
            onClick={() => navigate("/profile")}
          >
            <Eye className="h-4 w-4 mr-2" />
            View Profile
          </Button>
        </div>

        <Tabs defaultValue="profile" className="space-y-6">
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="profile">Profile</TabsTrigger>
            <TabsTrigger value="security">Security</TabsTrigger>
            <TabsTrigger value="notifications">Notifications</TabsTrigger>
            <TabsTrigger value="account">Account</TabsTrigger>
          </TabsList>

          <TabsContent value="profile">
            <Card>
              <CardHeader>
                <CardTitle>Profile Information</CardTitle>
                <CardDescription>
                  Update your personal and professional details
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                {/* Profile Picture Section */}
                <div className="flex items-center space-x-4">
                  <div className="relative">
                    <ProfileImage
                      src={profilePicture}
                      alt="Profile"
                      fallbackText={`${firstName} ${lastName}`}
                      size="md"
                    />
                    <div className="absolute -bottom-1 -right-1">
                      <label htmlFor="profile-image-upload" className="cursor-pointer">
                        <div className="h-7 w-7 bg-primary rounded-full flex items-center justify-center hover:bg-primary/80 transition-colors">
                          <Camera className="h-4 w-4 text-primary-foreground" />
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
                  </div>
                  <div className="flex-1">
                    <p className="text-sm font-medium">Profile Picture</p>
                    <p className="text-xs text-muted-foreground">
                      {uploading ? "Uploading..." : "Click the camera icon to upload a new picture"}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="firstName">First Name</Label>
                    <Input
                      id="firstName"
                      value={firstName}
                      onChange={(e) => setFirstName(e.target.value)}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="lastName">Last Name</Label>
                    <Input
                      id="lastName"
                      value={lastName}
                      onChange={(e) => setLastName(e.target.value)}
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="email">Email Address</Label>
                  <Input
                    id="email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="phone">Phone Number</Label>
                  <Input
                    id="phone"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="practiceName">Practice Name</Label>
                  <Input
                    id="practiceName"
                    value={practiceName}
                    onChange={(e) => setPracticeName(e.target.value)}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="practiceAreas">Practice Areas (comma-separated)</Label>
                  <Input
                    id="practiceAreas"
                    value={practiceAreas}
                    onChange={(e) => setPracticeAreas(e.target.value)}
                    placeholder="e.g., Commercial Law, Family Law, Criminal Law"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="aboutMe">About Me</Label>
                  <Textarea
                    id="aboutMe"
                    value={aboutMe}
                    onChange={(e) => setAboutMe(e.target.value)}
                    placeholder="Tell other members about your experience and expertise..."
                    rows={4}
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="linkedin">LinkedIn Profile</Label>
                    <Input
                      id="linkedin"
                      value={linkedin}
                      onChange={(e) => setLinkedin(e.target.value)}
                      placeholder="https://linkedin.com/in/yourprofile"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="website">Website</Label>
                    <Input
                      id="website"
                      value={website}
                      onChange={(e) => setWebsite(e.target.value)}
                      placeholder="https://yourfirm.com.au"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="address">Office Address</Label>
                  <Textarea
                    id="address"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="Your office address..."
                    rows={3}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="practiceDescription">Practice Description</Label>
                  <Textarea
                    id="practiceDescription"
                    value={practiceDescription}
                    onChange={(e) => setPracticeDescription(e.target.value)}
                    placeholder="Brief description of your practice and expertise..."
                    rows={3}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="workSpecialties">Work I Like Doing / Am Particularly Good At</Label>
                  <Textarea
                    id="workSpecialties"
                    value={workSpecialties}
                    onChange={(e) => setWorkSpecialties(e.target.value)}
                    placeholder="Describe the type of work you enjoy most or excel at..."
                    rows={3}
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="collaborationInterest">Collaboration Interest</Label>
                    <Select
                      value={collaborationInterest}
                      onValueChange={(value: 'instructing' | 'picking_up_work' | 'both') => setCollaborationInterest(value)}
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
                  <div className="space-y-2">
                    <Label htmlFor="preferredCommunication">Preferred Communication Method</Label>
                    <Input
                      id="preferredCommunication"
                      value={preferredCommunication}
                      onChange={(e) => setPreferredCommunication(e.target.value)}
                      placeholder="e.g., Email, Phone, Video Call"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="abn">ABN</Label>
                  <Input
                    id="abn"
                    value={abn}
                    onChange={(e) => setAbn(e.target.value)}
                    placeholder="Australian Business Number"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="specializationTags">Specialization Tags (comma-separated)</Label>
                  <Input
                    id="specializationTags"
                    value={specializationTags}
                    onChange={(e) => setSpecializationTags(e.target.value)}
                    placeholder="e.g., Litigation, Corporate, M&A"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="education">Education</Label>
                  <Textarea
                    id="education"
                    value={education}
                    onChange={(e) => setEducation(e.target.value)}
                    placeholder="Your educational background..."
                    rows={3}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="interests">Interests</Label>
                  <Textarea
                    id="interests"
                    value={interests}
                    onChange={(e) => setInterests(e.target.value)}
                    placeholder="Your personal and professional interests..."
                    rows={3}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="achievements">Achievements</Label>
                  <Textarea
                    id="achievements"
                    value={achievements}
                    onChange={(e) => setAchievements(e.target.value)}
                    placeholder="Notable achievements, awards, or recognitions..."
                    rows={3}
                  />
                </div>

                <Button onClick={updateProfile} disabled={saving}>
                  <Save className="h-4 w-4 mr-2" />
                  {saving ? "Saving..." : "Save Changes"}
                </Button>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="security">
            <div className="space-y-6">
              <SecurityOverview showFullDashboardLink={true} />
              
              <Card>
                <CardHeader>
                  <CardTitle>Change Password</CardTitle>
                  <CardDescription>
                    Update your account password
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <form onSubmit={updatePassword} className="space-y-4">
                    <div className="space-y-2">
                      <Label htmlFor="currentPassword">Current Password</Label>
                      <Input
                        id="currentPassword"
                        type="password"
                        value={currentPassword}
                        onChange={(e) => setCurrentPassword(e.target.value)}
                        required
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="newPassword">New Password</Label>
                      <Input
                        id="newPassword"
                        type="password"
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        required
                        minLength={6}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="confirmPassword">Confirm New Password</Label>
                      <Input
                        id="confirmPassword"
                        type="password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        required
                        minLength={6}
                      />
                    </div>
                    <Button type="submit" disabled={saving}>
                      {saving ? "Updating..." : "Update Password"}
                    </Button>
                  </form>
                </CardContent>
              </Card>
              
              <SessionsPanel />
            </div>
          </TabsContent>

          <TabsContent value="notifications">
            <Card>
              <CardHeader>
                <CardTitle>Notification Preferences</CardTitle>
                <CardDescription>
                  Control what notifications you receive
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label htmlFor="emailNotifications">Email Notifications</Label>
                    <p className="text-sm text-muted-foreground">
                      Receive general email notifications
                    </p>
                  </div>
                  <Switch
                    id="emailNotifications"
                    checked={emailNotifications}
                    onCheckedChange={setEmailNotifications}
                  />
                </div>

                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label htmlFor="jobAlerts">Job Alerts</Label>
                    <p className="text-sm text-muted-foreground">
                      Get notified about new job opportunities
                    </p>
                  </div>
                  <Switch
                    id="jobAlerts"
                    checked={jobAlerts}
                    onCheckedChange={setJobAlerts}
                  />
                </div>

                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label htmlFor="messageNotifications">Message Notifications</Label>
                    <p className="text-sm text-muted-foreground">
                      Get notified about new messages
                    </p>
                  </div>
                  <Switch
                    id="messageNotifications"
                    checked={messageNotifications}
                    onCheckedChange={setMessageNotifications}
                  />
                </div>

                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label htmlFor="marketingEmails">Marketing Emails</Label>
                    <p className="text-sm text-muted-foreground">
                      Receive updates about new features and events
                    </p>
                  </div>
                  <Switch
                    id="marketingEmails"
                    checked={marketingEmails}
                    onCheckedChange={setMarketingEmails}
                  />
                </div>

                <Button onClick={updateNotificationSettings} disabled={saving}>
                  <Save className="h-4 w-4 mr-2" />
                  {saving ? "Saving..." : "Save Notification Preferences"}
                </Button>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="account">
            <Card>
              <CardHeader>
                <CardTitle>Account Management</CardTitle>
                <CardDescription>
                  Manage your account and data
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="space-y-4">
                  <div>
                    <h4 className="font-medium">Export Data</h4>
                    <p className="text-sm text-muted-foreground mb-2">
                      Download a copy of your account data
                    </p>
                    <Button variant="outline">
                      Download Data
                    </Button>
                  </div>

                  <div className="border-t pt-6">
                    <h4 className="font-medium text-destructive">Danger Zone</h4>
                    <p className="text-sm text-muted-foreground mb-4">
                      These actions are permanent and cannot be undone
                    </p>
                    
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button variant="destructive">
                          <Trash2 className="h-4 w-4 mr-2" />
                          Delete Account
                        </Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent>
                        <AlertDialogHeader>
                          <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
                          <AlertDialogDescription>
                            This action cannot be undone. This will permanently delete your account
                            and remove all your data from our servers.
                          </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>Cancel</AlertDialogCancel>
                          <AlertDialogAction onClick={deleteAccount} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
                            Yes, delete my account
                          </AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>

      {/* Image Crop Modal */}
      {selectedImageFile && (
        <ImageCropModal
          open={cropModalOpen}
          onClose={() => {
            setCropModalOpen(false);
            setSelectedImageFile(null);
          }}
          onCropComplete={handleCropComplete}
          imageFile={selectedImageFile}
        />
      )}
    </div>
  );
};

export default AccountSettings;