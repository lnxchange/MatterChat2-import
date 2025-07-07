import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Link } from "react-router-dom";
import { Users, FileText, Shield, DollarSign, MessageSquare } from "lucide-react";

const Index = () => {
  const { user } = useAuth();

  return (
    <div className="min-h-screen bg-background">
      {/* Navigation */}
      <nav className="bg-card border-b px-6 py-4">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <img 
              src="/lovable-uploads/9e84e7bc-7528-482c-948d-bfbf0da4268d.png" 
              alt="Lex Nova Guild" 
              className="h-8"
            />
          </div>
          <div className="flex items-center space-x-4">
            {user ? (
              <>
                <Link to="/dashboard">
                  <Button variant="ghost">Dashboard</Button>
                </Link>
                <Link to="/jobs">
                  <Button variant="ghost">Browse Jobs</Button>
                </Link>
                <Link to="/members">
                  <Button variant="ghost">Members</Button>
                </Link>
                <Link to="/messages">
                  <Button variant="ghost">Messages</Button>
                </Link>
                <Link to="/profile">
                  <Button variant="outline">Profile</Button>
                </Link>
              </>
            ) : (
              <Link to="/auth">
                <Button>Sign In</Button>
              </Link>
            )}
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="py-20 px-6">
        <div className="max-w-7xl mx-auto text-center">
          <h1 className="text-5xl font-bold mb-6 text-foreground">
            Professional Legal Collaboration Platform
          </h1>
          <p className="text-xl text-muted-foreground mb-8 max-w-3xl mx-auto">
            Connect with vetted Australian legal practitioners for overflow work, specialized expertise, and collaborative opportunities. Streamline your practice with secure, professional partnerships.
          </p>
          <div className="flex justify-center space-x-4">
            {user ? (
              <Link to="/dashboard">
                <Button size="lg">Go to Dashboard</Button>
              </Link>
            ) : (
              <>
                <Link to="/auth">
                  <Button size="lg">Join the Guild</Button>
                </Link>
                <Link to="/jobs">
                  <Button variant="outline" size="lg">Browse Opportunities</Button>
                </Link>
              </>
            )}
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="py-16 px-6 bg-card">
        <div className="max-w-7xl mx-auto">
          <h2 className="text-3xl font-bold text-center mb-12">How It Works</h2>
          <div className="grid md:grid-cols-3 gap-8">
            <Card>
              <CardHeader>
                <FileText className="h-12 w-12 text-primary mb-4" />
                <CardTitle>Post & Discover</CardTitle>
                <CardDescription>
                  Post detailed job briefs with confidentiality controls or discover opportunities matching your expertise.
                </CardDescription>
              </CardHeader>
            </Card>
            <Card>
              <CardHeader>
                <MessageSquare className="h-12 w-12 text-primary mb-4" />
                <CardTitle>Propose & Negotiate</CardTitle>
                <CardDescription>
                  Submit competitive proposals with pricing and timelines, then negotiate terms through secure messaging.
                </CardDescription>
              </CardHeader>
            </Card>
            <Card>
              <CardHeader>
                <DollarSign className="h-12 w-12 text-primary mb-4" />
                <CardTitle>Secure Payments</CardTitle>
                <CardDescription>
                  Process payments with automated fee splitting and milestone-based releases for all parties.
                </CardDescription>
              </CardHeader>
            </Card>
          </div>
        </div>
      </section>

      {/* Benefits Section */}
      <section className="py-16 px-6">
        <div className="max-w-7xl mx-auto">
          <h2 className="text-3xl font-bold text-center mb-12">Why Choose Lex Nova Guild</h2>
          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
            <div className="text-center">
              <Shield className="h-16 w-16 text-primary mx-auto mb-4" />
              <h3 className="text-xl font-semibold mb-2">Vetted Professionals</h3>
              <p className="text-muted-foreground">All members are verified Australian legal practitioners with professional indemnity insurance.</p>
            </div>
            <div className="text-center">
              <Users className="h-16 w-16 text-primary mx-auto mb-4" />
              <h3 className="text-xl font-semibold mb-2">Collaborative Network</h3>
              <p className="text-muted-foreground">Build lasting professional relationships and expand your practice capabilities.</p>
            </div>
            <div className="text-center">
              <FileText className="h-16 w-16 text-primary mx-auto mb-4" />
              <h3 className="text-xl font-semibold mb-2">Secure Documentation</h3>
              <p className="text-muted-foreground">Encrypted document sharing with comprehensive access controls and audit trails.</p>
            </div>
            <div className="text-center">
              <DollarSign className="h-16 w-16 text-primary mx-auto mb-4" />
              <h3 className="text-xl font-semibold mb-2">Transparent Pricing</h3>
              <p className="text-muted-foreground">Clear fee structures with automated payment processing and transparent commission handling.</p>
            </div>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-16 px-6 bg-card">
        <div className="max-w-4xl mx-auto text-center">
          <h2 className="text-3xl font-bold mb-6">Ready to Expand Your Practice?</h2>
          <p className="text-xl text-muted-foreground mb-8">
            Join hundreds of Australian legal professionals collaborating on the Lex Nova Guild platform.
          </p>
          {!user && (
            <Link to="/auth">
              <Button size="lg">Get Started Today</Button>
            </Link>
          )}
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-foreground text-background py-8 px-6">
        <div className="max-w-7xl mx-auto text-center">
          <div className="flex items-center justify-center space-x-2 mb-4">
            <img 
              src="/lovable-uploads/9e84e7bc-7528-482c-948d-bfbf0da4268d.png" 
              alt="Lex Nova Guild" 
              className="h-5 invert"
            />
          </div>
          <p className="text-sm opacity-80">
            Professional legal collaboration platform for Australian practitioners
          </p>
        </div>
      </footer>
    </div>
  );
};

export default Index;
