import React, { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { ProfileImage } from "@/components/ProfileImage";
import { ImageCropModal } from "@/components/ImageCropModal";
import { SecurityOverview } from "@/components/security/SecurityOverview";
import { SessionsPanel } from "@/components/security/SessionsPanel";
import { X, Plus } from "lucide-react";

const profileSchema = z.object({
  // Identity
  display_name: z.string().optional(),
  first_name: z.string().optional(),
  last_name: z.string().optional(),
  email: z.string().email().optional(),
  phone: z.string().optional(),
  
  // Professional Info
  practice_name: z.string().optional(),
  practice_areas: z.array(z.string()).default([]),
  practice_description: z.string().optional(),
  specialization_tags: z.array(z.string()).default([]),
  work_specialties: z.string().optional(),
  abn: z.string().optional(),
  
  // Personal Info
  about_me: z.string().optional(),
  education: z.string().optional(),
  achievements: z.string().optional(),
  interests: z.string().optional(),
  
  // Contact & Links
  address: z.string().optional(),
  website: z.string().url().optional().or(z.literal("")),
  linkedin: z.string().url().optional().or(z.literal("")),
  preferred_communication: z.string().optional(),
  
  // Preferences
  time_zone: z.string().optional(),
});

type ProfileFormData = z.infer<typeof profileSchema>;

const PRACTICE_AREAS = [
  "Corporate Law", "Criminal Law", "Family Law", "Property Law", "Employment Law",
  "Intellectual Property", "Tax Law", "Immigration Law", "Personal Injury", "Wills & Estates"
];

const COMMUNICATION_PREFERENCES = [
  "Email", "Phone", "Video Call", "In Person", "Text/SMS"
];

const TIMEZONES = [
  "Australia/Sydney", "Australia/Melbourne", "Australia/Brisbane", 
  "Australia/Perth", "Australia/Adelaide", "Australia/Darwin"
];

export default function AccountSettings() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [newPracticeArea, setNewPracticeArea] = useState("");
  const [newSpecialization, setNewSpecialization] = useState("");

  const form = useForm<ProfileFormData>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      practice_areas: [],
      specialization_tags: [],
    }
  });

  useEffect(() => {
    if (!user) return;
    
    const loadProfile = async () => {
      setLoading(true);
      try {
        const { data } = await supabase
          .from("profiles")
          .select("*")
          .eq("user_id", user.id)
          .maybeSingle();
        
        if (data) {
          form.reset({
            display_name: data.display_name || "",
            first_name: data.first_name || "",
            last_name: data.last_name || "",
            email: data.email || user.email || "",
            phone: data.phone || "",
            practice_name: data.practice_name || "",
            practice_areas: data.practice_areas || [],
            practice_description: data.practice_description || "",
            specialization_tags: data.specialization_tags || [],
            work_specialties: data.work_specialties || "",
            abn: data.abn || "",
            about_me: data.about_me || "",
            education: data.education || "",
            achievements: data.achievements || "",
            interests: data.interests || "",
            address: data.address || "",
            website: data.website || "",
            linkedin: data.linkedin || "",
            preferred_communication: data.preferred_communication || "",
            time_zone: data.time_zone || "Australia/Sydney",
          });
          setAvatarUrl(data.profile_picture);
        } else {
          // Initialize with user email if no profile exists
          form.setValue("email", user.email || "");
        }
      } catch (error) {
        console.error("Error loading profile:", error);
      } finally {
        setLoading(false);
      }
    };

    loadProfile();
  }, [user, form]);

  const onSubmit = async (data: ProfileFormData) => {
    if (!user) return;
    
    setLoading(true);
    try {
      const { error } = await supabase.from("profiles").upsert({
        user_id: user.id,
        display_name: data.display_name,
        first_name: data.first_name,
        last_name: data.last_name,
        email: data.email,
        phone: data.phone,
        practice_name: data.practice_name,
        practice_areas: data.practice_areas,
        practice_description: data.practice_description,
        specialization_tags: data.specialization_tags,
        work_specialties: data.work_specialties,
        abn: data.abn,
        about_me: data.about_me,
        education: data.education,
        achievements: data.achievements,
        interests: data.interests,
        address: data.address,
        website: data.website,
        linkedin: data.linkedin,
        preferred_communication: data.preferred_communication,
        time_zone: data.time_zone,
        profile_picture: avatarUrl,
      }, {
        onConflict: 'user_id'
      });
      
      if (error) throw error;
      
      // Dispatch custom event to refresh header
      window.dispatchEvent(new CustomEvent('profile:updated'));
      
      toast({ title: "Profile updated successfully" });
    } catch (error) {
      console.error("Error saving profile:", error);
      toast({ title: "Error", description: "Failed to update profile", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const changePassword = async () => {
    if (!newPassword) return;
    setLoading(true);
    try {
      await supabase.auth.updateUser({ password: newPassword });
      setNewPassword("");
      toast({ title: "Password changed successfully" });
    } catch (error) {
      toast({ title: "Error", description: "Failed to change password", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const uploadAvatar = async (blob: Blob) => {
    if (!user) return;
    
    try {
      const fileExt = 'png';
      const fileName = `${user.id}/avatar.${fileExt}`;
      
      const { data, error } = await supabase.storage
        .from('profile-avatars')
        .upload(fileName, blob, {
          cacheControl: '3600',
          upsert: true
        });

      if (error) throw error;

      const { data: { publicUrl } } = supabase.storage
        .from('profile-avatars')
        .getPublicUrl(fileName);

      // Add cache busting timestamp
      const timestampedUrl = `${publicUrl}?v=${Date.now()}`;
      setAvatarUrl(timestampedUrl);
      
      // Immediately update the database
      const { error: updateError } = await supabase
        .from('profiles')
        .upsert({
          user_id: user.id,
          profile_picture: timestampedUrl,
        }, {
          onConflict: 'user_id'
        });
        
      if (updateError) throw updateError;
      
      // Dispatch custom event to refresh header immediately
      window.dispatchEvent(new CustomEvent('profile:updated'));
      
      toast({ title: "Profile picture updated" });
    } catch (error) {
      console.error("Error uploading avatar:", error);
      toast({ title: "Error", description: "Failed to upload profile picture", variant: "destructive" });
    }
  };

  const onPickImage = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadFile(file);
    setUploadOpen(true);
  };

  const onCropComplete = async (blob: Blob) => {
    await uploadAvatar(blob);
    setUploadOpen(false);
    setUploadFile(null);
  };

  const addPracticeArea = () => {
    if (!newPracticeArea.trim()) return;
    const currentAreas = form.getValues("practice_areas");
    if (!currentAreas.includes(newPracticeArea)) {
      form.setValue("practice_areas", [...currentAreas, newPracticeArea]);
    }
    setNewPracticeArea("");
  };

  const removePracticeArea = (area: string) => {
    const currentAreas = form.getValues("practice_areas");
    form.setValue("practice_areas", currentAreas.filter(a => a !== area));
  };

  const addSpecialization = () => {
    if (!newSpecialization.trim()) return;
    const currentTags = form.getValues("specialization_tags");
    if (!currentTags.includes(newSpecialization)) {
      form.setValue("specialization_tags", [...currentTags, newSpecialization]);
    }
    setNewSpecialization("");
  };

  const removeSpecialization = (tag: string) => {
    const currentTags = form.getValues("specialization_tags");
    form.setValue("specialization_tags", currentTags.filter(t => t !== tag));
  };

  return (
    <section className="space-y-6">
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)}>
          <Tabs defaultValue="profile">
            <div className="flex items-center justify-between mb-6">
              <TabsList>
                <TabsTrigger value="profile">Profile</TabsTrigger>
                <TabsTrigger value="security">Security</TabsTrigger>
                <TabsTrigger value="preferences">Preferences</TabsTrigger>
              </TabsList>
              
              <Button type="submit" disabled={loading} className="ml-4">
                {loading ? "Saving..." : "Save Profile"}
              </Button>
            </div>

            <TabsContent value="profile" className="space-y-6">
              {/* Identity Section */}
              <Card>
                <CardHeader>
                  <CardTitle>Identity & Contact</CardTitle>
                </CardHeader>
                <CardContent className="space-y-6">
                  <div className="flex items-center gap-4">
                    <ProfileImage 
                      src={avatarUrl} 
                      fallbackText={`${form.getValues("first_name")} ${form.getValues("last_name")}`} 
                      size="lg" 
                    />
                    <div className="space-y-2">
                      <input type="file" accept="image/*" onChange={onPickImage} />
                      <p className="text-xs text-muted-foreground">Upload a square image for best results.</p>
                    </div>
                  </div>
                  
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <FormField
                      control={form.control}
                      name="display_name"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Display Name</FormLabel>
                          <FormControl>
                            <Input {...field} placeholder="How you'd like to be known" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    
                    <FormField
                      control={form.control}
                      name="email"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Email</FormLabel>
                          <FormControl>
                            <Input {...field} disabled />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    
                    <FormField
                      control={form.control}
                      name="first_name"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>First Name</FormLabel>
                          <FormControl>
                            <Input {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    
                    <FormField
                      control={form.control}
                      name="last_name"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Last Name</FormLabel>
                          <FormControl>
                            <Input {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    
                    <FormField
                      control={form.control}
                      name="phone"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Phone</FormLabel>
                          <FormControl>
                            <Input {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    
                    <FormField
                      control={form.control}
                      name="address"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Address</FormLabel>
                          <FormControl>
                            <Input {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                </CardContent>
              </Card>

              {/* Professional Info Section */}
              <Card>
                <CardHeader>
                  <CardTitle>Professional Information</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <FormField
                      control={form.control}
                      name="practice_name"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Practice Name</FormLabel>
                          <FormControl>
                            <Input {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    
                    <FormField
                      control={form.control}
                      name="abn"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>ABN</FormLabel>
                          <FormControl>
                            <Input {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                  
                  <FormField
                    control={form.control}
                    name="practice_description"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Practice Description</FormLabel>
                        <FormControl>
                          <Textarea {...field} rows={3} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  
                  <FormField
                    control={form.control}
                    name="work_specialties"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Work Specialties</FormLabel>
                        <FormControl>
                          <Textarea {...field} rows={2} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  
                  {/* Practice Areas */}
                  <div>
                    <FormLabel>Practice Areas</FormLabel>
                    <div className="flex flex-wrap gap-2 mb-2">
                      {form.watch("practice_areas").map(area => (
                        <Badge key={area} variant="secondary" className="flex items-center gap-1">
                          {area}
                          <X 
                            className="h-3 w-3 cursor-pointer hover:text-destructive" 
                            onClick={() => removePracticeArea(area)}
                          />
                        </Badge>
                      ))}
                    </div>
                    <div className="flex gap-2">
                      <Select value={newPracticeArea} onValueChange={setNewPracticeArea}>
                        <SelectTrigger className="flex-1">
                          <SelectValue placeholder="Select practice area" />
                        </SelectTrigger>
                        <SelectContent>
                          {PRACTICE_AREAS.map(area => (
                            <SelectItem key={area} value={area}>{area}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <Button type="button" onClick={addPracticeArea} size="sm">
                        <Plus className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                  
                  {/* Specialization Tags */}
                  <div>
                    <FormLabel>Specialization Tags</FormLabel>
                    <div className="flex flex-wrap gap-2 mb-2">
                      {form.watch("specialization_tags").map(tag => (
                        <Badge key={tag} variant="outline" className="flex items-center gap-1">
                          {tag}
                          <X 
                            className="h-3 w-3 cursor-pointer hover:text-destructive" 
                            onClick={() => removeSpecialization(tag)}
                          />
                        </Badge>
                      ))}
                    </div>
                    <div className="flex gap-2">
                      <Input 
                        value={newSpecialization}
                        onChange={(e) => setNewSpecialization(e.target.value)}
                        placeholder="Add specialization tag"
                        onKeyPress={(e) => e.key === 'Enter' && (e.preventDefault(), addSpecialization())}
                      />
                      <Button type="button" onClick={addSpecialization} size="sm">
                        <Plus className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Personal Info Section */}
              <Card>
                <CardHeader>
                  <CardTitle>Personal Information</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <FormField
                    control={form.control}
                    name="about_me"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>About Me</FormLabel>
                        <FormControl>
                          <Textarea {...field} rows={4} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  
                  <FormField
                    control={form.control}
                    name="education"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Education</FormLabel>
                        <FormControl>
                          <Textarea {...field} rows={3} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  
                  <FormField
                    control={form.control}
                    name="achievements"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Achievements</FormLabel>
                        <FormControl>
                          <Textarea {...field} rows={3} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  
                  <FormField
                    control={form.control}
                    name="interests"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Interests</FormLabel>
                        <FormControl>
                          <Textarea {...field} rows={2} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </CardContent>
              </Card>

              {/* Contact & Links Section */}
              <Card>
                <CardHeader>
                  <CardTitle>Contact & Links</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <FormField
                      control={form.control}
                      name="website"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Website</FormLabel>
                          <FormControl>
                            <Input {...field} placeholder="https://example.com" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    
                    <FormField
                      control={form.control}
                      name="linkedin"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>LinkedIn</FormLabel>
                          <FormControl>
                            <Input {...field} placeholder="https://linkedin.com/in/..." />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                  
                  <FormField
                    control={form.control}
                    name="preferred_communication"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Preferred Communication</FormLabel>
                        <Select onValueChange={field.onChange} value={field.value}>
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue placeholder="Select communication preference" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {COMMUNICATION_PREFERENCES.map(pref => (
                              <SelectItem key={pref} value={pref}>{pref}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </CardContent>
              </Card>

              <div className="flex justify-end">
                <Button type="submit" disabled={loading}>
                  {loading ? "Saving..." : "Save Profile"}
                </Button>
              </div>
            </TabsContent>

            <TabsContent value="security">
              <div className="grid grid-cols-1 gap-6">
                <SecurityOverview />
                
                <Card>
                  <CardHeader>
                    <CardTitle>Change Password</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div>
                      <FormLabel htmlFor="new_password">New Password</FormLabel>
                      <Input 
                        id="new_password" 
                        type="password" 
                        value={newPassword} 
                        onChange={(e) => setNewPassword(e.target.value)} 
                      />
                    </div>
                    <Button onClick={changePassword} disabled={!newPassword || loading}>
                      Update Password
                    </Button>
                  </CardContent>
                </Card>
                
                <SessionsPanel />
                
                <Card>
                  <CardHeader>
                    <CardTitle>Danger Zone</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button variant="destructive">Request Account Deletion</Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent>
                        <AlertDialogHeader>
                          <AlertDialogTitle>Are you sure?</AlertDialogTitle>
                          <AlertDialogDescription>
                            This will notify support to schedule deletion subject to compliance obligations.
                          </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>Cancel</AlertDialogCancel>
                          <AlertDialogAction
                            onClick={() =>
                              toast({
                                title: "Account deletion requested",
                                description: "Please contact support to complete account deletion.",
                              })
                            }
                          >
                            Confirm
                          </AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  </CardContent>
                </Card>
              </div>
            </TabsContent>

            <TabsContent value="preferences">
              <Card>
                <CardHeader>
                  <CardTitle>Preferences</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <FormField
                    control={form.control}
                    name="time_zone"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Timezone</FormLabel>
                        <Select onValueChange={field.onChange} value={field.value}>
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue placeholder="Select timezone" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {TIMEZONES.map(tz => (
                              <SelectItem key={tz} value={tz}>{tz}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  
                  <Button type="submit" disabled={loading}>
                    {loading ? "Saving..." : "Save Preferences"}
                  </Button>
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </form>
      </Form>

      {uploadOpen && uploadFile && (
        <ImageCropModal
          open={uploadOpen}
          onClose={() => {
            setUploadOpen(false);
            setUploadFile(null);
          }}
          onCropComplete={onCropComplete}
          imageFile={uploadFile}
        />
      )}
    </section>
  );
}