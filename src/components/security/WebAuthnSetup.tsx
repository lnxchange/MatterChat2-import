import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Separator } from '@/components/ui/separator';
import { 
  Fingerprint, 
  Shield, 
  Key,
  Smartphone,
  Usb,
  CheckCircle,
  AlertTriangle,
  Plus,
  Trash2
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

// WebAuthn types
interface WebAuthnCredential {
  id: string;
  name: string;
  type: 'platform' | 'cross-platform';
  created_at: string;
  last_used: string | null;
}

// Check if WebAuthn is supported
const isWebAuthnSupported = () => {
  return typeof window !== 'undefined' && 
         window.PublicKeyCredential &&
         typeof window.PublicKeyCredential === 'function';
};

// Convert ArrayBuffer to base64url
const arrayBufferToBase64Url = (buffer: ArrayBuffer): string => {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  bytes.forEach(byte => binary += String.fromCharCode(byte));
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');
};

// Convert base64url to ArrayBuffer
const base64UrlToArrayBuffer = (base64url: string): ArrayBuffer => {
  const base64 = base64url.replace(/-/g, '+').replace(/_/g, '/');
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
};

export function WebAuthnSetup() {
  const { user } = useAuth();
  const [isSupported, setIsSupported] = useState(false);
  const [credentials, setCredentials] = useState<WebAuthnCredential[]>([]);
  const [isRegistering, setIsRegistering] = useState(false);
  const [isAuthenticating, setIsAuthenticating] = useState(false);
  const [selectedCredential, setSelectedCredential] = useState<string | null>(null);

  useEffect(() => {
    setIsSupported(isWebAuthnSupported());
    if (isWebAuthnSupported()) {
      loadCredentials();
    }
  }, []);

  const loadCredentials = async () => {
    // In a real implementation, this would load from the database
    // For now, we'll use localStorage as a demo
    const stored = localStorage.getItem('webauthn-credentials');
    if (stored) {
      try {
        setCredentials(JSON.parse(stored));
      } catch (error) {
        console.error('Error loading credentials:', error);
      }
    }
  };

  const saveCredentials = (creds: WebAuthnCredential[]) => {
    localStorage.setItem('webauthn-credentials', JSON.stringify(creds));
    setCredentials(creds);
  };

  const registerWebAuthn = async () => {
    if (!isSupported || !user) return;

    setIsRegistering(true);
    
    try {
      // Generate challenge
      const challenge = new Uint8Array(32);
      crypto.getRandomValues(challenge);

      // Create credential options
      const publicKeyCredentialCreationOptions: PublicKeyCredentialCreationOptions = {
        challenge,
        rp: {
          name: 'LexNova',
          id: window.location.hostname,
        },
        user: {
          id: new TextEncoder().encode(user.id),
          name: user.email!,
          displayName: user.email!,
        },
        pubKeyCredParams: [
          { alg: -7, type: 'public-key' }, // ES256
          { alg: -257, type: 'public-key' }, // RS256
        ],
        authenticatorSelection: {
          authenticatorAttachment: 'cross-platform',
          userVerification: 'preferred',
        },
        timeout: 60000,
        attestation: 'direct',
      };

      // Create credential
      const credential = await navigator.credentials.create({
        publicKey: publicKeyCredentialCreationOptions,
      }) as PublicKeyCredential;

      if (!credential) {
        throw new Error('Failed to create credential');
      }

      // Process the credential
      const response = credential.response as AuthenticatorAttestationResponse;
      const credentialId = arrayBufferToBase64Url(credential.rawId);

      // Create new credential record
      const newCredential: WebAuthnCredential = {
        id: credentialId,
        name: `Hardware Key ${credentials.length + 1}`,
        type: 'cross-platform',
        created_at: new Date().toISOString(),
        last_used: null,
      };

      // Save to storage (in real app, save to database)
      const updatedCredentials = [...credentials, newCredential];
      saveCredentials(updatedCredentials);

      // Log security event
      if (user) {
        await supabase.rpc('log_security_event', {
          _user_id: user.id,
          _event_type: 'webauthn_registered',
          _event_details: {
            credential_id: credentialId,
            authenticator_type: 'cross-platform'
          },
          _risk_score: -5
        });
      }

      toast.success('Hardware key registered successfully!');
    } catch (error: any) {
      console.error('WebAuthn registration error:', error);
      toast.error(`Registration failed: ${error.message}`);
    } finally {
      setIsRegistering(false);
    }
  };

  const authenticateWebAuthn = async (credentialId?: string) => {
    if (!isSupported || !user) return;

    setIsAuthenticating(true);
    
    try {
      // Generate challenge
      const challenge = new Uint8Array(32);
      crypto.getRandomValues(challenge);

      // Create authentication options
      const publicKeyCredentialRequestOptions: PublicKeyCredentialRequestOptions = {
        challenge,
        allowCredentials: credentialId ? [{
          id: base64UrlToArrayBuffer(credentialId),
          type: 'public-key',
        }] : credentials.map(cred => ({
          id: base64UrlToArrayBuffer(cred.id),
          type: 'public-key' as const,
        })),
        timeout: 60000,
        userVerification: 'preferred',
      };

      // Get credential
      const credential = await navigator.credentials.get({
        publicKey: publicKeyCredentialRequestOptions,
      }) as PublicKeyCredential;

      if (!credential) {
        throw new Error('Authentication failed');
      }

      // Process the credential
      const usedCredentialId = arrayBufferToBase64Url(credential.rawId);

      // Update last used timestamp
      const updatedCredentials = credentials.map(cred => 
        cred.id === usedCredentialId 
          ? { ...cred, last_used: new Date().toISOString() }
          : cred
      );
      saveCredentials(updatedCredentials);

      // Log security event
      await supabase.rpc('log_security_event', {
        _user_id: user.id,
        _event_type: 'webauthn_authenticated',
        _event_details: {
          credential_id: usedCredentialId
        },
        _risk_score: -10
      });

      toast.success('Hardware key authentication successful!');
    } catch (error: any) {
      console.error('WebAuthn authentication error:', error);
      toast.error(`Authentication failed: ${error.message}`);
    } finally {
      setIsAuthenticating(false);
    }
  };

  const removeCredential = async (credentialId: string) => {
    const updatedCredentials = credentials.filter(cred => cred.id !== credentialId);
    saveCredentials(updatedCredentials);

    // Log security event
    if (user) {
      await supabase.rpc('log_security_event', {
        _user_id: user.id,
        _event_type: 'webauthn_removed',
        _event_details: {
          credential_id: credentialId
        },
        _risk_score: 10
      });
    }

    toast.success('Hardware key removed successfully');
  };

  if (!isSupported) {
    return (
      <Alert>
        <AlertTriangle className="h-4 w-4" />
        <AlertDescription>
          WebAuthn is not supported in this browser. Please use a modern browser with hardware token support.
        </AlertDescription>
      </Alert>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-2xl font-bold tracking-tight">Hardware Token Authentication</h3>
        <p className="text-muted-foreground">
          Add hardware security keys for the highest level of account protection
        </p>
      </div>

      <Alert>
        <Shield className="h-4 w-4" />
        <AlertDescription>
          Hardware tokens provide phishing-resistant authentication using industry-standard WebAuthn.
          They work with security keys, biometrics, and platform authenticators.
        </AlertDescription>
      </Alert>

      {/* Registration Section */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Key className="h-5 w-5" />
            Register New Hardware Key
          </CardTitle>
          <CardDescription>
            Add a new hardware security key or biometric authenticator
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <h4 className="font-semibold">Supported Authenticators</h4>
              <ul className="text-sm text-muted-foreground space-y-1">
                <li className="flex items-center gap-2">
                  <Usb className="h-4 w-4" />
                  USB Security Keys (YubiKey, etc.)
                </li>
                <li className="flex items-center gap-2">
                  <Fingerprint className="h-4 w-4" />
                  Biometric Readers
                </li>
                <li className="flex items-center gap-2">
                  <Smartphone className="h-4 w-4" />
                  Mobile Platform Authenticators
                </li>
              </ul>
            </div>

            <div className="space-y-2">
              <h4 className="font-semibold">Security Benefits</h4>
              <ul className="text-sm text-muted-foreground space-y-1">
                <li>• Phishing-resistant authentication</li>
                <li>• Hardware-backed security</li>
                <li>• No passwords to remember</li>
                <li>• Works offline</li>
              </ul>
            </div>
          </div>

          <Button 
            onClick={registerWebAuthn}
            disabled={isRegistering}
            className="w-full"
          >
            {isRegistering ? (
              <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-current mr-2"></div>
            ) : (
              <Plus className="h-4 w-4 mr-2" />
            )}
            Register Hardware Key
          </Button>
        </CardContent>
      </Card>

      {/* Registered Keys */}
      <Card>
        <CardHeader>
          <CardTitle>Registered Hardware Keys</CardTitle>
          <CardDescription>
            Manage your registered hardware authenticators
          </CardDescription>
        </CardHeader>
        <CardContent>
          {credentials.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              No hardware keys registered yet
            </div>
          ) : (
            <div className="space-y-4">
              {credentials.map((credential, index) => (
                <div key={credential.id}>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <Key className="h-5 w-5 text-muted-foreground" />
                      <div>
                        <div className="font-medium">{credential.name}</div>
                        <div className="text-sm text-muted-foreground">
                          Registered {new Date(credential.created_at).toLocaleDateString()}
                          {credential.last_used && (
                            <span className="ml-2">
                              • Last used {new Date(credential.last_used).toLocaleDateString()}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                    
                    <div className="flex items-center gap-2">
                      <Badge variant="secondary">
                        {credential.type === 'platform' ? 'Platform' : 'External'}
                      </Badge>
                      
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => authenticateWebAuthn(credential.id)}
                        disabled={isAuthenticating}
                      >
                        {isAuthenticating ? (
                          <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-current"></div>
                        ) : (
                          <Fingerprint className="h-4 w-4" />
                        )}
                      </Button>
                      
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => removeCredential(credential.id)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                  {index < credentials.length - 1 && <Separator className="mt-4" />}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Test Authentication */}
      {credentials.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Test Authentication</CardTitle>
            <CardDescription>
              Test your hardware key authentication
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button 
              onClick={() => authenticateWebAuthn()}
              disabled={isAuthenticating}
              className="w-full"
            >
              {isAuthenticating ? (
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-current mr-2"></div>
              ) : (
                <Fingerprint className="h-4 w-4 mr-2" />
              )}
              Test Hardware Key Authentication
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}