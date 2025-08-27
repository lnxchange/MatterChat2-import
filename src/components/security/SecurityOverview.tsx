import React from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Shield, ShieldCheck, ShieldAlert, Clock, Settings } from 'lucide-react';
import { useSecurity } from '@/hooks/useSecurity';
import { useRole } from '@/hooks/useRole';
import { Link } from 'react-router-dom';

interface SecurityOverviewProps {
  showFullDashboardLink?: boolean;
}

export const SecurityOverview: React.FC<SecurityOverviewProps> = ({ 
  showFullDashboardLink = false 
}) => {
  const { securityStatus, isLoading } = useSecurity();
  const { isAdmin, isModerator } = useRole();

  const getSecurityStatusColor = (riskScore: number) => {
    if (riskScore <= 30) return 'default';
    if (riskScore <= 70) return 'secondary';
    return 'destructive';
  };

  const getSecurityIcon = (riskScore: number) => {
    if (riskScore <= 30) return <ShieldCheck className="h-5 w-5" />;
    if (riskScore <= 70) return <Shield className="h-5 w-5" />;
    return <ShieldAlert className="h-5 w-5" />;
  };

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Shield className="h-5 w-5" />
            Security Overview
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="animate-pulse space-y-4">
            <div className="h-4 bg-muted rounded w-3/4"></div>
            <div className="h-4 bg-muted rounded w-1/2"></div>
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
            <Shield className="h-5 w-5" />
            Security Overview
          </CardTitle>
          <CardDescription>
            Current security status and recommendations
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              {getSecurityIcon(securityStatus?.riskScore || 0)}
              <div>
                <h3 className="font-medium">Security Score</h3>
                <p className="text-sm text-muted-foreground">
                  Overall account security health
                </p>
              </div>
            </div>
            <Badge variant={getSecurityStatusColor(securityStatus?.riskScore || 0)}>
              {securityStatus?.riskScore || 0}/100
            </Badge>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1">
                <span className="text-sm font-medium">MFA Status:</span>
                <Badge variant={securityStatus?.hasMFA ? 'default' : 'secondary'}>
                  {securityStatus?.hasMFA ? 'Enabled' : 'Optional'}
                </Badge>
              </div>
            </div>
            
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-muted-foreground" />
              <span className="text-sm">
                Active Sessions: {securityStatus?.sessionsCount || 0}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <Shield className="h-4 w-4 text-muted-foreground" />
              <span className="text-sm">
                Last Check: {securityStatus?.lastSecurityCheck ? 
                  new Date(securityStatus.lastSecurityCheck).toLocaleDateString() : 
                  'Unknown'
                }
              </span>
            </div>
          </div>

          {showFullDashboardLink && (isAdmin || isModerator) && (
            <div className="pt-4 border-t">
              <Link to="/security">
                <Button variant="outline" className="w-full">
                  <Settings className="h-4 w-4 mr-2" />
                  Open Full Security Dashboard
                </Button>
              </Link>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Security Recommendations</CardTitle>
          <CardDescription>
            Improve your account security for production
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {!securityStatus?.hasMFA && (
            <div className="flex items-start gap-3 p-3 bg-muted/50 rounded-lg">
              <ShieldAlert className="h-5 w-5 text-orange-500 mt-0.5" />
              <div className="flex-1">
                <h4 className="font-medium text-sm">Enable Multi-Factor Authentication</h4>
                <p className="text-xs text-muted-foreground">
                  Recommended for production use. Currently optional during development.
                </p>
              </div>
              <Badge variant="secondary">Production Ready</Badge>
            </div>
          )}

          {(securityStatus?.sessionsCount || 0) > 3 && (
            <div className="flex items-start gap-3 p-3 bg-muted/50 rounded-lg">
              <Clock className="h-5 w-5 text-blue-500 mt-0.5" />
              <div className="flex-1">
                <h4 className="font-medium text-sm">Review Active Sessions</h4>
                <p className="text-xs text-muted-foreground">
                  You have {securityStatus?.sessionsCount} active sessions. Consider revoking unused ones.
                </p>
              </div>
            </div>
          )}

          <div className="flex items-start gap-3 p-3 bg-green-50 dark:bg-green-950/20 rounded-lg">
            <ShieldCheck className="h-5 w-5 text-green-500 mt-0.5" />
            <div className="flex-1">
              <h4 className="font-medium text-sm">Development Mode Active</h4>
              <p className="text-xs text-muted-foreground">
                Security features are optional for easier development. Enable Production Mode before launch.
              </p>
            </div>
            <Badge variant="outline">Development</Badge>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};