import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { AppShell } from "@/shared/ui/layout/AppShell";

interface ProtectedLayoutProps {
  children: React.ReactNode;
}

export function ProtectedLayout({ children }: ProtectedLayoutProps) {
  const { user, loading, isGraceWindow } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-center">
          <div className="text-lg">Loading...</div>
        </div>
      </div>
    );
  }

  // Show reconnecting banner during grace window
  if (isGraceWindow) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-center">
          <div className="text-lg mb-2">Reconnecting...</div>
          <div className="text-sm text-muted-foreground">Please wait while we restore your session</div>
        </div>
      </div>
    );
  }

  if (!user) {
    // Store the current location before redirecting to auth
    console.log('ProtectedLayout: Redirecting to /auth from path:', location.pathname);
    return <Navigate to="/auth" state={{ from: location }} replace />;
  }

  return <AppShell>{children}</AppShell>;
}