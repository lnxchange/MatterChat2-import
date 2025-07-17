import React, { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { 
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { 
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { AlertTriangle, Eye, CheckCircle, XCircle, ArrowUp } from 'lucide-react';
import { useSecurityAlerts, SecurityAlert, AlertStatus, AlertSeverity } from '@/hooks/useSecurityAlerts';
import { toast } from '@/hooks/use-toast';

const severityColors: Record<AlertSeverity, string> = {
  low: 'bg-blue-100 text-blue-800 border-blue-200',
  medium: 'bg-yellow-100 text-yellow-800 border-yellow-200',
  high: 'bg-orange-100 text-orange-800 border-orange-200',
  critical: 'bg-red-100 text-red-800 border-red-200'
};

const statusColors: Record<AlertStatus, string> = {
  open: 'bg-red-100 text-red-800 border-red-200',
  investigating: 'bg-blue-100 text-blue-800 border-blue-200',
  resolved: 'bg-green-100 text-green-800 border-green-200',
  false_positive: 'bg-gray-100 text-gray-800 border-gray-200'
};

export function SecurityAlertsPanel() {
  const { alerts, isLoading, updateAlertStatus, assignAlert, escalateToIncident } = useSecurityAlerts();
  const [selectedAlert, setSelectedAlert] = useState<SecurityAlert | null>(null);

  const handleStatusChange = async (alertId: string, newStatus: AlertStatus) => {
    const success = await updateAlertStatus(alertId, newStatus);
    if (success) {
      toast({
        title: "Alert Updated",
        description: `Alert status changed to ${newStatus}`,
      });
    } else {
      toast({
        title: "Error",
        description: "Failed to update alert status",
        variant: "destructive",
      });
    }
  };

  const handleEscalate = async (alertId: string) => {
    const incidentId = await escalateToIncident(alertId);
    if (incidentId) {
      toast({
        title: "Alert Escalated",
        description: "Alert has been escalated to a security incident",
      });
    } else {
      toast({
        title: "Error",
        description: "Failed to escalate alert",
        variant: "destructive",
      });
    }
  };

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Security Alerts</CardTitle>
          <CardDescription>Loading security alerts...</CardDescription>
        </CardHeader>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-warning" />
            Security Alerts
          </CardTitle>
          <CardDescription>
            Monitor and manage security alerts from threat detection systems
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {alerts.length === 0 ? (
              <p className="text-muted-foreground text-center py-8">
                No security alerts found
              </p>
            ) : (
              alerts.map((alert) => (
                <Card key={alert.id} className="border-l-4 border-l-warning">
                  <CardContent className="pt-4">
                    <div className="flex items-start justify-between">
                      <div className="space-y-2 flex-1">
                        <div className="flex items-center gap-2">
                          <Badge className={severityColors[alert.severity]}>
                            {alert.severity.toUpperCase()}
                          </Badge>
                          <Badge className={statusColors[alert.status]}>
                            {alert.status.replace('_', ' ').toUpperCase()}
                          </Badge>
                        </div>
                        <h4 className="font-semibold">{alert.title}</h4>
                        {alert.description && (
                          <p className="text-sm text-muted-foreground">
                            {alert.description}
                          </p>
                        )}
                        <div className="flex items-center gap-4 text-xs text-muted-foreground">
                          <span>Type: {alert.alert_type}</span>
                          {alert.source_ip && <span>IP: {String(alert.source_ip)}</span>}
                          <span>{new Date(alert.created_at).toLocaleString()}</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 ml-4">
                        <Dialog>
                          <DialogTrigger asChild>
                            <Button 
                              variant="outline" 
                              size="sm"
                              onClick={() => setSelectedAlert(alert)}
                            >
                              <Eye className="h-4 w-4" />
                            </Button>
                          </DialogTrigger>
                          <DialogContent className="max-w-2xl">
                            <DialogHeader>
                              <DialogTitle>{alert.title}</DialogTitle>
                              <DialogDescription>
                                Alert Details - {alert.alert_type}
                              </DialogDescription>
                            </DialogHeader>
                            <div className="space-y-4">
                              <div className="grid grid-cols-2 gap-4">
                                <div>
                                  <label className="text-sm font-medium">Severity</label>
                                  <Badge className={severityColors[alert.severity]}>
                                    {alert.severity.toUpperCase()}
                                  </Badge>
                                </div>
                                <div>
                                  <label className="text-sm font-medium">Status</label>
                                   <Select 
                                     value={alert.status} 
                                     onValueChange={(value) => handleStatusChange(alert.id, value as AlertStatus)}
                                   >
                                    <SelectTrigger>
                                      <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                      <SelectItem value="open">Open</SelectItem>
                                      <SelectItem value="investigating">Investigating</SelectItem>
                                      <SelectItem value="resolved">Resolved</SelectItem>
                                      <SelectItem value="false_positive">False Positive</SelectItem>
                                    </SelectContent>
                                  </Select>
                                </div>
                              </div>
                              {alert.description && (
                                <div>
                                  <label className="text-sm font-medium">Description</label>
                                  <p className="text-sm text-muted-foreground mt-1">
                                    {alert.description}
                                  </p>
                                </div>
                              )}
                              {alert.alert_details && Object.keys(alert.alert_details).length > 0 && (
                                <div>
                                  <label className="text-sm font-medium">Alert Details</label>
                                  <pre className="text-xs bg-muted p-2 rounded mt-1 overflow-auto">
                                    {JSON.stringify(alert.alert_details, null, 2)}
                                  </pre>
                                </div>
                              )}
                              <div className="flex gap-2">
                                {alert.status === 'open' && (
                                  <Button
                                    variant="destructive"
                                    size="sm"
                                    onClick={() => handleEscalate(alert.id)}
                                  >
                                    <ArrowUp className="h-4 w-4 mr-2" />
                                    Escalate to Incident
                                  </Button>
                                )}
                              </div>
                            </div>
                          </DialogContent>
                        </Dialog>
                        
                        {alert.status === 'open' && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleStatusChange(alert.id, 'investigating')}
                          >
                            Investigate
                          </Button>
                        )}
                        
                        {alert.status !== 'resolved' && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleStatusChange(alert.id, 'resolved')}
                          >
                            <CheckCircle className="h-4 w-4" />
                          </Button>
                        )}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}