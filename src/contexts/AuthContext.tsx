import React, { createContext, useContext, useEffect, useState, useRef } from 'react';
import { User, Session, AuthError, Subscription } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';
import { AuthContext, AuthContextType } from './auth-context';
import { secureAuth, sessionSecurity } from '@/utils/security';
import { SECURITY_CONFIG, logSecurityEvent } from '@/config/security';

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [lastActivity, setLastActivity] = useState<Date | null>(new Date());
  const [userSessionId, setUserSessionId] = useState<string | null>(typeof window !== 'undefined' ? localStorage.getItem('user_session_id') : null);
  const [isGraceWindow, setIsGraceWindow] = useState(false);
  
  // Use refs to avoid stale closures in event handlers
  const lastActivityRef = useRef<Date | null>(new Date());
  const sessionRef = useRef<Session | null>(null);
  const hasHydratedRef = useRef<boolean>(false);
  const graceTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const isTabVisibleRef = useRef<boolean>(true);

  useEffect(() => {
    let mounted = true;
    let subscription: Subscription | null = null;
    
    // Set up auth state listener with error handling
    const setupAuth = async () => {
      try {
        // Set up the subscription
        const { data } = supabase.auth.onAuthStateChange(
          (event, session) => {
            console.log('Auth state change:', event, session?.user?.email, 'hasHydrated:', hasHydratedRef.current);
            if (mounted) {
              // Clear any pending grace window
              if (graceTimeoutRef.current) {
                clearTimeout(graceTimeoutRef.current);
                graceTimeoutRef.current = null;
                setIsGraceWindow(false);
              }

              // Handle successful auth events
              if (session) {
                setSession(session);
                setUser(session?.user ?? null);
                sessionRef.current = session;
                setIsGraceWindow(false);
                
                // Reset activity tracking on successful auth
                if (event === 'SIGNED_IN') {
                  const now = new Date();
                  setLastActivity(now);
                  lastActivityRef.current = now;
                  console.log('User signed in, activity tracking started');
                }
              }
              
              // Handle SIGNED_OUT with grace window for recovery
              else if (event === 'SIGNED_OUT') {
                console.log('SIGNED_OUT detected, starting grace window for recovery...');
                setIsGraceWindow(true);
                
                // Give 3 seconds to attempt session recovery
                graceTimeoutRef.current = setTimeout(async () => {
                  try {
                    // Attempt to recover session
                    const { data: { session: recoveredSession } } = await supabase.auth.getSession();
                    if (recoveredSession) {
                      console.log('Session recovered during grace window');
                      setSession(recoveredSession);
                      setUser(recoveredSession.user);
                      sessionRef.current = recoveredSession;
                      setIsGraceWindow(false);
                      return;
                    }
                  } catch (error) {
                    console.warn('Session recovery failed:', error);
                  }
                  
                  // No recovery possible, proceed with logout
                  console.log('Grace window expired, proceeding with logout');
                  setSession(null);
                  setUser(null);
                  sessionRef.current = null;
                  setIsGraceWindow(false);
                }, 3000);
              }
              
              // Only set loading=false for post-hydration events, not INITIAL_SESSION
              if (hasHydratedRef.current && event !== 'INITIAL_SESSION') {
                setLoading(false);
              }
              
              if (!session && event === 'TOKEN_REFRESHED') {
                console.warn('Token refresh resulted in null session - potential issue');
              }
            }
          }
        );
        subscription = data.subscription;

        // Get initial session - this is the critical hydration step
        const { data: { session }, error } = await supabase.auth.getSession();
        if (error) {
          console.error('Session error:', error);
        }
        
        if (mounted) {
          setSession(session);
          setUser(session?.user ?? null);
          sessionRef.current = session;
          hasHydratedRef.current = true;
          setLoading(false); // Only set loading=false after hydration completes
          
          console.log('Auth hydration complete:', session ? `user ${session.user?.email}` : 'no session');
          
          // Log successful session restoration
          if (session) {
            console.log('Session restored for user:', session.user?.email);
          }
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
    return await secureAuth.signIn(email, password, async (sanitizedEmail: string, pass: string) => {
      const { error } = await supabase.auth.signInWithPassword({
        email: sanitizedEmail,
        password: pass,
      });
      return { error };
    });
  };

  const signUp = async (email: string, password: string, firstName?: string, lastName?: string) => {
    return await secureAuth.signUp(email, password, firstName, lastName, async (sanitizedEmail: string, pass: string, fName?: string, lName?: string) => {
      const redirectUrl = `${window.location.origin}/`;
      
      const { error } = await supabase.auth.signUp({
        email: sanitizedEmail,
        password: pass,
        options: {
          emailRedirectTo: redirectUrl,
          data: {
            first_name: fName,
            last_name: lName,
          }
        }
      });
      return { error };
    });
  };

  const signOut = async () => {
    console.log('Manual sign out initiated');
    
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
    lastActivityRef.current = null;
    sessionRef.current = null;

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

  // Enhanced session management with 2-hour TTL and activity tracking
  useEffect(() => {
    if (session) {
      // Check for session expiry on activity
      const checkSessionExpiry = () => {
        if (sessionSecurity.isSessionExpired(lastActivityRef.current)) {
          console.warn('Session expired due to inactivity');
          sessionSecurity.logSessionExpiry(user?.id);
          signOut();
          return;
        }
      };

      const updateActivity = () => {
        // Check session expiry before updating activity
        checkSessionExpiry();
        lastActivityRef.current = sessionSecurity.updateActivity();
      };
      
      // Listen for user activity but exclude input events that cause re-renders
      const events = [
        'mousedown', 'mousemove', 'keypress', 'keydown', 'scroll', 'touchstart',
        'click'
      ];
      
      events.forEach(event => {
        document.addEventListener(event, updateActivity, true);
      });

      // Initial activity update
      const now = sessionSecurity.updateActivity();
      setLastActivity(now);
      lastActivityRef.current = now;

      // Sync ref to state and check session expiry every 30 seconds
      const syncInterval = setInterval(() => {
        checkSessionExpiry();
        
        const lastRefActivity = lastActivityRef.current;
        if (lastRefActivity && (!lastActivity || lastRefActivity.getTime() !== lastActivity.getTime())) {
          setLastActivity(lastRefActivity);
        }
      }, 30000); // Check every 30 seconds instead of 5

      return () => {
        events.forEach(event => {
          document.removeEventListener(event, updateActivity, true);
        });
        clearInterval(syncInterval);
      };
    }
  }, [session]); // Removed lastActivity dependency to prevent infinite loop

  // Track tab visibility to pause heartbeats when hidden
  useEffect(() => {
    const handleVisibilityChange = () => {
      isTabVisibleRef.current = !document.hidden;
      console.log('Tab visibility changed:', isTabVisibleRef.current ? 'visible' : 'hidden');
    };
    
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, []);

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
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const { data, error } = await (supabase as any)
            .from('user_sessions')
            .insert({
              user_id: user.id,
              session_token: session?.access_token || null,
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
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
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

    // Enhanced heartbeat with security event logging every 2 minutes
    const interval = setInterval(async () => {
      try {
        // Skip heartbeat if tab is hidden to reduce cross-tab conflicts
        if (!isTabVisibleRef.current) {
          console.log('Skipping heartbeat - tab hidden');
          return;
        }

        // Check for session expiry before heartbeat
        if (sessionSecurity.isSessionExpired(lastActivityRef.current)) {
          console.warn('Session expired during heartbeat check');
          sessionSecurity.logSessionExpiry(user?.id);
          signOut();
          return;
        }

        const id = typeof window !== 'undefined' ? localStorage.getItem('user_session_id') : null;
        if (!id || !sessionRef.current) return;
        
        await supabase
          .from('user_sessions')
          .update({ last_active_at: new Date().toISOString() })
          .eq('id', id)
          .eq('is_active', true);
          
        console.log('Heartbeat sent (tab visible)');
      } catch (e) {
        console.warn('Heartbeat failed', e);
        // Log potential security issue
        logSecurityEvent({
          type: 'suspicious_activity',
          userId: user?.id,
          details: { reason: 'heartbeat_failure', error: e.message },
        });
      }
    }, 120000); // Every 2 minutes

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
    lastActivity,
    isGraceWindow,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}