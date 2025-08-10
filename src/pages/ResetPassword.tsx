import { useState, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { usePasswordBreachCheck } from "@/hooks/usePasswordBreachCheck";
import PasswordStrengthMeter from "@/components/security/PasswordStrengthMeter";
import { validatePasswordRules, defaultRules, usePasswordStrength } from "@/hooks/usePasswordStrength";
const ResetPassword = () => {
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [validSession, setValidSession] = useState(false);
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { toast } = useToast();
  const { checkPassword } = usePasswordBreachCheck();
  const { strength, validation } = usePasswordStrength(password, defaultRules);
  // Helper function to extract tokens from URL (both search params and hash fragments)
  const extractTokensFromUrl = () => {
    // First check search params
    let accessToken = searchParams.get('access_token');
    let refreshToken = searchParams.get('refresh_token');
    let type = searchParams.get('type');
    
    // If not in search params, check hash fragments
    if (!accessToken || !refreshToken) {
      const hash = window.location.hash.substring(1);
      const hashParams = new URLSearchParams(hash);
      accessToken = hashParams.get('access_token');
      refreshToken = hashParams.get('refresh_token');
      type = type || hashParams.get('type');
    }

    console.log('URL Debug:', {
      fullUrl: window.location.href,
      search: window.location.search,
      hash: window.location.hash,
      accessToken: accessToken ? 'present' : 'missing',
      refreshToken: refreshToken ? 'present' : 'missing',
      type
    });

    return { accessToken, refreshToken, type };
  };

  useEffect(() => {
    const checkSessionAndTokens = async () => {
      try {
        // First check if we already have a valid session
        const { data: { session }, error } = await supabase.auth.getSession();
        console.log('Current session:', session ? 'exists' : 'none', error ? error.message : 'no error');
        
        if (session) {
          setValidSession(true);
          return;
        }

        // Extract tokens from URL
        const { accessToken, refreshToken, type } = extractTokensFromUrl();

        // Handle password recovery flow
        if (type === 'recovery') {
          if (accessToken && refreshToken) {
            console.log('Setting session with tokens from URL');
            const { error: sessionError } = await supabase.auth.setSession({
              access_token: accessToken,
              refresh_token: refreshToken,
            });
            
            if (sessionError) {
              console.error('Session error:', sessionError);
              toast({
                title: "Session Error",
                description: sessionError.message,
                variant: "destructive",
              });
              navigate('/auth');
            } else {
              setValidSession(true);
            }
          } else {
            console.log('Recovery type but missing tokens, waiting for Supabase redirect...');
            // This might be the initial Supabase verification step
            // Wait a moment for Supabase to handle the redirect
            setTimeout(() => {
              checkSessionAndTokens();
            }, 1000);
          }
        } else {
          console.log('Not a recovery type, redirecting to auth');
          navigate('/auth');
        }
      } catch (error) {
        console.error('Error in session check:', error);
        navigate('/auth');
      }
    };

    checkSessionAndTokens();
  }, [searchParams, navigate, toast]);

const handleResetPassword = async (e: React.FormEvent) => {
  e.preventDefault();
  
  if (password !== confirmPassword) {
    toast({
      title: "Password Mismatch",
      description: "Passwords do not match. Please try again.",
      variant: "destructive",
    });
    return;
  }

  // Custom password rules
  const validation = validatePasswordRules(password, defaultRules);
  if (!validation.pass) {
    toast({
      title: "Password requirements not met",
      description: `Please include ${validation.unmetMessages.join(", ")}.`,
      variant: "destructive",
    });
    return;
  }

  // Leaked password protection (HIBP)
  const breach = await checkPassword(password);
  if (breach.breached) {
    toast({
      title: "Weak/Breached Password",
      description: `This password appears in known breaches (${breach.count.toLocaleString()} times). Please choose a different password.`,
      variant: "destructive",
    });
    return;
  }

  setLoading(true);

  try {
    const { error } = await supabase.auth.updateUser({
      password: password
    });

    if (error) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    } else {
      toast({
        title: "Password Updated!",
        description: "Your password has been successfully updated.",
      });
      navigate('/dashboard');
    }
  } catch (error) {
    toast({
      title: "Error",
      description: "An unexpected error occurred. Please try again.",
      variant: "destructive",
    });
  }

  setLoading(false);
};

  if (!validSession) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background p-4">
        <Card className="w-full max-w-md">
          <CardHeader className="text-center">
            <CardTitle>Loading...</CardTitle>
            <CardDescription>
              Verifying your password reset link. Please wait...
            </CardDescription>
          </CardHeader>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="flex justify-center mb-4">
            <img 
              src="/lovable-uploads/9e84e7bc-7528-482c-948d-bfbf0da4268d.png" 
              alt="Lex Nova Guild" 
              className="h-8"
            />
          </div>
          <CardTitle>Reset Your Password</CardTitle>
          <CardDescription>
            Enter your new password below
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleResetPassword} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="password">New Password</Label>
              <Input
                id="password"
                type="password"
                placeholder="Enter your new password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={defaultRules.minLength}
              />
              <PasswordStrengthMeter password={password} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="confirm-password">Confirm New Password</Label>
              <Input
                id="confirm-password"
                type="password"
                placeholder="Confirm your new password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
                minLength={defaultRules.minLength}
              />
            </div>
            <Button type="submit" className="w-full" disabled={loading || password !== confirmPassword || !validation.pass || !(strength.label === 'Strong' || strength.label === 'Very strong')}>
              {loading ? "Updating Password..." : "Update Password"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
};

export default ResetPassword;