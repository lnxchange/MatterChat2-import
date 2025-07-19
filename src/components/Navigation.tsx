import { Link, useLocation } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/AuthContext";
import { Menu, X } from "lucide-react";
import { useState } from "react";
import NotificationBell from "./NotificationBell";

const Navigation = () => {
  const { signOut } = useAuth();
  const location = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  
  const isActive = (path: string) => {
    if (path === '/dashboard' && location.pathname === '/') return true;
    return location.pathname === path;
  };

  const navItems = [
    { path: '/dashboard', label: 'Dashboard' },
    { path: '/jobs', label: 'Browse Jobs' },
    { path: '/post-job', label: 'Post Job' },
    { path: '/matters', label: 'Matters' },
    { path: '/members', label: 'Members' },
    { path: '/messages', label: 'Messages' },
    { path: '/account-settings', label: 'Settings' },
  ];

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
        <div className="hidden md:flex items-center space-x-4">
          {navItems.map((item) => (
            <Link key={item.path} to={item.path}>
              <Button 
                variant={isActive(item.path) ? "default" : "ghost"}
                size="sm"
              >
                {item.label}
              </Button>
            </Link>
          ))}
          <NotificationBell />
          <Button variant="outline" onClick={signOut}>
            Sign Out
          </Button>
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
            {navItems.map((item) => (
              <Link key={item.path} to={item.path} onClick={handleNavClick}>
                <Button 
                  variant={isActive(item.path) ? "default" : "ghost"}
                  size="sm"
                  className="w-full justify-start"
                >
                  {item.label}
                </Button>
              </Link>
            ))}
            <Button variant="outline" onClick={signOut} className="w-full justify-start mt-4">
              Sign Out
            </Button>
          </div>
        </div>
      )}
    </nav>
  );
};

export default Navigation;