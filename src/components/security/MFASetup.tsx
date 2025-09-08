import React, { useState, useEffect, useCallback } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { InputOTP, InputOTPGroup, InputOTPSlot } from '@/components/ui/input-otp';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Shield, Smartphone, CheckCircle, AlertTriangle } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { toast } from '@/components/ui/use-toast';

interface MFASetupProps {
  isOpen: boolean;
  onClose: () => void;
  onComplete: () => void;
}

interface MFASetupData {
  secret: string;
  uri: string;
  qrCodeUrl: string;
}

export function MFASetup({ isOpen, onClose, onComplete }: MFASetupProps) {
  const { session } = useAuth();
  const [step, setStep] = useState<'setup' | 'verify'>('setup');
  const [mfaData, setMfaData] = useState<MFASetupData | null>(null);
  const [verificationCode, setVerificationCode] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const initiateMFASetup = useCallback(async () => {
    if (!session?.access_token) {
      setError('Authentication required');
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      const { data, error } = await supabase.functions.invoke('totp-setup', {
        body: { action: 'setup' },
        headers: {
          Authorization: `Bearer ${session.access_token}`,
        },
      });

      if (error) throw error;

      setMfaData(data);
      setStep('verify');
    } catch (err) {
      const error = err as { message: string };
      setError(error.message || 'Failed to initiate MFA setup');
      toast({ title: "Error", description: "Failed to set up MFA", variant: "destructive" });
    } finally {
      setIsLoading(false);
    }
  }, [session?.access_token]);

  const verifyMFASetup = async () => {
    if (!session?.access_token || !verificationCode || verificationCode.length !== 6) {
      setError('Please enter a valid 6-digit code');
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      const { data, error } = await supabase.functions.invoke('totp-setup', {
        body: { 
          action: 'verify',
          token: verificationCode
        },
        headers: {
          Authorization: `Bearer ${session.access_token}`,
        },
      });

      if (error) throw error;

      toast({ title: "Success", description: "MFA has been successfully enabled!" });
      onComplete();
      onClose();
    } catch (err) {
      const error = err as { message: string };
      setError(error.message || 'Invalid verification code');
      toast({ title: "Error", description: "Verification failed", variant: "destructive" });
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen && step === 'setup') {
      initiateMFASetup();
    }
  }, [isOpen, step, initiateMFASetup]);

  const handleClose = () => {
    setStep('setup');
    setMfaData(null);
    setVerificationCode('');
    setError(null);
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Shield className="h-5 w-5" />
            Set Up Two-Factor Authentication
          </DialogTitle>
        </DialogHeader>

        {step === 'setup' && (
          <div className="space-y-4">
            {isLoading ? (
              <div className="text-center py-8">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
                <p className="text-muted-foreground">Setting up MFA...</p>
              </div>
            ) : mfaData ? (
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg flex items-center gap-2">
                    <Smartphone className="h-5 w-5" />
                    Scan QR Code
                  </CardTitle>
                  <CardDescription>
                    Use an authenticator app like Google Authenticator or Authy to scan this QR code
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex justify-center">
                    <img 
                      src={mfaData.qrCodeUrl} 
                      alt="MFA QR Code"
                      className="border rounded"
                    />
                  </div>
                  
                  <Alert>
                    <AlertTriangle className="h-4 w-4" />
                    <AlertDescription>
                      <strong>Manual Setup Key:</strong> {mfaData.secret}
                      <br />
                      <small className="text-muted-foreground">
                        Use this key if you can't scan the QR code
                      </small>
                    </AlertDescription>
                  </Alert>

                  <Button 
                    onClick={() => setStep('verify')} 
                    className="w-full"
                  >
                    I've Added the Account
                  </Button>
                </CardContent>
              </Card>
            ) : null}
          </div>
        )}

        {step === 'verify' && (
          <div className="space-y-4">
            <div className="text-center">
              <CheckCircle className="h-12 w-12 text-green-500 mx-auto mb-4" />
              <h3 className="text-lg font-semibold mb-2">Verify Your Setup</h3>
              <p className="text-muted-foreground mb-4">
                Enter the 6-digit code from your authenticator app
              </p>
            </div>

            <div className="flex justify-center">
              <InputOTP
                maxLength={6}
                value={verificationCode}
                onChange={setVerificationCode}
              >
                <InputOTPGroup>
                  <InputOTPSlot index={0} />
                  <InputOTPSlot index={1} />
                  <InputOTPSlot index={2} />
                  <InputOTPSlot index={3} />
                  <InputOTPSlot index={4} />
                  <InputOTPSlot index={5} />
                </InputOTPGroup>
              </InputOTP>
            </div>

            {error && (
              <Alert variant="destructive">
                <AlertTriangle className="h-4 w-4" />
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}

            <div className="flex gap-2">
              <Button 
                variant="outline" 
                onClick={() => setStep('setup')}
                className="flex-1"
              >
                Back
              </Button>
              <Button 
                onClick={verifyMFASetup}
                disabled={verificationCode.length !== 6 || isLoading}
                className="flex-1"
              >
                {isLoading ? 'Verifying...' : 'Verify & Enable'}
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}