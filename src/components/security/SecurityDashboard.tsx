import React, { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Separator } from '@/components/ui/separator';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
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
  Globe,
  BarChart3,
  AlertCircle
} from 'lucide-react';
import { MFASetup } from './MFASetup';
import { MFAVerification } from './MFAVerification';
import { SecurityAlertsPanel } from './SecurityAlertsPanel';
import { SecurityIncidentsPanel } from './SecurityIncidentsPanel';
import { SecurityMetricsPanel } from './SecurityMetricsPanel';
import { AdvancedSecurityPanel } from './AdvancedSecurityPanel';
import { useSecurity } from '@/hooks/useSecurity';
import { useSecurityMetrics } from '@/hooks/useSecurityMetrics';
import { useSecurityAlerts } from '@/hooks/useSecurityAlerts';
import { useSecurityIncidents } from '@/hooks/useSecurityIncidents';
import { formatDistanceToNow } from 'date-fns';
import { toast } from 'sonner';
import { SessionsPanel } from './SessionsPanel';

export function SecurityDashboard() {
  const { 
    securityStatus, 
    securityEvents, 
    isLoading, 
    checkMFAStatus, 
    revokeAllSessions, 
    disableMFA 
  } = useSecurity();
  
  const { metrics, isLoading: metricsLoading } = useSecurityMetrics();
  const { alerts, isLoading: alertsLoading } = useSecurityAlerts();
  const { incidents, isLoading: incidentsLoading } = useSecurityIncidents();
  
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
            Comprehensive security monitoring and management
          </p>
        </div>
      </div>

      <Tabs defaultValue="overview" className="space-y-6">
        <TabsList className="grid w-full grid-cols-8">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="alerts">Alerts</TabsTrigger>
          <TabsTrigger value="incidents">Incidents</TabsTrigger>
          <TabsTrigger value="metrics">Metrics</TabsTrigger>
          <TabsTrigger value="events">Events</TabsTrigger>
          <TabsTrigger value="advanced">Advanced</TabsTrigger>
          <TabsTrigger value="sessions">Sessions</TabsTrigger>
          <TabsTrigger value="settings">Settings</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-6">
          {/* Enhanced Security Status Overview */}
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Security Score</CardTitle>
                <Shield className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">
                  {securityStatus?.riskScore ? Math.max(0, 100 - securityStatus.riskScore) : 85}/100
                </div>
                <p className="text-xs text-muted-foreground">
                  Overall security health
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Active Alerts</CardTitle>
                <AlertCircle className="h-4 w-4 text-warning" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">
                  {alerts?.filter(alert => alert.status === 'open').length || 0}
                </div>
                <p className="text-xs text-muted-foreground">
                  Unresolved security alerts
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Open Incidents</CardTitle>
                <AlertTriangle className="h-4 w-4 text-destructive" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">
                  {incidents?.filter(incident => ['open', 'investigating'].includes(incident.status)).length || 0}
                </div>
                <p className="text-xs text-muted-foreground">
                  Active security incidents
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">MFA Status</CardTitle>
                <CheckCircle className={`h-4 w-4 ${
                  securityStatus?.isMFAVerified ? 'text-success' : 'text-destructive'
                }`} />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">
                  {securityStatus?.isMFAVerified ? 'Enabled' : 'Disabled'}
                </div>
                <p className="text-xs text-muted-foreground">
                  Multi-factor authentication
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
        </TabsContent>

        <TabsContent value="alerts" className="space-y-6">
          <SecurityAlertsPanel />
        </TabsContent>

        <TabsContent value="incidents" className="space-y-6">
          <SecurityIncidentsPanel />
        </TabsContent>

        <TabsContent value="metrics" className="space-y-6">
          <SecurityMetricsPanel />
        </TabsContent>

        <TabsContent value="events" className="space-y-6">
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
        </TabsContent>

        <TabsContent value="advanced" className="space-y-6">
          <AdvancedSecurityPanel />
        </TabsContent>

        <TabsContent value="settings" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Security Settings</CardTitle>
              <CardDescription>Configure your security preferences</CardDescription>
            </CardHeader>
            <CardContent>
              <p className="text-muted-foreground">Security settings will be available here.</p>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="sessions" className="space-y-6">
          <SessionsPanel />
        </TabsContent>
      </Tabs>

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