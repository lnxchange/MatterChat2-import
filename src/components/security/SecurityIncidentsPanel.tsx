import React, { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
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
import { AlertTriangle, Eye, Plus, MessageSquare, Clock } from 'lucide-react';
import { useSecurityIncidents } from '@/hooks/useSecurityIncidents';
import { toast } from '@/hooks/use-toast';

const severityColors = {
  low: 'bg-blue-100 text-blue-800 border-blue-200',
  medium: 'bg-yellow-100 text-yellow-800 border-yellow-200',
  high: 'bg-orange-100 text-orange-800 border-orange-200',
  critical: 'bg-red-100 text-red-800 border-red-200'
};

const statusColors = {
  open: 'bg-red-100 text-red-800 border-red-200',
  investigating: 'bg-blue-100 text-blue-800 border-blue-200',
  contained: 'bg-yellow-100 text-yellow-800 border-yellow-200',
  resolved: 'bg-green-100 text-green-800 border-green-200'
};

export function SecurityIncidentsPanel() {
  const { 
    incidents, 
    timeline, 
    isLoading, 
    loadIncidentTimeline,
    createIncident,
    updateIncidentStatus,
    addTimelineEntry
  } = useSecurityIncidents();
  
  interface Incident {
    id: string;
    title: string;
    description?: string;
    severity: 'low' | 'medium' | 'high' | 'critical';
    status: 'open' | 'investigating' | 'contained' | 'resolved';
    incident_type: string;
    created_at: string;
  }

  const [selectedIncident, setSelectedIncident] = useState<Incident | null>(null);
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [newIncident, setNewIncident] = useState({
    title: '',
    description: '',
    severity: 'medium' as 'low' | 'medium' | 'high' | 'critical',
    incident_type: ''
  });
  const [newTimelineEntry, setNewTimelineEntry] = useState('');

  const handleCreateIncident = async () => {
    if (!newIncident.title || !newIncident.incident_type) {
      toast({
        title: "Error",
        description: "Please fill in required fields",
        variant: "destructive",
      });
      return;
    }

    const incident = await createIncident(newIncident);
    if (incident) {
      toast({
        title: "Incident Created",
        description: "Security incident has been created successfully",
      });
      setShowCreateDialog(false);
      setNewIncident({
        title: '',
        description: '',
        severity: 'medium',
        incident_type: ''
      });
    } else {
      toast({
        title: "Error",
        description: "Failed to create incident",
        variant: "destructive",
      });
    }
  };

  const handleStatusChange = async (incidentId: string, newStatus: string) => {
    const success = await updateIncidentStatus(incidentId, newStatus as 'open' | 'investigating' | 'contained' | 'resolved');
    if (success) {
      toast({
        title: "Incident Updated",
        description: `Incident status changed to ${newStatus}`,
      });
    } else {
      toast({
        title: "Error",
        description: "Failed to update incident status",
        variant: "destructive",
      });
    }
  };

  const handleAddTimelineEntry = async (incidentId: string) => {
    if (!newTimelineEntry.trim()) return;

    const success = await addTimelineEntry(
      incidentId,
      'manual_update',
      newTimelineEntry
    );
    
    if (success) {
      setNewTimelineEntry('');
      toast({
        title: "Timeline Updated",
        description: "Timeline entry added successfully",
      });
    } else {
      toast({
        title: "Error",
        description: "Failed to add timeline entry",
        variant: "destructive",
      });
    }
  };

  const openIncidentDialog = (incident: Incident) => {
    setSelectedIncident(incident);
    loadIncidentTimeline(incident.id);
  };

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Security Incidents</CardTitle>
          <CardDescription>Loading security incidents...</CardDescription>
        </CardHeader>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <AlertTriangle className="h-5 w-5 text-destructive" />
                Security Incidents
              </CardTitle>
              <CardDescription>
                Manage and track security incidents and their resolution
              </CardDescription>
            </div>
            <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
              <DialogTrigger asChild>
                <Button>
                  <Plus className="h-4 w-4 mr-2" />
                  Create Incident
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Create Security Incident</DialogTitle>
                  <DialogDescription>
                    Create a new security incident for tracking and resolution
                  </DialogDescription>
                </DialogHeader>
                <div className="space-y-4">
                  <div>
                    <label className="text-sm font-medium">Title *</label>
                    <Input
                      value={newIncident.title}
                      onChange={(e) => setNewIncident({...newIncident, title: e.target.value})}
                      placeholder="Incident title"
                    />
                  </div>
                  <div>
                    <label className="text-sm font-medium">Type *</label>
                    <Input
                      value={newIncident.incident_type}
                      onChange={(e) => setNewIncident({...newIncident, incident_type: e.target.value})}
                      placeholder="e.g., malware, phishing, data_breach"
                    />
                  </div>
                  <div>
                    <label className="text-sm font-medium">Severity</label>
                    <Select 
                      value={newIncident.severity} 
                      onValueChange={(value) => setNewIncident({...newIncident, severity: value as 'low' | 'medium' | 'high' | 'critical'})}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="low">Low</SelectItem>
                        <SelectItem value="medium">Medium</SelectItem>
                        <SelectItem value="high">High</SelectItem>
                        <SelectItem value="critical">Critical</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <label className="text-sm font-medium">Description</label>
                    <Textarea
                      value={newIncident.description}
                      onChange={(e) => setNewIncident({...newIncident, description: e.target.value})}
                      placeholder="Describe the incident..."
                    />
                  </div>
                  <Button onClick={handleCreateIncident} className="w-full">
                    Create Incident
                  </Button>
                </div>
              </DialogContent>
            </Dialog>
          </div>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {incidents.length === 0 ? (
              <p className="text-muted-foreground text-center py-8">
                No security incidents found
              </p>
            ) : (
              incidents.map((incident) => (
                <Card key={incident.id} className="border-l-4 border-l-destructive">
                  <CardContent className="pt-4">
                    <div className="flex items-start justify-between">
                      <div className="space-y-2 flex-1">
                        <div className="flex items-center gap-2">
                          <Badge className={severityColors[incident.severity]}>
                            {incident.severity.toUpperCase()}
                          </Badge>
                          <Badge className={statusColors[incident.status]}>
                            {incident.status.replace('_', ' ').toUpperCase()}
                          </Badge>
                        </div>
                        <h4 className="font-semibold">{incident.title}</h4>
                        {incident.description && (
                          <p className="text-sm text-muted-foreground">
                            {incident.description}
                          </p>
                        )}
                        <div className="flex items-center gap-4 text-xs text-muted-foreground">
                          <span>Type: {incident.incident_type}</span>
                          <span>{new Date(incident.created_at).toLocaleString()}</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 ml-4">
                        <Dialog>
                          <DialogTrigger asChild>
                            <Button 
                              variant="outline" 
                              size="sm"
                              onClick={() => openIncidentDialog(incident as Incident)}
                            >
                              <Eye className="h-4 w-4" />
                            </Button>
                          </DialogTrigger>
                          <DialogContent className="max-w-4xl">
                            <DialogHeader>
                              <DialogTitle>{incident.title}</DialogTitle>
                              <DialogDescription>
                                Incident Management - {incident.incident_type}
                              </DialogDescription>
                            </DialogHeader>
                            <div className="grid grid-cols-3 gap-6">
                              <div className="col-span-2 space-y-4">
                                <div className="grid grid-cols-2 gap-4">
                                  <div>
                                    <label className="text-sm font-medium">Severity</label>
                                    <Badge className={severityColors[incident.severity]}>
                                      {incident.severity.toUpperCase()}
                                    </Badge>
                                  </div>
                                  <div>
                                    <label className="text-sm font-medium">Status</label>
                                    <Select 
                                      value={incident.status} 
                                      onValueChange={(value) => handleStatusChange(incident.id, value)}
                                    >
                                      <SelectTrigger>
                                        <SelectValue />
                                      </SelectTrigger>
                                      <SelectContent>
                                        <SelectItem value="open">Open</SelectItem>
                                        <SelectItem value="investigating">Investigating</SelectItem>
                                        <SelectItem value="contained">Contained</SelectItem>
                                        <SelectItem value="resolved">Resolved</SelectItem>
                                      </SelectContent>
                                    </Select>
                                  </div>
                                </div>
                                {incident.description && (
                                  <div>
                                    <label className="text-sm font-medium">Description</label>
                                    <p className="text-sm text-muted-foreground mt-1">
                                      {incident.description}
                                    </p>
                                  </div>
                                )}
                              </div>
                              
                              <div className="space-y-4">
                                <div>
                                  <h4 className="font-medium flex items-center gap-2">
                                    <Clock className="h-4 w-4" />
                                    Timeline
                                  </h4>
                                  <div className="space-y-2 mt-2 max-h-64 overflow-y-auto">
                                    {timeline[incident.id]?.map((entry) => (
                                      <div key={entry.id} className="text-xs border-l-2 border-border pl-2">
                                        <div className="font-medium">{entry.action_type}</div>
                                        <div className="text-muted-foreground">{entry.description}</div>
                                        <div className="text-muted-foreground">
                                          {new Date(entry.created_at).toLocaleString()}
                                        </div>
                                      </div>
                                    ))}
                                  </div>
                                  <div className="mt-2 space-y-2">
                                    <Textarea
                                      placeholder="Add timeline entry..."
                                      value={newTimelineEntry}
                                      onChange={(e) => setNewTimelineEntry(e.target.value)}
                                      className="text-xs"
                                    />
                                    <Button 
                                      size="sm" 
                                      onClick={() => handleAddTimelineEntry(incident.id)}
                                      disabled={!newTimelineEntry.trim()}
                                    >
                                      <MessageSquare className="h-3 w-3 mr-1" />
                                      Add Entry
                                    </Button>
                                  </div>
                                </div>
                              </div>
                            </div>
                          </DialogContent>
                        </Dialog>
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