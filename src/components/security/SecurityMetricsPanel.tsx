import React, { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { 
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { BarChart3, TrendingUp, RefreshCw, Calendar } from 'lucide-react';
import { useSecurityMetrics } from '@/hooks/useSecurityMetrics';
import { toast } from '@/hooks/use-toast';

export function SecurityMetricsPanel() {
  const { metrics, isLoading, calculateMetrics } = useSecurityMetrics();
  const [selectedPeriod, setSelectedPeriod] = useState<'hour' | 'day' | 'week' | 'month'>('hour');

  const handleCalculateMetrics = async () => {
    await calculateMetrics(selectedPeriod);
    toast({
      title: "Metrics Calculated",
      description: `Security metrics calculated for ${selectedPeriod} period`,
    });
  };

  const getMetricsByType = (type: string) => {
    return metrics
      .filter(m => m.metric_type === type && m.period_type === selectedPeriod)
      .slice(0, 24); // Last 24 periods
  };

  const getLatestMetric = (type: string) => {
    const typeMetrics = metrics.filter(m => m.metric_type === type);
    return typeMetrics.length > 0 ? typeMetrics[0] : null;
  };

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Security Metrics</CardTitle>
          <CardDescription>Loading security metrics...</CardDescription>
        </CardHeader>
      </Card>
    );
  }

  const latestTotalEvents = getLatestMetric('total_events');
  const latestHighRiskEvents = getLatestMetric('high_risk_events');
  const latestFailedLogins = getLatestMetric('failed_logins');
  const latestActiveIncidents = getLatestMetric('active_incidents');
  const latestActiveAlerts = getLatestMetric('active_alerts');

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <BarChart3 className="h-5 w-5 text-primary" />
                Security Metrics
              </CardTitle>
              <CardDescription>
                Real-time security metrics and performance indicators
              </CardDescription>
            </div>
            <div className="flex items-center gap-2">
              <Select value={selectedPeriod} onValueChange={(value: 'hour' | 'day' | 'week' | 'month') => setSelectedPeriod(value)}>
                <SelectTrigger className="w-32">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="hour">Hourly</SelectItem>
                  <SelectItem value="day">Daily</SelectItem>
                  <SelectItem value="week">Weekly</SelectItem>
                  <SelectItem value="month">Monthly</SelectItem>
                </SelectContent>
              </Select>
              <Button onClick={handleCalculateMetrics} variant="outline">
                <RefreshCw className="h-4 w-4 mr-2" />
                Calculate
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {/* Current Metrics Overview */}
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-5 mb-6">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Total Events</CardTitle>
                <TrendingUp className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">
                  {latestTotalEvents?.metric_value || 0}
                </div>
                <p className="text-xs text-muted-foreground">
                  Security events tracked
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">High Risk Events</CardTitle>
                <TrendingUp className="h-4 w-4 text-warning" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-warning">
                  {latestHighRiskEvents?.metric_value || 0}
                </div>
                <p className="text-xs text-muted-foreground">
                  Risk score ≥ 70
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Failed Logins</CardTitle>
                <TrendingUp className="h-4 w-4 text-destructive" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-destructive">
                  {latestFailedLogins?.metric_value || 0}
                </div>
                <p className="text-xs text-muted-foreground">
                  Authentication failures
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Active Incidents</CardTitle>
                <TrendingUp className="h-4 w-4 text-destructive" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-destructive">
                  {latestActiveIncidents?.metric_value || 0}
                </div>
                <p className="text-xs text-muted-foreground">
                  Open security incidents
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Active Alerts</CardTitle>
                <TrendingUp className="h-4 w-4 text-warning" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-warning">
                  {latestActiveAlerts?.metric_value || 0}
                </div>
                <p className="text-xs text-muted-foreground">
                  Unresolved alerts
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Metrics History */}
          <div className="space-y-4">
            <h4 className="font-medium flex items-center gap-2">
              <Calendar className="h-4 w-4" />
              Metrics History ({selectedPeriod}ly)
            </h4>
            
            {metrics.length === 0 ? (
              <div className="text-center py-8">
                <p className="text-muted-foreground">
                  No metrics data available for the selected period.
                </p>
                <Button 
                  onClick={handleCalculateMetrics} 
                  className="mt-4"
                  variant="outline"
                >
                  Calculate Metrics
                </Button>
              </div>
            ) : (
              <div className="space-y-6">
                {/* Total Events Chart */}
                <Card>
                  <CardHeader>
                    <CardTitle className="text-sm">Total Security Events</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-2">
                      {getMetricsByType('total_events').map((metric, index) => (
                        <div key={metric.id} className="flex items-center justify-between text-sm">
                          <span className="text-muted-foreground">
                            {new Date(metric.period_start).toLocaleDateString()}
                          </span>
                          <div className="flex items-center gap-2">
                            <div 
                              className="bg-primary h-2 rounded"
                              style={{ 
                                width: `${Math.max(4, (Number(metric.metric_value) / 100) * 100)}px` 
                              }}
                            />
                            <span className="font-medium w-12 text-right">
                              {metric.metric_value}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>

                {/* High Risk Events Chart */}
                <Card>
                  <CardHeader>
                    <CardTitle className="text-sm">High Risk Events</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-2">
                      {getMetricsByType('high_risk_events').map((metric, index) => (
                        <div key={metric.id} className="flex items-center justify-between text-sm">
                          <span className="text-muted-foreground">
                            {new Date(metric.period_start).toLocaleDateString()}
                          </span>
                          <div className="flex items-center gap-2">
                            <div 
                              className="bg-warning h-2 rounded"
                              style={{ 
                                width: `${Math.max(4, (Number(metric.metric_value) / 50) * 100)}px` 
                              }}
                            />
                            <span className="font-medium w-12 text-right">
                              {metric.metric_value}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>

                {/* Failed Logins Chart */}
                <Card>
                  <CardHeader>
                    <CardTitle className="text-sm">Failed Login Attempts</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-2">
                      {getMetricsByType('failed_logins').map((metric, index) => (
                        <div key={metric.id} className="flex items-center justify-between text-sm">
                          <span className="text-muted-foreground">
                            {new Date(metric.period_start).toLocaleDateString()}
                          </span>
                          <div className="flex items-center gap-2">
                            <div 
                              className="bg-destructive h-2 rounded"
                              style={{ 
                                width: `${Math.max(4, (Number(metric.metric_value) / 20) * 100)}px` 
                              }}
                            />
                            <span className="font-medium w-12 text-right">
                              {metric.metric_value}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}