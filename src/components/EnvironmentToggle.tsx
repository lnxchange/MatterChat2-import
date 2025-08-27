import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Database, RefreshCw } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

const EnvironmentToggle = () => {
  const [currentEnv, setCurrentEnv] = useState<'production' | 'dev'>('production');
  const { toast } = useToast();

  useEffect(() => {
    const isDev = window.location.hostname.includes('dev') || 
                  localStorage.getItem('environment') === 'dev' ||
                  window.location.hostname.includes('localhost');
    setCurrentEnv(isDev ? 'dev' : 'production');
  }, []);

  const toggleEnvironment = () => {
    const newEnv = currentEnv === 'production' ? 'dev' : 'production';
    
    if (newEnv === 'dev') {
      localStorage.setItem('environment', 'dev');
    } else {
      localStorage.removeItem('environment');
    }
    
    setCurrentEnv(newEnv);
    
    toast({
      title: "Environment Switched",
      description: `Switched to ${newEnv}. Page will refresh in 2 seconds.`,
    });
    
    // Refresh page after short delay
    setTimeout(() => {
      window.location.reload();
    }, 2000);
  };

  const getDbInfo = () => {
    if (currentEnv === 'dev') {
      return {
        name: 'Development',
        url: 'jwepnfekpgioonwghbtm.supabase.co',
        variant: 'secondary' as const
      };
    }
    return {
      name: 'Production',
      url: 'xvhaehhwlahpohirsgfx.supabase.co',
      variant: 'default' as const
    };
  };

  const dbInfo = getDbInfo();

  return (
    <div className="fixed bottom-4 right-4 z-50 bg-card border rounded-lg p-3 shadow-lg">
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-2">
          <Database className="h-4 w-4" />
          <div className="text-sm">
            <Badge variant={dbInfo.variant}>{dbInfo.name}</Badge>
            <div className="text-xs text-muted-foreground mt-1">
              {dbInfo.url}
            </div>
          </div>
        </div>
        <Button
          onClick={toggleEnvironment}
          size="sm"
          variant="outline"
          className="flex items-center gap-2"
        >
          <RefreshCw className="h-3 w-3" />
          Switch to {currentEnv === 'production' ? 'Dev' : 'Prod'}
        </Button>
      </div>
    </div>
  );
};

export default EnvironmentToggle;