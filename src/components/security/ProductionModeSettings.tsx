import React, { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog';
import { Shield, AlertTriangle, CheckCircle, Settings } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { useRole } from '@/hooks/useRole';

export const ProductionModeSettings: React.FC = () => {
  const [productionMode, setProductionMode] = useState(false);
  const [enforceMFA, setEnforceMFA] = useState(false);
  const [requireStrongPasswords, setRequireStrongPasswords] = useState(false);
  const [enableAuditLogging, setEnableAuditLogging] = useState(true);
  const { toast } = useToast();
  const { isAdmin } = useRole();

  const handleProductionModeToggle = async () => {
    try {
      // In a real implementation, this would call an API
      setProductionMode(!productionMode);
      
      if (!productionMode) {
        // Enabling production mode
        setEnforceMFA(true);
        setRequireStrongPasswords(true);
        setEnableAuditLogging(true);
        
        toast({
          title: "Production Mode Enabled",
          description: "Security policies are now enforced for all users.",
        });
      } else {
        // Disabling production mode
        toast({
          title: "Development Mode Enabled",
          description: "Security policies are now optional for easier development.",
        });
      }
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to update production mode settings.",
        variant: "destructive",
      });
    }
  };

  if (!isAdmin) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Settings className="h-5 w-5" />
            Security Settings
          </CardTitle>
          <CardDescription>
            Administrative access required to manage security settings
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="text-center py-8">
            <Shield className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
            <p className="text-muted-foreground">
              Only administrators can configure production security settings.
            </p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Settings className="h-5 w-5" />
            Production Mode Settings
          </CardTitle>
          <CardDescription>
            Configure security enforcement for production deployment
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="flex items-center justify-between p-4 border rounded-lg">
            <div className="flex items-center gap-3">
              {productionMode ? (
                <Shield className="h-5 w-5 text-green-500" />
              ) : (
                <AlertTriangle className="h-5 w-5 text-orange-500" />
              )}
              <div>
                <h3 className="font-medium">
                  {productionMode ? 'Production Mode' : 'Development Mode'}
                </h3>
                <p className="text-sm text-muted-foreground">
                  {productionMode 
                    ? 'Security policies are enforced for all users'
                    : 'Security features are optional for easier development'
                  }
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <Badge variant={productionMode ? 'default' : 'secondary'}>
                {productionMode ? 'Production' : 'Development'}
              </Badge>
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Switch checked={productionMode} />
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>
                      {productionMode ? 'Switch to Development Mode?' : 'Enable Production Mode?'}
                    </AlertDialogTitle>
                    <AlertDialogDescription>
                      {productionMode 
                        ? 'This will make security features optional for all users. Only recommended for development environments.'
                        : 'This will enforce security policies for all users, including mandatory MFA and strong password requirements.'
                      }
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                    <AlertDialogAction onClick={handleProductionModeToggle}>
                      {productionMode ? 'Switch to Development' : 'Enable Production Mode'}
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </div>
          </div>

          <div className="space-y-4">
            <h4 className="font-medium">Security Policy Configuration</h4>
            
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium">Enforce Multi-Factor Authentication</span>
                  {enforceMFA && <CheckCircle className="h-4 w-4 text-green-500" />}
                </div>
                <p className="text-xs text-muted-foreground">
                  Require all users to enable MFA
                </p>
              </div>
              <Switch
                checked={enforceMFA}
                onCheckedChange={setEnforceMFA}
                disabled={!productionMode}
              />
            </div>

            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium">Require Strong Passwords</span>
                  {requireStrongPasswords && <CheckCircle className="h-4 w-4 text-green-500" />}
                </div>
                <p className="text-xs text-muted-foreground">
                  Enforce strong password requirements
                </p>
              </div>
              <Switch
                checked={requireStrongPasswords}
                onCheckedChange={setRequireStrongPasswords}
                disabled={!productionMode}
              />
            </div>

            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium">Enhanced Audit Logging</span>
                  {enableAuditLogging && <CheckCircle className="h-4 w-4 text-green-500" />}
                </div>
                <p className="text-xs text-muted-foreground">
                  Log all security-related events
                </p>
              </div>
              <Switch
                checked={enableAuditLogging}
                onCheckedChange={setEnableAuditLogging}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Launch Preparation Checklist</CardTitle>
          <CardDescription>
            Steps to complete before production deployment
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex items-center gap-3 p-3 bg-muted/50 rounded-lg">
            {productionMode ? (
              <CheckCircle className="h-5 w-5 text-green-500" />
            ) : (
              <AlertTriangle className="h-5 w-5 text-orange-500" />
            )}
            <div className="flex-1">
              <h4 className="font-medium text-sm">Enable Production Mode</h4>
              <p className="text-xs text-muted-foreground">
                Switch from development to production security settings
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 p-3 bg-muted/50 rounded-lg">
            <AlertTriangle className="h-5 w-5 text-orange-500" />
            <div className="flex-1">
              <h4 className="font-medium text-sm">Configure Email Notifications</h4>
              <p className="text-xs text-muted-foreground">
                Set up email alerts for security events
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 p-3 bg-muted/50 rounded-lg">
            <AlertTriangle className="h-5 w-5 text-orange-500" />
            <div className="flex-1">
              <h4 className="font-medium text-sm">Review User Permissions</h4>
              <p className="text-xs text-muted-foreground">
                Ensure all users have appropriate access levels
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 p-3 bg-muted/50 rounded-lg">
            <AlertTriangle className="h-5 w-5 text-orange-500" />
            <div className="flex-1">
              <h4 className="font-medium text-sm">Security Policy Documentation</h4>
              <p className="text-xs text-muted-foreground">
                Document security procedures for your team
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};