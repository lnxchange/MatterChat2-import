import { useAuth } from "@/contexts/AuthContext";
import { ProfileImage } from "@/components/ProfileImage";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Settings, LogOut, Shield } from "lucide-react";
import { useRole } from "@/hooks/useRole";
import { Link } from "react-router-dom";
import { useEffect, useState, useCallback, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";

interface Profile {
  first_name: string | null;
  last_name: string | null;
  profile_picture: string | null;
}

export function UserMenu() {
  const { signOut, user } = useAuth();
  const { isAdmin, isModerator } = useRole();
  const [profile, setProfile] = useState<Profile | null>(null);
  const isMountedRef = useRef(true);

  const loadProfile = useCallback(async () => {
    if (!user?.id || !isMountedRef.current) return;
    
    const { data } = await supabase
      .from('profiles')
      .select('first_name, last_name, profile_picture')
      .eq('user_id', user.id)
      .single();
    
    if (data && isMountedRef.current) {
      setProfile(prev => {
        // Only update if data has actually changed
        if (!prev || 
            prev.first_name !== data.first_name || 
            prev.last_name !== data.last_name || 
            prev.profile_picture !== data.profile_picture) {
          return data;
        }
        return prev;
      });
    }
  }, [user?.id]);

  useEffect(() => {
    isMountedRef.current = true;
    loadProfile();
    
    return () => {
      isMountedRef.current = false;
    };
  }, [loadProfile]);

  useEffect(() => {
    // Listen for profile update events
    const handleProfileUpdate = () => {
      loadProfile();
    };

    window.addEventListener('profile:updated', handleProfileUpdate);
    
    return () => {
      window.removeEventListener('profile:updated', handleProfileUpdate);
    };
  }, [loadProfile]);

  const displayName = profile?.first_name 
    ? `${profile.first_name} ${profile.last_name || ''}`.trim()
    : user?.email?.split('@')[0] || 'User';

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button className="flex items-center gap-2 hover:opacity-80 transition-opacity">
          <ProfileImage
            src={profile?.profile_picture}
            alt={displayName}
            fallbackText={displayName}
            size="sm"
            className="h-8 w-8"
          />
          <span className="hidden md:block text-sm font-medium text-foreground">
            {displayName}
          </span>
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56 bg-card z-50">
        <div className="px-2 py-1.5">
          <p className="text-sm font-medium">{displayName}</p>
          <p className="text-xs text-muted-foreground">{user?.email}</p>
        </div>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link to="/account-settings" className="flex items-center gap-2 w-full">
            <Settings className="h-4 w-4" />
            Account Settings
          </Link>
        </DropdownMenuItem>
        
        {(isAdmin || isModerator) && (
          <DropdownMenuItem asChild>
            <Link to="/security" className="flex items-center gap-2 w-full">
              <Shield className="h-4 w-4" />
              Security Dashboard
            </Link>
          </DropdownMenuItem>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={signOut} className="flex items-center gap-2 text-destructive">
          <LogOut className="h-4 w-4" />
          Sign Out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}