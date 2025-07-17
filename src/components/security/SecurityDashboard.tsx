import React, { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Separator } from '@/components/ui/separator';
import { 
  Shield, 
  ShieldCheck, 
  ShieldAlert, 
  Smartphone, 
  Activity,
  LogOut,
  AlertTriangle,
  CheckCircle,
  Clock,
  Globe
} from 'lucide-react';
import { MFASetup } from './MFASetup';
import { MFAVerification } from './MFAVerification';
import { useSecurity } from '@/hooks/useSecurity';
import { formatDistanceToNow } from 'date-fns';
import { toast } from 'sonner';

export function SecurityDashboard() {
  const {
    securityStatus,
    securityEvents,
    isLoading,
    checkMFAStatus,
    revokeAllSessions,
    disableMFA
  } = useSecurity();

  const [showMFASetup, setShowMFASetup] = useState(false);
  const [showMFAVerification, setShowMFAVerification] = useState(false);
  const [pendingAction, setPendingAction] = useState<'disable-mfa' | 'revoke-sessions' | null>(null);

  const getRiskLevel = (score: number) => {
    if (score >= 50) return { level: 'High', color: 'destructive' as const };
    if (score >= 20) return { level: 'Medium', color: 'warning' as const };
    return { level: 'Low', color: 'success' as const };
  };

  const handleMFASetupComplete = () => {
    checkMFAStatus();
    toast.success('MFA has been successfully enabled!');
  };

  const handleMFAVerificationSuccess = async () => {
    if (pendingAction === 'disable-mfa') {
      try {
        await disableMFA();
        toast.success('MFA has been disabled');
      } catch (error) {
        toast.error('Failed to disable MFA');
      }
    } else if (pendingAction === 'revoke-sessions') {
      try {
        await revokeAllSessions();
        toast.success('All sessions have been revoked');
      } catch (error) {
        toast.error('Failed to revoke sessions');
      }
    }
    setPendingAction(null);
  };

  const requestMFAVerification = (action: 'disable-mfa' | 'revoke-sessions') => {
    setPendingAction(action);
    setShowMFAVerification(true);
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="animate-pulse">
          <div className="h-8 bg-muted rounded mb-4"></div>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map(i => (
              <div key={i} className="h-32 bg-muted rounded"></div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  const riskInfo = getRiskLevel(securityStatus.riskScore);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-3xl font-bold tracking-tight">Security Dashboard</h2>
          <p className="text-muted-foreground">
            Manage your account security settings and monitor activity
          </p>
        </div>
      </div>

      {/* Security Status Overview */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Two-Factor Auth</CardTitle>
            {securityStatus.isMFAVerified ? (
              <ShieldCheck className="h-4 w-4 text-green-500" />
            ) : (
              <ShieldAlert className="h-4 w-4 text-yellow-500" />
            )}
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {securityStatus.isMFAVerified ? 'Enabled' : 'Disabled'}
            </div>
            <p className="text-xs text-muted-foreground">
              {securityStatus.isMFAVerified 
                ? 'Your account is protected' 
                : 'Recommended for security'
              }
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Risk Level</CardTitle>
            <Activity className={`h-4 w-4 ${
              riskInfo.level === 'High' ? 'text-red-500' :
              riskInfo.level === 'Medium' ? 'text-yellow-500' : 'text-green-500'
            }`} />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{riskInfo.level}</div>
            <p className="text-xs text-muted-foreground">
              Score: {securityStatus.riskScore}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active Sessions</CardTitle>
            <Globe className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{securityStatus.sessionsCount}</div>
            <p className="text-xs text-muted-foreground">
              Current active sessions
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Last Check</CardTitle>
            <Clock className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {securityStatus.lastSecurityCheck 
                ? formatDistanceToNow(securityStatus.lastSecurityCheck, { addSuffix: true })
                : 'Never'
              }
            </div>
            <p className="text-xs text-muted-foreground">
              Security audit
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Security Actions */}
      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Smartphone className="h-5 w-5" />
              Two-Factor Authentication
            </CardTitle>
            <CardDescription>
              Add an extra layer of security to your account with authenticator apps
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {securityStatus.isMFAVerified ? (
              <div className="space-y-4">
                <Alert>
                  <CheckCircle className="h-4 w-4" />
                  <AlertDescription>
                    Two-factor authentication is enabled and protecting your account.
                  </AlertDescription>
                </Alert>
                <Button 
                  variant="outline" 
                  onClick={() => requestMFAVerification('disable-mfa')}
                  className="w-full"
                >
                  Disable MFA
                </Button>
              </div>
            ) : (
              <div className="space-y-4">
                <Alert>
                  <AlertTriangle className="h-4 w-4" />
                  <AlertDescription>
                    Your account is not protected by two-factor authentication. We recommend enabling it.
                  </AlertDescription>
                </Alert>
                <Button 
                  onClick={() => setShowMFASetup(true)}
                  className="w-full"
                >
                  Set Up MFA
                </Button>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <LogOut className="h-5 w-5" />
              Session Management
            </CardTitle>
            <CardDescription>
              Manage and monitor your active sessions across devices
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="text-sm text-muted-foreground">
              You have {securityStatus.sessionsCount} active session{securityStatus.sessionsCount !== 1 ? 's' : ''}
            </div>
            <Button 
              variant="outline" 
              onClick={() => securityStatus.isMFAVerified 
                ? requestMFAVerification('revoke-sessions')
                : revokeAllSessions()
              }
              className="w-full"
            >
              Revoke All Sessions
            </Button>
          </CardContent>
        </Card>
      </div>

      {/* Recent Security Events */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Shield className="h-5 w-5" />
            Recent Security Activity
          </CardTitle>
          <CardDescription>
            Monitor security events and unusual activity on your account
          </CardDescription>
        </CardHeader>
        <CardContent>
          {securityEvents.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              No security events recorded yet
            </div>
          ) : (
            <div className="space-y-4">
              {securityEvents.map((event, index) => (
                <div key={event.id}>
                  <div className="flex items-center justify-between">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-medium">
                          {event.event_type.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())}
                        </span>
                        <Badge variant={event.risk_score > 20 ? 'destructive' : 'secondary'}>
                          Risk: {event.risk_score}
                        </Badge>
                      </div>
                      <div className="text-sm text-muted-foreground">
                        {formatDistanceToNow(new Date(event.created_at), { addSuffix: true })}
                        {event.ip_address && typeof event.ip_address === 'string' && ` • ${event.ip_address}`}
                      </div>
                    </div>
                  </div>
                  {index < securityEvents.length - 1 && <Separator className="mt-4" />}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* MFA Setup Dialog */}
      <MFASetup
        isOpen={showMFASetup}
        onClose={() => setShowMFASetup(false)}
        onComplete={handleMFASetupComplete}
      />

      {/* MFA Verification Dialog */}
      <MFAVerification
        isOpen={showMFAVerification}
        onClose={() => {
          setShowMFAVerification(false);
          setPendingAction(null);
        }}
        onSuccess={handleMFAVerificationSuccess}
        title="Verify Identity"
        description="Please verify your identity with MFA to continue"
      />
    </div>
  );
}