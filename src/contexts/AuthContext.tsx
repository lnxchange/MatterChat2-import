import React, { createContext, useContext, useEffect, useState } from 'react';
import { User, Session } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';

interface AuthContextType {
  user: User | null;
  session: Session | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<{ error?: any }>;
  signUp: (email: string, password: string, firstName?: string, lastName?: string) => Promise<{ error?: any }>;
  signOut: () => Promise<void>;
  resetPassword: (email: string) => Promise<{ error?: any }>;
  sessionTimeoutMinutes: number;
  lastActivity: Date | null;
  isSessionValid: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [lastActivity, setLastActivity] = useState<Date | null>(new Date());
  const [userSessionId, setUserSessionId] = useState<string | null>(typeof window !== 'undefined' ? localStorage.getItem('user_session_id') : null);
  const sessionTimeoutMinutes = 120; // 2 hours

  useEffect(() => {
    let mounted = true;
    let subscription: any = null;
    
    // Set up auth state listener with error handling
    const setupAuth = async () => {
      try {
        // Set up the subscription
        const { data } = supabase.auth.onAuthStateChange(
          (event, session) => {
            console.log('Auth state change:', event, session?.user?.email);
            if (mounted) {
              setSession(session);
              setUser(session?.user ?? null);
              setLoading(false);
            }
          }
        );
        subscription = data.subscription;

        // Get initial session
        const { data: { session }, error } = await supabase.auth.getSession();
        if (error) {
          console.error('Session error:', error);
        }
        
        if (mounted) {
          setSession(session);
          setUser(session?.user ?? null);
          setLoading(false);
        }
      } catch (error) {
        console.error('Auth setup error:', error);
        if (mounted) {
          setLoading(false);
        }
      }
    };

    setupAuth();
    
    return () => {
      mounted = false;
      if (subscription) {
        subscription.unsubscribe();
      }
    };
  }, []);

  const signIn = async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    return { error };
  };

  const signUp = async (email: string, password: string, firstName?: string, lastName?: string) => {
    const redirectUrl = `${window.location.origin}/`;
    
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: redirectUrl,
        data: {
          first_name: firstName,
          last_name: lastName,
        }
      }
    });
    return { error };
  };

  const signOut = async () => {
    // Log security event for sign out
    if (user) {
      try {
        await supabase.rpc('log_security_event', {
          _event_type: 'sign_out',
          _event_details: { timestamp: new Date().toISOString() },
          _risk_score: 5
        });
      } catch (error) {
        console.warn('Failed to log sign out event:', error);
      }
    }
    
    await supabase.auth.signOut();
    setLastActivity(null);

    // Revoke current user session row
    try {
      const id = typeof window !== 'undefined' ? localStorage.getItem('user_session_id') : null;
      if (id) {
        await supabase
          .from('user_sessions')
          .update({ is_active: false, revoked_at: new Date().toISOString() })
          .eq('id', id);
        localStorage.removeItem('user_session_id');
        setUserSessionId(null);
      }
    } catch (err) {
      console.warn('Failed to revoke current user session on sign out', err);
    }
  };

  const resetPassword = async (email: string) => {
    const redirectUrl = `${window.location.origin}/reset-password`;
    
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: redirectUrl,
    });
    return { error };
  };

  // Calculate if session is still valid
  const isSessionValid = () => {
    if (!session || !lastActivity) return false;
    
    const now = new Date();
    const timeDiff = now.getTime() - lastActivity.getTime();
    const minutesDiff = timeDiff / (1000 * 60);
    
    return minutesDiff < sessionTimeoutMinutes;
  };

  // Update activity on user interactions
  useEffect(() => {
    if (session) {
      const updateActivity = () => setLastActivity(new Date());
      
      // Listen for user activity
      const events = ['mousedown', 'mousemove', 'keypress', 'scroll', 'touchstart'];
      events.forEach(event => {
        document.addEventListener(event, updateActivity, true);
      });

      return () => {
        events.forEach(event => {
          document.removeEventListener(event, updateActivity, true);
        });
      };
    }
  }, [session]);

  // Check session validity periodically
  useEffect(() => {
    if (session) {
      const interval = setInterval(() => {
        if (!isSessionValid()) {
          console.log('Session expired due to inactivity');
          signOut();
        }
      }, 60000); // Check every minute

      return () => clearInterval(interval);
    }
  }, [session]);

  // Create or resume a user session record and heartbeat
  useEffect(() => {
    if (!user || !session) return;

    const createOrResumeSession = async () => {
      try {
        let currentId = typeof window !== 'undefined' ? localStorage.getItem('user_session_id') : null;
        if (!currentId) {
          const ua = navigator.userAgent;
          const device_info = {
            language: navigator.language,
            platform: navigator.platform,
            viewport: { w: window.innerWidth, h: window.innerHeight }
          };
          const { data, error } = await (supabase as any)
            .from('user_sessions')
            .insert({
              user_id: user.id,
              session_token: (session as any)?.access_token || null,
              session_label: window.location.host,
              user_agent: ua,
              device_info
            })
            .select('id')
            .single();
          if (!error && data?.id) {
            currentId = data.id;
            localStorage.setItem('user_session_id', currentId);
            setUserSessionId(currentId);
          }
        } else {
          setUserSessionId(currentId);
          // touch session
          await (supabase as any)
            .from('user_sessions')
            .update({ last_active_at: new Date().toISOString() })
            .eq('id', currentId);
        }
      } catch (e) {
        console.warn('Failed to create/resume user session', e);
      }
    };

    createOrResumeSession();

    const interval = setInterval(async () => {
      try {
        const id = typeof window !== 'undefined' ? localStorage.getItem('user_session_id') : null;
        if (!id) return;
        await supabase
          .from('user_sessions')
          .update({ last_active_at: new Date().toISOString() })
          .eq('id', id)
          .eq('is_active', true);
      } catch (e) {
        console.warn('Heartbeat failed', e);
      }
    }, 60000);

    return () => clearInterval(interval);
  }, [user, session]);

  const value = {
    user,
    session,
    loading,
    signIn,
    signUp,
    signOut,
    resetPassword,
    sessionTimeoutMinutes,
    lastActivity,
    isSessionValid: isSessionValid(),
    userSessionId,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}