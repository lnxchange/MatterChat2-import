import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Briefcase, Users, FileText, Calendar } from "lucide-react";
import Navigation from "@/components/Navigation";
import { MatterQueries } from "@/lib/api/queries/matterQueries";
import { useToast } from "@/hooks/use-toast";

interface Matter {
  id: string;
  title: string;
  description: string;
  status: string;
  created_at: string;
  last_activity_at: string;
  jobs: {
    id: string;
    job_title: string;
    job_description: string;
    payment_type?: string;
    hourly_rate?: number;
    fixed_budget?: number;
  };
  matter_participants: Array<{
    id: string;
    role: string;
    profiles: {
      id: string;
      first_name: string;
      last_name: string;
    };
  }>;
}

const Matters = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [matters, setMatters] = useState<Matter[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) {
      navigate("/auth");
      return;
    }
    loadMatters();
  }, [user, navigate]);

  const loadMatters = async () => {
    try {
      setLoading(true);
      const result = await MatterQueries.getUserMatters(user!.id);
      setMatters(result);
    } catch (error) {
      console.error('Error loading matters:', error);
      toast({
        title: "Error",
        description: "Failed to load matters. Please try again.",
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };

  const getStatusVariant = (status: string) => {
    switch (status) {
      case 'active':
        return 'default';
      case 'completed':
        return 'secondary';
      case 'on_hold':
        return 'outline';
      default:
        return 'secondary';
    }
  };

  if (!user) return null;

  return (
    <div className="min-h-screen bg-background">
      <Navigation />
      
      <div className="max-w-6xl mx-auto px-3 sm:px-6 py-8">
        <div className="flex justify-between items-center mb-8">
          <div>
            <h1 className="text-3xl font-bold mb-2">Your Matters</h1>
            <p className="text-muted-foreground">
              Manage all your active legal matters and collaborations
            </p>
          </div>
        </div>

        {loading ? (
          <div className="text-center py-12">
            <p className="text-muted-foreground">Loading your matters...</p>
          </div>
        ) : matters.length === 0 ? (
          <Card>
            <CardContent className="text-center py-12">
              <Briefcase className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
              <h3 className="text-lg font-semibold mb-2">No Active Matters</h3>
              <p className="text-muted-foreground mb-4">
                You don't have any active matters at the moment.
              </p>
              <Button onClick={() => navigate('/jobs')}>
                Browse Available Jobs
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {matters.map((matter) => (
              <Card 
                key={matter.id} 
                className="cursor-pointer hover:shadow-lg transition-all duration-200 border-l-4 border-l-primary"
                onClick={() => navigate(`/matters/${matter.id}`)}
              >
                <CardHeader className="pb-3">
                  <div className="flex justify-between items-start">
                    <CardTitle className="text-lg">{matter.jobs.job_title}</CardTitle>
                    <Badge variant={getStatusVariant(matter.status)} className="text-xs">
                      {matter.status.replace('_', ' ')}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent>
                  <p className="text-sm text-muted-foreground mb-4 line-clamp-2">
                    {matter.description || matter.jobs.job_description}
                  </p>
                  
                  <div className="space-y-3">
                    <div className="flex items-center text-sm">
                      <Users className="h-4 w-4 mr-2 text-muted-foreground" />
                      <span className="text-muted-foreground">
                        {matter.matter_participants.length} participant{matter.matter_participants.length !== 1 ? 's' : ''}
                      </span>
                    </div>
                    
                    <div className="flex items-center text-sm">
                      <Calendar className="h-4 w-4 mr-2 text-muted-foreground" />
                      <span className="text-muted-foreground">
                        Last activity: {new Date(matter.last_activity_at).toLocaleDateString()}
                      </span>
                    </div>
                    
                    {matter.jobs.payment_type && (
                      <div className="flex items-center text-sm">
                        <span className="text-muted-foreground">
                          {matter.jobs.payment_type === 'hourly' && matter.jobs.hourly_rate 
                            ? `$${matter.jobs.hourly_rate}/hr`
                            : matter.jobs.payment_type === 'fixed_price' && matter.jobs.fixed_budget 
                            ? `$${matter.jobs.fixed_budget.toLocaleString()}`
                            : 'Open rate'}
                        </span>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default Matters;