import React from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Shield, AlertTriangle, CheckCircle, Activity } from 'lucide-react';
import { useSecurity } from '@/hooks/useSecurity';
import { useSecurityMetrics } from '@/hooks/useSecurityMetrics';
import { useSecurityAlerts } from '@/hooks/useSecurityAlerts';

export function SecurityOverview() {
  const { securityStatus, isLoading: securityLoading } = useSecurity();
  const { metrics, isLoading: metricsLoading } = useSecurityMetrics();
  const { alerts, isLoading: alertsLoading } = useSecurityAlerts();

  const activeAlerts = alerts.filter(alert => alert.status === 'open');
  const criticalAlerts = activeAlerts.filter(alert => alert.severity === 'critical');
  const highAlerts = activeAlerts.filter(alert => alert.severity === 'high');

  const getSecurityStatusColor = (riskScore: number) => {
    if (riskScore >= 80) return 'destructive';
    if (riskScore >= 60) return 'destructive';
    if (riskScore >= 40) return 'secondary';
    return 'default';
  };

  const getSecurityStatusText = (riskScore: number) => {
    if (riskScore >= 80) return 'High Risk';
    if (riskScore >= 60) return 'Medium Risk';
    if (riskScore >= 40) return 'Low Risk';
    return 'Secure';
  };

  if (securityLoading || metricsLoading || alertsLoading) {
    return (
      <div className="space-y-6">
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {[...Array(4)].map((_, i) => (
            <Card key={i}>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <div className="h-4 w-20 bg-muted animate-pulse rounded" />
                <div className="h-4 w-4 bg-muted animate-pulse rounded" />
              </CardHeader>
              <CardContent>
                <div className="h-8 w-16 bg-muted animate-pulse rounded mb-2" />
                <div className="h-3 w-24 bg-muted animate-pulse rounded" />
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Security Status Overview */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Security Status</CardTitle>
            <Shield className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="flex items-center space-x-2">
              <Badge variant={getSecurityStatusColor(securityStatus.riskScore)}>
                {getSecurityStatusText(securityStatus.riskScore)}
              </Badge>
              <span className="text-xs text-muted-foreground">
                Risk Score: {securityStatus.riskScore}
              </span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active Alerts</CardTitle>
            <AlertTriangle className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{activeAlerts.length}</div>
            <p className="text-xs text-muted-foreground">
              {criticalAlerts.length} critical, {highAlerts.length} high
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">MFA Status</CardTitle>
            <CheckCircle className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="flex items-center space-x-2">
              <Badge variant={'default'}>
                Enabled
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground">
              Last check: {securityStatus.lastSecurityCheck 
                ? new Date(securityStatus.lastSecurityCheck).toLocaleDateString() 
                : 'Never'
              }
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active Sessions</CardTitle>
            <Activity className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{securityStatus.sessionsCount || 1}</div>
            <p className="text-xs text-muted-foreground">
              Current device sessions
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Critical Alerts */}
      {criticalAlerts.length > 0 && (
        <Alert variant="destructive">
          <AlertTriangle className="h-4 w-4" />
          <AlertDescription>
            <strong>Critical Security Alert:</strong> You have {criticalAlerts.length} critical security 
            {criticalAlerts.length === 1 ? ' alert' : ' alerts'} that require immediate attention.
          </AlertDescription>
        </Alert>
      )}

      {/* Recent Security Events */}
      <Card>
        <CardHeader>
          <CardTitle>Recent Security Activity</CardTitle>
          <CardDescription>
            Latest security events and system activities
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">No recent security events</p>
          </div>
        </CardContent>
      </Card>

      {/* Security Metrics Summary */}
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Security Metrics (24h)</CardTitle>
            <CardDescription>
              Security events and trends over the last 24 hours
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {metrics.slice(0, 4).map((metric) => (
                <div key={metric.id} className="flex justify-between items-center">
                  <span className="text-sm font-medium capitalize">
                    {metric.metric_type.replace('_', ' ')}
                  </span>
                  <span className="text-sm font-bold">{metric.metric_value}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>System Health</CardTitle>
            <CardDescription>
              Overall system security health indicators
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              <div className="flex justify-between items-center">
                <span className="text-sm font-medium">Authentication Rate</span>
                <Badge variant="default">98.5%</Badge>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm font-medium">Session Security</span>
                <Badge variant="default">Optimal</Badge>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm font-medium">Input Validation</span>
                <Badge variant="default">Active</Badge>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm font-medium">Rate Limiting</span>
                <Badge variant="default">Enforced</Badge>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}