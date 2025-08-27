/**
 * Banner component for displaying network diagnostics and troubleshooting info
 */

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  AlertTriangle,
  CheckCircle,
  XCircle,
  RefreshCw,
  X,
  Wifi,
  Shield,
  Database,
  Copy
} from 'lucide-react';
import { DiagnosticsReport } from '@/shared/services/diagnostics';
import { useState } from 'react';

interface DiagnosticsBannerProps {
  report: DiagnosticsReport;
  onRunDiagnostics: () => Promise<void>;
  onDismiss: () => void;
  onRetry?: () => void;
}

const getStatusIcon = (status: DiagnosticsReport['status']) => {
  switch (status) {
    case 'success':
      return <CheckCircle className="h-4 w-4 text-green-600" />;
    case 'network_error':
      return <Wifi className="h-4 w-4 text-red-600" />;
    case 'auth_error':
      return <Shield className="h-4 w-4 text-yellow-600" />;
    case 'rls_error':
      return <Database className="h-4 w-4 text-orange-600" />;
    default:
      return <XCircle className="h-4 w-4 text-red-600" />;
  }
};

const getStatusColor = (status: DiagnosticsReport['status']) => {
  switch (status) {
    case 'success':
      return 'default';
    case 'network_error':
      return 'destructive';
    case 'auth_error':
      return 'secondary';
    case 'rls_error':
      return 'outline';
    default:
      return 'destructive';
  }
};

const getAlertVariant = (status: DiagnosticsReport['status']) => {
  return status === 'success' ? 'default' : 'destructive';
};

function buildCurl(): string {
  const url = (import.meta.env.VITE_SUPABASE_URL ?? '').replace(/\/$/, '') + '/rest/v1/jobs?select=id&limit=1';
  const key = import.meta.env.VITE_SUPABASE_ANON_KEY ?? '';
  const origin = window.location.origin;
  return [
    'curl',
    `-H "Origin: ${origin}"`,
    `-H "apikey: ${key}"`,
    `-H "Authorization: Bearer ${key}"`,
    `'" + url + "'`
  ].join(' ');
}

export function DiagnosticsBanner({
  report,
  onRunDiagnostics,
  onDismiss,
  onRetry
}: DiagnosticsBannerProps) {
  const [copied, setCopied] = useState(false);
  const corsLikely = report.status === 'network_error' && (!report.preflightOk || !report.corsHeaderPresent);
  
  async function copyCurl() {
    try {
      await navigator.clipboard.writeText(buildCurl());
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {}
  }
  
  return (
    <Alert variant={getAlertVariant(report.status)} className="mb-6">
      <div className="flex items-start justify-between">
        <div className="flex items-start space-x-3 flex-1">
          {getStatusIcon(report.status)}
          <div className="flex-1">
            <AlertTitle className="flex items-center space-x-2 mb-2">
              <span>{report.summary}</span>
              <Badge variant={getStatusColor(report.status) as any} className="text-xs">
                {report.status.replace('_', ' ')}
              </Badge>
            </AlertTitle>
            <AlertDescription className="space-y-3">
              <p className="text-sm">{report.details}</p>
              
              {corsLikely && (
                <div className="bg-amber-50 border border-amber-200 rounded p-3 text-amber-900">
                  <p className="text-sm font-medium mb-1">CORS/Preflight Issue Detected</p>
                  <p className="text-xs">Try incognito mode, disable extensions, or test with curl command.</p>
                </div>
              )}
              
              {report.suggestions.length > 0 && (
                <div>
                  <p className="text-sm font-medium mb-2">Suggested fixes:</p>
                  <ul className="text-sm space-y-1 ml-4">
                    {report.suggestions.map((suggestion, index) => (
                      <li key={index} className="list-disc">{suggestion}</li>
                    ))}
                  </ul>
                </div>
              )}
              
              <div className="flex items-center space-x-2 pt-2">
                {onRetry && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={onRetry}
                  >
                    Try Again
                  </Button>
                )}
                <Button
                  variant="outline"
                  size="sm"
                  onClick={onRunDiagnostics}
                >
                  <RefreshCw className="h-3 w-3 mr-1" />
                  Run Diagnostics
                </Button>
                {corsLikely && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={copyCurl}
                  >
                    <Copy className="h-3 w-3 mr-1" />
                    {copied ? 'Copied!' : 'Copy cURL'}
                  </Button>
                )}
              </div>
            </AlertDescription>
          </div>
        </div>
        
        <Button
          variant="ghost"
          size="sm"
          onClick={onDismiss}
          className="h-6 w-6 p-0"
        >
          <X className="h-4 w-4" />
        </Button>
      </div>
    </Alert>
  );
}