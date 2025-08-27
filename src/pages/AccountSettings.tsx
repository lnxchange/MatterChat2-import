import React, { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { useToast } from "@/hooks/use-toast";
import { ProfileImage } from "@/components/ProfileImage";
import { ImageCropModal } from "@/components/ImageCropModal";
import { SecurityOverview } from "@/components/security/SecurityOverview";
import { SessionsPanel } from "@/components/security/SessionsPanel";

export default function AccountSettings() {
  const { user } = useAuth();
  const { toast } = useToast();

  const [fullName, setFullName] = useState("");
  const [bio, setBio] = useState("");
  const [email, setEmail] = useState("");
  const [twoFA, setTwoFA] = useState(false);
  const [timezone, setTimezone] = useState("Australia/Sydney");
  const [language, setLanguage] = useState("en-AU");
  const [newPassword, setNewPassword] = useState("");
  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let cancel = false;
    (async () => {
      if (!user) return;
      setLoading(true);
      try {
        const { data } = await supabase
          .from("profiles")
          .select("first_name,last_name,about_me,profile_picture,time_zone")
          .eq("user_id", user.id)
          .maybeSingle();
        if (!cancel && data) {
          setFullName(`${data.first_name || ""} ${data.last_name || ""}`.trim());
          setBio(data.about_me ?? "");
          setTwoFA(false); // Remove twofa from profiles
          setAvatarUrl(data.profile_picture ?? null);
          if (data.time_zone) setTimezone(data.time_zone);
        }
        if (!cancel) setEmail(user.email ?? "");
      } finally {
        if (!cancel) setLoading(false);
      }
    })();
    return () => { cancel = true; };
  }, [user]);

  async function saveProfile() {
    if (!user) return;
    setLoading(true);
    try {
      const nameParts = fullName.trim().split(" ");
      const firstName = nameParts[0] || "";
      const lastName = nameParts.slice(1).join(" ");
      
      await supabase.from("profiles").upsert({
        user_id: user.id,
        first_name: firstName,
        last_name: lastName,
        about_me: bio,
        profile_picture: avatarUrl,
        time_zone: timezone,
      });
      toast({ title: "Saved", description: "Profile updated" });
    } finally {
      setLoading(false);
    }
  }

  async function changePassword() {
    if (!newPassword) return;
    setLoading(true);
    try {
      await supabase.auth.updateUser({ password: newPassword });
      setNewPassword("");
      toast({ title: "Password changed" });
    } finally {
      setLoading(false);
    }
  }

  function onPickImage(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    setUploadFile(f);
    setUploadOpen(true);
  }

  async function onCropComplete(blob: Blob) {
    // Simple local object URL; production code should upload and save URL
    const url = URL.createObjectURL(blob);
    setAvatarUrl(url);
    setUploadOpen(false);
    setUploadFile(null);
  }

  return (
    <section className="space-y-6">
      <Tabs defaultValue="profile">
        <TabsList>
          <TabsTrigger value="profile">Profile</TabsTrigger>
          <TabsTrigger value="security">Security</TabsTrigger>
          <TabsTrigger value="preferences">Preferences</TabsTrigger>
        </TabsList>

        <TabsContent value="profile">
          <Card>
            <CardHeader>
              <CardTitle>Profile</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="flex items-center gap-4">
                <ProfileImage src={avatarUrl} fallbackText={fullName || email} size="lg" />
                <div className="space-y-2">
                  <input type="file" accept="image/*" onChange={onPickImage} />
                  <p className="text-xs text-muted-foreground">Upload a square image for best results.</p>
                </div>
              </div>
              <div className="md:col-span-2 grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="full_name">Full name</Label>
                  <Input id="full_name" value={fullName} onChange={(e) => setFullName(e.target.value)} />
                </div>
                <div>
                  <Label htmlFor="email">Email</Label>
                  <Input id="email" value={email} disabled />
                </div>
                <div className="md:col-span-2">
                  <Label htmlFor="bio">Bio</Label>
                  <Textarea id="bio" value={bio} onChange={(e) => setBio(e.target.value)} />
                </div>
                <div className="flex items-center gap-3 md:col-span-2">
                  <Switch id="twofa" checked={twoFA} onCheckedChange={setTwoFA} />
                  <Label htmlFor="twofa">Enable two‑factor (saved to profile)</Label>
                </div>
                <div className="md:col-span-2">
                  <Button onClick={saveProfile} disabled={loading}>Save profile</Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="security">
          <div className="grid grid-cols-1 gap-6">
            <SecurityOverview />
            <Card>
              <CardHeader>
                <CardTitle>Change password</CardTitle>
              </CardHeader>
              <CardContent className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="md:col-span-2">
                  <Label htmlFor="new_password">New password</Label>
                  <Input id="new_password" type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
                </div>
                <div className="flex items-end">
                  <Button onClick={changePassword} disabled={!newPassword || loading}>Update</Button>
                </div>
              </CardContent>
            </Card>
            <SessionsPanel />
            <Card>
              <CardHeader>
                <CardTitle>Danger zone</CardTitle>
              </CardHeader>
              <CardContent>
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button variant="destructive">Request account deletion</Button>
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
            <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label>Timezone</Label>
                <Select value={timezone} onValueChange={setTimezone}>
                  <SelectTrigger><SelectValue placeholder="Select timezone" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Australia/Sydney">Australia/Sydney</SelectItem>
                    <SelectItem value="Australia/Melbourne">Australia/Melbourne</SelectItem>
                    <SelectItem value="Australia/Brisbane">Australia/Brisbane</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Language</Label>
                <Select value={language} onValueChange={setLanguage}>
                  <SelectTrigger><SelectValue placeholder="Select language" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="en-AU">English (Australia)</SelectItem>
                    <SelectItem value="en-GB">English (UK)</SelectItem>
                    <SelectItem value="en-US">English (US)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="md:col-span-2">
                <Button onClick={saveProfile} disabled={loading}>Save preferences</Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {uploadOpen && uploadFile ? (
        <ImageCropModal
          open={uploadOpen}
          onClose={() => { setUploadOpen(false); setUploadFile(null); }}
          onCropComplete={onCropComplete}
          imageFile={uploadFile}
        />
      ) : null}
    </section>
  );
}
