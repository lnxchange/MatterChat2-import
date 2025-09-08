// Utility functions for consistent name and profile display

// Base interface for display operations - compatible with both full User and DisplayProfile
interface BaseProfileInterface {
  user_id?: string;
  first_name?: string | null;
  last_name?: string | null;
  practice_name?: string | null;
  email?: string;
  display_name?: string | null;
}

export const getDisplayName = (profile: BaseProfileInterface | null): string => {
  if (!profile) return 'Anonymous';
  
  // Try display_name first
  if (profile.display_name?.trim()) {
    return profile.display_name.trim();
  }
  
  // Try first + last name
  const firstName = profile.first_name?.trim() || '';
  const lastName = profile.last_name?.trim() || '';
  
  if (firstName && lastName) {
    return `${firstName} ${lastName}`;
  }
  
  if (firstName) return firstName;
  if (lastName) return lastName;
  
  // Try practice name
  if (profile.practice_name?.trim()) {
    return profile.practice_name.trim();
  }
  
  // Try email without domain
  if (profile.email?.trim()) {
    const emailPart = profile.email.split('@')[0];
    return emailPart || profile.email;
  }
  
  return 'Anonymous';
};

export const getProfileInitials = (profile: BaseProfileInterface | null): string => {
  if (!profile) return 'A';
  
  const displayName = getDisplayName(profile);
  
  // If it's "Anonymous", return "A"
  if (displayName === 'Anonymous') return 'A';
  
  // Split by spaces and take first letter of each word
  const words = displayName.split(' ').filter(word => word.length > 0);
  
  if (words.length >= 2) {
    return (words[0][0] + words[1][0]).toUpperCase();
  }
  
  if (words.length === 1) {
    return words[0][0].toUpperCase();
  }
  
  return 'A';
};

export const getProfileLink = (profile: BaseProfileInterface | null): string | null => {
  if (!profile) return null;
  
  // Always prefer user_id for profile navigation
  return profile.user_id || null;
};