
import { useEffect, useState, useMemo } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useNavigate, useLocation } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Link } from "react-router-dom";
import { Search, Filter, MapPin, Clock, DollarSign } from "lucide-react";
import Navigation from "@/components/Navigation";
import { ActiveNegotiationsSection } from "@/components/dashboard/ActiveNegotiationsSection";
import { useJobFilters } from "@/hooks/useJobFilters";
import { JobQueries } from "@/lib/api/queries/jobQueries";
import { Job, JobStatus } from "@/types/domains";
import { useToast } from "@/hooks/use-toast";
import { withNetworkBackoff } from '@/shared/lib/withNetworkBackoff';
import { runSupabaseDiagnostics, type DiagnosticsReport } from '@/shared/services/diagnostics';
import { DiagnosticsBanner } from '@/shared/ui/atoms/DiagnosticsBanner';

// New streamlined components
import { JobsHeaderBar } from "@/components/jobs/JobsHeaderBar";
import { JobsList } from "@/components/jobs/JobsList";

const Jobs = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [jobs, setJobs] = useState<Job[]>([]);
  const [loading, setLoading] = useState(true);
  const [diag, setDiag] = useState<DiagnosticsReport | null>(null);
  
  const {
    criteria,
    setSearch,
    setPracticeArea,
    setUrgencyLevel,
    setStatus,
    resetFilters
  } = useJobFilters();

  const location = useLocation();
  const isNegotiationsView = new URLSearchParams(location.search).get('filter') === 'negotiations';

  // Memoize criteria with exclude filter to prevent infinite re-renders
  const finalCriteria = useMemo(() => ({
    ...criteria,
    exclude_posted_by: user?.id
  }), [criteria, user?.id]);

  useEffect(() => {
    if (user) {
      loadJobs();
    }
  }, [user]);

  useEffect(() => {
    loadJobs();
  }, [finalCriteria]);

  useEffect(() => {
    if (isNegotiationsView) {
      document.title = 'Active Negotiations | Jobs';
    } else {
      document.title = 'Browse Legal Opportunities | Jobs';
    }
  }, [isNegotiationsView]);

  const loadJobs = async () => {
    try {
      setLoading(true);
      setDiag(null); // Clear any previous diagnostics
      
      const result = await withNetworkBackoff(() => JobQueries.getJobs(finalCriteria));
      setJobs(result.data);
    } catch (error: any) {
      console.error('Jobs Fetch/network error', {
        code: error.code,
        status: (error as any).status,
        message: error.message
      });
      
      const report = await runSupabaseDiagnostics();
      setDiag(report);
      
      toast({
        title: "Error",
        description: "Failed to load jobs. Please check the diagnostics above.",
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };

  const handleStatusChange = (status: JobStatus, checked: boolean) => {
    const currentAdditional = criteria.status?.filter(s => s !== "posted") || [];
    
    if (checked) {
      setStatus([...currentAdditional, status]);
    } else {
      setStatus(currentAdditional.filter(s => s !== status));
    }
  };

  const handleSortChange = (sortBy: string, sortOrder: "asc" | "desc") => {
    // Implementation would go here when backend supports it
    console.log("Sort changed:", { sortBy, sortOrder });
  };

  const handleJobClick = (jobId: string) => {
    navigate(`/jobs/${jobId}`);
  };

  const getUrgencyColor = (urgency: string) => {
    switch (urgency) {
      case 'urgent': return 'destructive';
      case 'high': return 'secondary';
      case 'medium': return 'outline';
      default: return 'outline';
    }
  };

  const getConfidentialityColor = (level: string) => {
    switch (level) {
      case 'strict': return 'destructive';
      case 'high': return 'secondary';
      case 'medium': return 'outline';
      default: return 'outline';
    }
  };

  const formatPaymentInfo = (job: Job) => {
    if (job.payment_type === 'hourly' && job.hourly_rate) {
      return `$${job.hourly_rate.toLocaleString()}/hour`;
    }
    if (job.payment_type === 'fixed_price' && job.fixed_budget) {
      return `$${job.fixed_budget.toLocaleString()}`;
    }
    if (job.payment_type === 'open_to_offer') {
      return 'Open to offers';
    }
    return null;
  };

  const practiceAreas = [...new Set(jobs.map(job => job.practice_area_required))];

  if (!user) return null;

  if (isNegotiationsView) {
    return (
      <div className="min-h-screen bg-background">
        {/* Navigation */}
        <Navigation />
        <div className="max-w-7xl mx-auto px-3 sm:px-6 py-8">
          <div className="mb-8">
            <h1 className="text-3xl font-bold mb-2">Your Active Negotiations</h1>
            <p className="text-muted-foreground">Track and manage ongoing job negotiations</p>
          </div>
          <ActiveNegotiationsSection />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Navigation */}
      <Navigation />

      {/* NEW STREAMLINED DESIGN */}
      <div className="max-w-5xl mx-auto">
        {/* Diagnostics Banner */}
        {diag && (
          <div className="px-6 pt-6">
            <DiagnosticsBanner 
              report={diag} 
              onRunDiagnostics={async () => setDiag(await runSupabaseDiagnostics())} 
              onDismiss={() => setDiag(null)}
              onRetry={loadJobs}
            />
          </div>
        )}

        {/* Page Header */}
        <header className="px-6 pt-6 pb-4">
          <h1 className="text-3xl font-bold text-foreground mb-2">Browse Legal Opportunities</h1>
          <p className="text-muted-foreground">Discover jobs matching your expertise and practice areas</p>
        </header>

        {/* Sticky Header Bar with Search, Filters, and Sort */}
        <JobsHeaderBar
          criteria={criteria}
          onSearch={setSearch}
          onPracticeAreaChange={setPracticeArea}
          onUrgencyChange={setUrgencyLevel}
          onStatusChange={handleStatusChange}
          onSortChange={handleSortChange}
          onResetFilters={resetFilters}
          practiceAreas={practiceAreas}
          jobsCount={jobs.length}
          loading={loading}
        />

        {/* Jobs List */}
        <main className="px-6 pb-6">
          <JobsList
            jobs={jobs}
            loading={loading}
            onJobClick={handleJobClick}
          />
        </main>
      </div>

      {/* LEGACY CODE - COMMENTED OUT FOR NON-DESTRUCTIVE MIGRATION */}
      {/* 
      <div className="max-w-7xl mx-auto px-3 sm:px-6 py-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold mb-2">Browse Legal Opportunities</h1>
          <p className="text-muted-foreground">Discover jobs matching your expertise and practice areas</p>
        </div>

        <Card className="mb-8">
          <CardHeader>
            <CardTitle className="flex items-center">
              <Filter className="h-5 w-5 mr-2" />
              Search & Filter
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid md:grid-cols-3 gap-4 mb-6">
              <div className="relative">
                <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search jobs, descriptions, or practice areas..."
                  value={criteria.query || ""}
                  onChange={(e) => setSearch(e.target.value)}
                  className="pl-10"
                />
              </div>
              <Select value={criteria.practice_area || "all"} onValueChange={(value) => setPracticeArea(value)}>
                <SelectTrigger>
                  <SelectValue placeholder="Practice Area" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Practice Areas</SelectItem>
                  {practiceAreas.map(area => (
                    <SelectItem key={area} value={area}>{area}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={criteria.urgency_level?.[0] || "all"} onValueChange={(value) => setUrgencyLevel(value)}>
                <SelectTrigger>
                  <SelectValue placeholder="Urgency Level" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Urgency Levels</SelectItem>
                  <SelectItem value="low">Low</SelectItem>
                  <SelectItem value="medium">Medium</SelectItem>
                  <SelectItem value="high">High</SelectItem>
                  <SelectItem value="urgent">Urgent</SelectItem>
                </SelectContent>
              </Select>
            </div>
            
            <div className="border-t pt-4">
              <div className="flex items-center justify-between mb-3">
                <h4 className="text-sm font-medium">Job Status</h4>
                <Button 
                  variant="outline" 
                  size="sm" 
                  onClick={resetFilters}
                  className="text-xs"
                >
                  Reset Filters
                </Button>
              </div>
              <div className="flex flex-wrap gap-4">
                <div className="flex items-center space-x-2">
                  <Checkbox
                    id="in-progress"
                    checked={criteria.status?.includes("in_progress") || false}
                    onCheckedChange={(checked) => handleStatusChange("in_progress", !!checked)}
                  />
                  <label htmlFor="in-progress" className="text-sm text-muted-foreground">
                    In progress
                  </label>
                </div>
                <div className="flex items-center space-x-2">
                  <Checkbox
                    id="completed"
                    checked={criteria.status?.includes("completed") || false}
                    onCheckedChange={(checked) => handleStatusChange("completed", !!checked)}
                  />
                  <label htmlFor="completed" className="text-sm text-muted-foreground">
                    Completed
                  </label>
                </div>
                <div className="flex items-center space-x-2">
                  <Checkbox
                    id="cancelled"
                    checked={criteria.status?.includes("cancelled") || false}
                    onCheckedChange={(checked) => handleStatusChange("cancelled", !!checked)}
                  />
                  <label htmlFor="cancelled" className="text-sm text-muted-foreground">
                    Cancelled
                  </label>
                </div>
              </div>
              <p className="text-xs text-muted-foreground mt-2">
                Active jobs = Posted only. Select to include other statuses.
              </p>
            </div>
          </CardContent>
        </Card>

        <div className="flex items-center justify-between mb-6">
          <p className="text-muted-foreground">
            {jobs.length} opportunities found
          </p>
          <div className="flex items-center space-x-2">
            <Button variant="outline" size="sm">
              Sort by Date
            </Button>
            <Button variant="outline" size="sm">
              Sort by Budget
            </Button>
          </div>
        </div>

        {loading ? (
          <div className="text-center py-12">
            <p className="text-muted-foreground">Loading opportunities...</p>
          </div>
        ) : (
          <div className="grid gap-6">
            {jobs.length === 0 ? (
              <Card>
                <CardContent className="text-center py-12">
                  <p className="text-muted-foreground">No opportunities found matching your criteria.</p>
                  <Link to="/post-job" className="mt-4 inline-block">
                    <Button>Post Your First Job</Button>
                  </Link>
                </CardContent>
              </Card>
            ) : (
              jobs.map((job) => (
                <Card key={job.id} className="hover:shadow-lg transition-shadow cursor-pointer" onClick={() => navigate(`/jobs/${job.id}`)}>
                  ... all the legacy card code ...
                </Card>
              ))
            )}
          </div>
        )}
      </div>
      */}
    </div>
  );
};

export default Jobs;
