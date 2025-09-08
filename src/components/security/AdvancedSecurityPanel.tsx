import React, { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { AlertTriangle, Brain, Shield, Zap, TrendingUp, TrendingDown, Minus } from 'lucide-react';
import { toast } from '@/hooks/use-toast';

interface ThreatPattern {
  id: string;
  pattern_name: string;
  pattern_type: 'behavioral' | 'signature' | 'anomaly' | 'statistical';
  severity: 'low' | 'medium' | 'high' | 'critical';
  detection_count: number;
  is_active: boolean;
}

interface ThreatDetection {
  id: string;
  pattern_name: string;
  confidence_score: number;
  risk_level: 'low' | 'medium' | 'high' | 'critical';
  status: 'detected' | 'analyzed' | 'mitigated' | 'false_positive';
  detected_at: string;
}

interface AutomatedResponse {
  id: string;
  rule_name: string;
  is_enabled: boolean;
  trigger_conditions: Record<string, unknown>;
  response_actions: Record<string, unknown>;
}

interface SecurityTrend {
  metric_name: string;
  current_value: number;
  previous_value: number;
  change_percentage: number;
  trend_direction: 'increasing' | 'decreasing' | 'stable';
}

const severityColors = {
  low: 'bg-blue-100 text-blue-800 border-blue-200',
  medium: 'bg-yellow-100 text-yellow-800 border-yellow-200',
  high: 'bg-orange-100 text-orange-800 border-orange-200',
  critical: 'bg-red-100 text-red-800 border-red-200'
};

const statusColors = {
  detected: 'bg-yellow-100 text-yellow-800 border-yellow-200',
  analyzed: 'bg-blue-100 text-blue-800 border-blue-200',
  mitigated: 'bg-green-100 text-green-800 border-green-200',
  false_positive: 'bg-gray-100 text-gray-800 border-gray-200'
};

export function AdvancedSecurityPanel() {
  const [threatPatterns] = useState<ThreatPattern[]>([
    {
      id: '1',
      pattern_name: 'Suspicious Login Activity',
      pattern_type: 'behavioral',
      severity: 'high',
      detection_count: 15,
      is_active: true
    },
    {
      id: '2',
      pattern_name: 'SQL Injection Attempt',
      pattern_type: 'signature',
      severity: 'critical',
      detection_count: 3,
      is_active: true
    }
  ]);

  const [threatDetections] = useState<ThreatDetection[]>([
    {
      id: '1',
      pattern_name: 'Suspicious Login Activity',
      confidence_score: 0.87,
      risk_level: 'high',
      status: 'detected',
      detected_at: new Date().toISOString()
    },
    {
      id: '2',
      pattern_name: 'SQL Injection Attempt',
      confidence_score: 0.95,
      risk_level: 'critical',
      status: 'analyzed',
      detected_at: new Date(Date.now() - 3600000).toISOString()
    }
  ]);

  const [automatedResponses] = useState<AutomatedResponse[]>([
    {
      id: '1',
      rule_name: 'Block Suspicious IP',
      is_enabled: true,
      trigger_conditions: { severity: 'high' },
      response_actions: { action: 'block_ip', duration: '1h' }
    },
    {
      id: '2',
      rule_name: 'Alert Administrator',
      is_enabled: true,
      trigger_conditions: { severity: 'critical' },
      response_actions: { action: 'send_alert', recipients: ['admin@example.com'] }
    }
  ]);

  const [securityTrends] = useState<SecurityTrend[]>([
    {
      metric_name: 'alerts',
      current_value: 12,
      previous_value: 8,
      change_percentage: 50,
      trend_direction: 'increasing'
    },
    {
      metric_name: 'incidents',
      current_value: 2,
      previous_value: 3,
      change_percentage: -33.33,
      trend_direction: 'decreasing'
    },
    {
      metric_name: 'threat_detections',
      current_value: 25,
      previous_value: 25,
      change_percentage: 0,
      trend_direction: 'stable'
    }
  ]);

  const [newPattern, setNewPattern] = useState({
    pattern_name: '',
    pattern_type: 'behavioral' as 'behavioral' | 'signature' | 'anomaly' | 'statistical',
    severity: 'medium' as 'low' | 'medium' | 'high' | 'critical',
    pattern_config: ''
  });

  const handleCreatePattern = () => {
    toast({
      title: "Threat Pattern Created",
      description: `Pattern "${newPattern.pattern_name}" has been created successfully.`,
    });
    setNewPattern({
      pattern_name: '',
      pattern_type: 'behavioral',
      severity: 'medium',
      pattern_config: ''
    });
  };

  const getTrendIcon = (direction: string) => {
    switch (direction) {
      case 'increasing':
        return <TrendingUp className="h-4 w-4 text-red-500" />;
      case 'decreasing':
        return <TrendingDown className="h-4 w-4 text-green-500" />;
      default:
        return <Minus className="h-4 w-4 text-gray-500" />;
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center space-x-2">
        <Brain className="h-6 w-6 text-primary" />
        <h2 className="text-2xl font-bold">Advanced Security Features</h2>
      </div>

      <Tabs defaultValue="patterns" className="space-y-4">
        <TabsList>
          <TabsTrigger value="patterns">Threat Patterns</TabsTrigger>
          <TabsTrigger value="detections">Threat Detections</TabsTrigger>
          <TabsTrigger value="automation">Automated Responses</TabsTrigger>
          <TabsTrigger value="trends">Security Trends</TabsTrigger>
        </TabsList>

        <TabsContent value="patterns" className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <Shield className="h-5 w-5" />
                  <span>Create Threat Pattern</span>
                </CardTitle>
                <CardDescription>
                  Define new patterns for threat detection
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <Label htmlFor="pattern-name">Pattern Name</Label>
                  <Input
                    id="pattern-name"
                    value={newPattern.pattern_name}
                    onChange={(e) => setNewPattern({ ...newPattern, pattern_name: e.target.value })}
                    placeholder="e.g., Brute Force Attack"
                  />
                </div>
                <div>
                  <Label htmlFor="pattern-type">Pattern Type</Label>
                  <Select 
                    value={newPattern.pattern_type} 
                    onValueChange={(value: 'behavioral' | 'signature' | 'anomaly' | 'statistical') => setNewPattern({ ...newPattern, pattern_type: value })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="behavioral">Behavioral</SelectItem>
                      <SelectItem value="signature">Signature</SelectItem>
                      <SelectItem value="anomaly">Anomaly</SelectItem>
                      <SelectItem value="statistical">Statistical</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label htmlFor="severity">Severity</Label>
                  <Select 
                    value={newPattern.severity} 
                    onValueChange={(value: 'low' | 'medium' | 'high' | 'critical') => setNewPattern({ ...newPattern, severity: value })}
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
                  <Label htmlFor="pattern-config">Pattern Configuration (JSON)</Label>
                  <Textarea
                    id="pattern-config"
                    value={newPattern.pattern_config}
                    onChange={(e) => setNewPattern({ ...newPattern, pattern_config: e.target.value })}
                    placeholder='{"threshold": 5, "timeWindow": "5m"}'
                  />
                </div>
                <Button onClick={handleCreatePattern} className="w-full">
                  Create Pattern
                </Button>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Active Threat Patterns</CardTitle>
                <CardDescription>
                  Currently configured threat detection patterns
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {threatPatterns.map((pattern) => (
                    <div key={pattern.id} className="flex items-center justify-between p-3 border rounded-lg">
                      <div>
                        <h4 className="font-medium">{pattern.pattern_name}</h4>
                        <div className="flex items-center space-x-2 mt-1">
                          <Badge variant="outline" className={severityColors[pattern.severity]}>
                            {pattern.severity}
                          </Badge>
                          <Badge variant="secondary">
                            {pattern.pattern_type}
                          </Badge>
                          <span className="text-sm text-muted-foreground">
                            {pattern.detection_count} detections
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center space-x-2">
                        <Badge variant={pattern.is_active ? "default" : "secondary"}>
                          {pattern.is_active ? "Active" : "Inactive"}
                        </Badge>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="detections" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <AlertTriangle className="h-5 w-5" />
                <span>Recent Threat Detections</span>
              </CardTitle>
              <CardDescription>
                Latest threats detected by pattern matching
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {threatDetections.map((detection) => (
                  <div key={detection.id} className="flex items-center justify-between p-4 border rounded-lg">
                    <div className="flex-1">
                      <h4 className="font-medium">{detection.pattern_name}</h4>
                      <div className="flex items-center space-x-3 mt-2">
                        <Badge variant="outline" className={severityColors[detection.risk_level]}>
                          {detection.risk_level} risk
                        </Badge>
                        <Badge variant="outline" className={statusColors[detection.status]}>
                          {detection.status}
                        </Badge>
                        <span className="text-sm text-muted-foreground">
                          Confidence: {(detection.confidence_score * 100).toFixed(0)}%
                        </span>
                        <span className="text-sm text-muted-foreground">
                          {new Date(detection.detected_at).toLocaleString()}
                        </span>
                      </div>
                    </div>
                    <div className="flex space-x-2">
                      <Button variant="outline" size="sm">
                        Analyze
                      </Button>
                      <Button variant="outline" size="sm">
                        Mitigate
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="automation" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <Zap className="h-5 w-5" />
                <span>Automated Response Rules</span>
              </CardTitle>
              <CardDescription>
                Configure automatic actions for security events
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {automatedResponses.map((response) => (
                  <div key={response.id} className="flex items-center justify-between p-4 border rounded-lg">
                    <div>
                      <h4 className="font-medium">{response.rule_name}</h4>
                      <div className="mt-2 space-y-1">
                        <div className="text-sm text-muted-foreground">
                          <strong>Trigger:</strong> {JSON.stringify(response.trigger_conditions)}
                        </div>
                        <div className="text-sm text-muted-foreground">
                          <strong>Action:</strong> {JSON.stringify(response.response_actions)}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center space-x-2">
                      <Badge variant={response.is_enabled ? "default" : "secondary"}>
                        {response.is_enabled ? "Enabled" : "Disabled"}
                      </Badge>
                      <Button variant="outline" size="sm">
                        Edit
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="trends" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <TrendingUp className="h-5 w-5" />
                <span>Security Trends Analysis</span>
              </CardTitle>
              <CardDescription>
                24-hour security metrics comparison
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid gap-4 md:grid-cols-3">
                {securityTrends.map((trend) => (
                  <div key={trend.metric_name} className="p-4 border rounded-lg">
                    <div className="flex items-center justify-between">
                      <h4 className="font-medium capitalize">
                        {trend.metric_name.replace('_', ' ')}
                      </h4>
                      {getTrendIcon(trend.trend_direction)}
                    </div>
                    <div className="mt-2">
                      <div className="text-2xl font-bold">{trend.current_value}</div>
                      <div className="flex items-center space-x-2 text-sm text-muted-foreground">
                        <span>Previous: {trend.previous_value}</span>
                        <span className={
                          trend.change_percentage > 0 ? 'text-red-500' : 
                          trend.change_percentage < 0 ? 'text-green-500' : 
                          'text-gray-500'
                        }>
                          {trend.change_percentage > 0 ? '+' : ''}{trend.change_percentage.toFixed(1)}%
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
              <div className="mt-4">
                <Button variant="outline" className="w-full">
                  Generate Detailed Report
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}