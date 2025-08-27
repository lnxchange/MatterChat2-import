import React, { useState } from 'react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Copy, RefreshCw, X } from 'lucide-react';

interface DiagnosticsBannerProps {
  report: {
    details: string;
    suggestions: string[];
  };
  onDismiss: () => void;
  onRetry?: () => void;
  onRunDiagnostics: () => void;
  corsLikely?: boolean;
}

export const DiagnosticsBanner: React.FC<DiagnosticsBannerProps> = ({
  report,
  onDismiss,
  onRetry,
  onRunDiagnostics,
  corsLikely = false
}) => {
  const [copied, setCopied] = useState(false);

  const copyCurl = async () => {
    const curlCommand = `curl -X GET "${window.location.origin}/api/health" -H "Content-Type: application/json" -v`;
    await navigator.clipboard.writeText(curlCommand);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <Alert className="border-amber-200 bg-amber-50 text-amber-900">
      <div className="flex items-start justify-between">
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
};