import React from "react";
import { Progress } from "@/components/ui/progress";
import { AlertCircle, CheckCircle, Clock } from "lucide-react";
import { cn } from "@/lib/utils";

interface DocumentParsingProgressProps {
  status: 'not_parsed' | 'in_progress' | 'completed' | 'failed';
  fileName: string;
  className?: string;
}

export const DocumentParsingProgress: React.FC<DocumentParsingProgressProps> = ({
  status,
  fileName,
  className
}) => {
  const getStatusInfo = () => {
    switch (status) {
      case 'not_parsed':
        return {
          icon: Clock,
          text: 'Ready to parse',
          color: 'text-muted-foreground',
          progress: 0
        };
      case 'in_progress':
        return {
          icon: Clock,
          text: 'Parsing email...',
          color: 'text-blue-600',
          progress: 50
        };
      case 'completed':
        return {
          icon: CheckCircle,
          text: 'Parsing complete',
          color: 'text-green-600',
          progress: 100
        };
      case 'failed':
        return {
          icon: AlertCircle,
          text: 'Parsing failed',
          color: 'text-red-600',
          progress: 0
        };
      default:
        return {
          icon: Clock,
          text: 'Unknown status',
          color: 'text-muted-foreground',
          progress: 0
        };
    }
  };

  const statusInfo = getStatusInfo();
  const StatusIcon = statusInfo.icon;

  if (status === 'not_parsed' || status === 'completed') {
    return null; // Don't show progress for these states
  }

  return (
    <div className={cn("flex items-center gap-2 p-2 rounded-md bg-muted/50", className)}>
      <StatusIcon className={cn("w-4 h-4", statusInfo.color)} />
      <div className="flex-1 min-w-0">
        <p className={cn("text-sm font-medium", statusInfo.color)}>
          {statusInfo.text}
        </p>
        <p className="text-xs text-muted-foreground truncate">
          {fileName}
        </p>
        {status === 'in_progress' && (
          <Progress value={statusInfo.progress} className="h-1 mt-1" />
        )}
      </div>
    </div>
  );
};