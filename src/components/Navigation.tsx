import { Link, useLocation } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/AuthContext";
import { Menu, X, MessageSquare, FolderOpen, Mail } from "lucide-react";
import { useState } from "react";
import NotificationBell from "./NotificationBell";
import { CommunityDropdown } from "./navigation/CommunityDropdown";
import { JobsDropdown } from "./navigation/JobsDropdown";
import { UserMenu } from "./navigation/UserMenu";

const Navigation = () => {
  const location = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  
  const isActive = (path: string) => {
    if (path === '/dashboard' && location.pathname === '/') return true;
    return location.pathname === path;
  };

  const isJobsActive = () => {
    return location.pathname === '/jobs' || location.pathname === '/post-job';
  };

  const isCommunityActive = () => {
    return location.pathname === '/members' || location.pathname === '/profile';
  };

  const handleNavClick = () => {
    setMobileMenuOpen(false);
  };

  return (
    <nav className="bg-card border-b px-3 sm:px-6 py-4">
      <div className="max-w-7xl mx-auto flex items-center justify-between">
        <div className="flex items-center space-x-2">
          <Link to="/" className="flex items-center space-x-2">
            <img 
              src="/lovable-uploads/9e84e7bc-7528-482c-948d-bfbf0da4268d.png" 
              alt="Lex Nova Guild" 
              className="h-8"
            />
          </Link>
        </div>
        
        {/* Desktop Navigation */}
        <div className="hidden md:flex items-center space-x-1">
          <Link to="/dashboard">
            <Button 
              variant={isActive('/dashboard') ? "default" : "ghost"}
              size="sm"
            >
              Dashboard
            </Button>
          </Link>
          
          <JobsDropdown isActive={isJobsActive()} />
          <CommunityDropdown isActive={isCommunityActive()} />
          
          <Link to="/matters">
            <Button 
              variant={isActive('/matters') ? "default" : "ghost"}
              size="sm"
              className="flex items-center gap-1"
            >
              <FolderOpen className="h-4 w-4" />
              Matters
            </Button>
          </Link>
          
          <Link to="/messages">
            <Button 
              variant={isActive('/messages') ? "default" : "ghost"}
              size="sm"
              className="flex items-center gap-1"
            >
              <MessageSquare className="h-4 w-4" />
              Messages
            </Button>
          </Link>

          <Link to="/emails">
            <Button 
              variant={isActive('/emails') ? "default" : "ghost"}
              size="sm"
              className="flex items-center gap-1"
            >
              <Mail className="h-4 w-4" />
              Emails
            </Button>
          </Link>
        </div>
        
        {/* Right side - Notifications and User Menu */}
        <div className="hidden md:flex items-center space-x-3">
          <NotificationBell />
          <UserMenu />
        </div>
        
        {/* Mobile Navigation Button */}
        <div className="md:hidden flex items-center space-x-2">
          <NotificationBell />
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </Button>
        </div>
      </div>
      
      {/* Mobile Menu */}
      {mobileMenuOpen && (
        <div className="md:hidden mt-4 pb-4 border-t">
          <div className="flex flex-col space-y-2 pt-4">
            <Link to="/dashboard" onClick={handleNavClick}>
              <Button 
                variant={isActive('/dashboard') ? "default" : "ghost"}
                size="sm"
                className="w-full justify-start"
              >
                Dashboard
              </Button>
            </Link>
            
            <Link to="/jobs" onClick={handleNavClick}>
              <Button 
                variant={isActive('/jobs') ? "default" : "ghost"}
                size="sm"
                className="w-full justify-start"
              >
                Browse Jobs
              </Button>
            </Link>
            
            <Link to="/post-job" onClick={handleNavClick}>
              <Button 
                variant={isActive('/post-job') ? "default" : "ghost"}
                size="sm"
                className="w-full justify-start"
              >
                Post Job
              </Button>
            </Link>
            
            <Link to="/members" onClick={handleNavClick}>
              <Button 
                variant={isActive('/members') ? "default" : "ghost"}
                size="sm"
                className="w-full justify-start"
              >
                Members
              </Button>
            </Link>
            
            <Link to="/profile" onClick={handleNavClick}>
              <Button 
                variant={isActive('/profile') ? "default" : "ghost"}
                size="sm"
                className="w-full justify-start"
              >
                My Profile
              </Button>
            </Link>
            
            <Link to="/matters" onClick={handleNavClick}>
              <Button 
                variant={isActive('/matters') ? "default" : "ghost"}
                size="sm"
                className="w-full justify-start"
              >
                Matters
              </Button>
            </Link>
            
            <Link to="/messages" onClick={handleNavClick}>
              <Button 
                variant={isActive('/messages') ? "default" : "ghost"}
                size="sm"
                className="w-full justify-start"
              >
                Messages
              </Button>
            </Link>

            <Link to="/emails" onClick={handleNavClick}>
              <Button 
                variant={isActive('/emails') ? "default" : "ghost"}
                size="sm"
                className="w-full justify-start"
              >
                Emails
              </Button>
            </Link>
            
            <Link to="/account-settings" onClick={handleNavClick}>
              <Button 
                variant={isActive('/account-settings') ? "default" : "ghost"}
                size="sm"
                className="w-full justify-start"
              >
                Account Settings
              </Button>
            </Link>
          </div>
        </div>
      )}
    </nav>
  );
};

export default Navigation;