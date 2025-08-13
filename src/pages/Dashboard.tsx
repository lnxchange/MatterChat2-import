import { useAuth } from "@/contexts/AuthContext";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Link } from "react-router-dom";
import { Plus } from "lucide-react";
import Navigation from "@/components/Navigation";
import { useMyJobs, useMyProposals, useRecentJobs } from "@/hooks/useDashboard";
import MyPostedJobs from "@/components/dashboard/MyPostedJobs";
import MyProposals from "@/components/dashboard/MyProposals";
import QuickStats from "@/components/dashboard/QuickStats";
import RecentOpportunities from "@/components/dashboard/RecentOpportunities";

const Dashboard = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!user) {
      navigate("/auth");
    }
  }, [user, navigate]);

  const { data: myJobs, isLoading: isLoadingMyJobs } = useMyJobs(user?.id);
  const { data: myProposals, isLoading: isLoadingMyProposals } = useMyProposals(user?.id);
  const { data: recentJobs, isLoading: isLoadingRecentJobs } = useRecentJobs(user?.id);

  const isLoading = isLoadingMyJobs || isLoadingMyProposals || isLoadingRecentJobs;

  if (!user) return null;

  return (
    <div className="min-h-screen bg-background">
      <Navigation />

      <div className="max-w-7xl mx-auto px-6 py-8">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-3xl font-bold">Dashboard</h1>
            <p className="text-muted-foreground">Welcome back to your professional legal community</p>
          </div>
          <Link to="/post-job">
            <Button>
              <Plus className="h-4 w-4 mr-2" />
              Post New Job
            </Button>
          </Link>
        </div>

        {isLoading ? (
          <div className="text-center py-12">
            <p className="text-muted-foreground">Loading your dashboard...</p>
          </div>
        ) : (
          <div className="grid lg:grid-cols-3 gap-8">
            <div className="lg:col-span-2 space-y-8">
              <MyPostedJobs jobs={myJobs || []} />
              <MyProposals proposals={myProposals || []} />
            </div>

            <div className="space-y-6">
              <QuickStats jobs={myJobs || []} proposals={myProposals || []} />
              <RecentOpportunities jobs={recentJobs || []} />
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default Dashboard;