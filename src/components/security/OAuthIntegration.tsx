import React, { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Separator } from '@/components/ui/separator';
import { 
  Chrome, 
  Github, 
  Linkedin, 
  Shield, 
  Link,
  Unlink,
  CheckCircle,
  AlertTriangle,
  ExternalLink
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { toast } from '@/components/ui/use-toast';
import { Provider } from '@supabase/supabase-js';

interface OAuthProvider {
  id: string;
  name: string;
  icon: React.ComponentType<{ className?: string }>;
  color: string;
  description: string;
  isConnected: boolean;
  connectedAt?: string;
}

export function OAuthIntegration() {
  const { user } = useAuth();
  const [isConnecting, setIsConnecting] = useState<string | null>(null);
  const [providers, setProviders] = useState<OAuthProvider[]>([
    {
      id: 'google',
      name: 'Google',
      icon: Chrome,
      color: 'text-red-500',
      description: 'Connect with Google for seamless authentication',
      isConnected: false
    },
    {
      id: 'github',
      name: 'GitHub',
      icon: Github,
      color: 'text-gray-900',
      description: 'Link your GitHub account for developer integration',
      isConnected: false
    },
    {
      id: 'linkedin_oidc',
      name: 'LinkedIn',
      icon: Linkedin,
      color: 'text-blue-600',
      description: 'Connect with LinkedIn for professional networking',
      isConnected: false
    }
  ]);

  const connectOAuth = async (providerId: string) => {
    setIsConnecting(providerId);
    
    try {
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: providerId as Provider,
        options: {
          redirectTo: `${window.location.origin}/dashboard`,
          queryParams: {
            access_type: 'offline',
            prompt: 'consent',
          }
        }
      });

      if (error) throw error;

      // Update provider status
      setProviders(prev => 
        prev.map(p => 
          p.id === providerId 
            ? { ...p, isConnected: true, connectedAt: new Date().toISOString() }
            : p
        )
      );

      toast({ title: "Success", description: `Successfully connected ${providerId}` });
    } catch (error) {
      const err = error as { message: string };
      console.error('OAuth connection error:', err);
      toast({ title: "Error", description: `Failed to connect ${providerId}: ${err.message}`, variant: "destructive" });
    } finally {
      setIsConnecting(null);
    }
  };

  const disconnectOAuth = async (providerId: string) => {
    try {
      // Note: Supabase doesn't have a direct way to unlink OAuth providers
      // This would typically require a custom edge function
      toast({ title: "Info", description: "OAuth disconnection requires manual intervention" });
      
      // For now, just update the UI
      setProviders(prev => 
        prev.map(p => 
          p.id === providerId 
            ? { ...p, isConnected: false, connectedAt: undefined }
            : p
        )
      );
    } catch (error) {
      const err = error as { message: string };
      console.error('OAuth disconnection error:', err);
      toast({ title: "Error", description: `Failed to disconnect ${providerId}: ${err.message}`, variant: "destructive" });
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-2xl font-bold tracking-tight">OAuth Integration</h3>
        <p className="text-muted-foreground">
          Connect your account with third-party services for enhanced authentication
        </p>
      </div>

      <Alert>
        <Shield className="h-4 w-4" />
        <AlertDescription>
          OAuth connections provide additional security layers and enable single sign-on across platforms.
          Your primary authentication remains secure with our MFA system.
        </AlertDescription>
      </Alert>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {providers.map((provider) => {
          const Icon = provider.icon;
          return (
            <Card key={provider.id} className="relative">
              <CardHeader className="pb-3">
                <div className="flex items-center gap-3">
                  <Icon className={`h-6 w-6 ${provider.color}`} />
                  <div>
                    <CardTitle className="text-lg">{provider.name}</CardTitle>
                    <div className="flex items-center gap-2 mt-1">
                      {provider.isConnected ? (
                        <Badge variant="default" className="bg-green-100 text-green-800">
                          <CheckCircle className="h-3 w-3 mr-1" />
                          Connected
                        </Badge>
                      ) : (
                        <Badge variant="outline">
                          <AlertTriangle className="h-3 w-3 mr-1" />
                          Not Connected
                        </Badge>
                      )}
                    </div>
                  </div>
                </div>
              </CardHeader>
              
              <CardContent className="space-y-4">
                <CardDescription>
                  {provider.description}
                </CardDescription>

                {provider.isConnected && provider.connectedAt && (
                  <div className="text-sm text-muted-foreground">
                    Connected on {new Date(provider.connectedAt).toLocaleDateString()}
                  </div>
                )}

                <div className="flex gap-2">
                  {provider.isConnected ? (
                    <Button
                      variant="outline"
                      onClick={() => disconnectOAuth(provider.id)}
                      className="flex-1"
                    >
                      <Unlink className="h-4 w-4 mr-2" />
                      Disconnect
                    </Button>
                  ) : (
                    <Button
                      onClick={() => connectOAuth(provider.id)}
                      disabled={isConnecting === provider.id}
                      className="flex-1"
                    >
                      {isConnecting === provider.id ? (
                        <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-current mr-2"></div>
                      ) : (
                        <Link className="h-4 w-4 mr-2" />
                      )}
                      Connect
                    </Button>
                  )}
                  
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => window.open(`https://${provider.id}.com`, '_blank')}
                  >
                    <ExternalLink className="h-4 w-4" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <Separator />

      <Card>
        <CardHeader>
          <CardTitle>OAuth Security Benefits</CardTitle>
          <CardDescription>
            Learn about the security advantages of OAuth integration
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <h4 className="font-semibold flex items-center gap-2">
                <Shield className="h-4 w-4" />
                Enhanced Security
              </h4>
              <ul className="text-sm text-muted-foreground space-y-1">
                <li>• Industry-standard OAuth 2.0 protocol</li>
                <li>• No password sharing with third parties</li>
                <li>• Secure token-based authentication</li>
                <li>• Regular security audits by providers</li>
              </ul>
            </div>
            
            <div className="space-y-2">
              <h4 className="font-semibold flex items-center gap-2">
                <CheckCircle className="h-4 w-4" />
                User Benefits
              </h4>
              <ul className="text-sm text-muted-foreground space-y-1">
                <li>• Single sign-on convenience</li>
                <li>• Reduced password fatigue</li>
                <li>• Quick account verification</li>
                <li>• Professional profile integration</li>
              </ul>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}