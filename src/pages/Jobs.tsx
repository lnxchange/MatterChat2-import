
import { useEffect, useState } from "react";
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
import { Job } from "@/types/domains";
import { useToast } from "@/hooks/use-toast";
import { withNetworkBackoff } from '@/shared/lib/withNetworkBackoff';
import { runSupabaseDiagnostics, type DiagnosticsReport } from '@/shared/services/diagnostics';
import { DiagnosticsBanner } from '@/shared/ui/atoms/DiagnosticsBanner';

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

  useEffect(() => {
    if (!user) {
      navigate("/auth");
      return;
    }
    loadJobs();
  }, [user, navigate]);

  useEffect(() => {
    loadJobs();
  }, [criteria]);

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
      
      const result = await withNetworkBackoff(() => JobQueries.getJobs(criteria));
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

  const handleStatusChange = (status: "in_progress" | "completed" | "cancelled", checked: boolean) => {
    const currentAdditional = criteria.status?.filter(s => s !== "posted") || [];
    
    if (checked) {
      setStatus([...currentAdditional, status]);
    } else {
      setStatus(currentAdditional.filter(s => s !== status));
    }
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

      <div className="max-w-7xl mx-auto px-3 sm:px-6 py-8">
        {/* Diagnostics Banner */}
        {diag && (
          <DiagnosticsBanner 
            report={diag} 
            onRunDiagnostics={async () => setDiag(await runSupabaseDiagnostics())} 
            onDismiss={() => setDiag(null)}
            onRetry={loadJobs}
          />
        )}

        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold mb-2">Browse Legal Opportunities</h1>
          <p className="text-muted-foreground">Discover jobs matching your expertise and practice areas</p>
        </div>

        {/* Filters */}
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

        {/* Results */}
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
                  <CardHeader>
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <CardTitle className="text-lg mb-2">{job.job_title}</CardTitle>
                        {(job as any).poster && (
                          <div className="flex items-center gap-2 mb-3">
                            <Avatar className="h-6 w-6">
                              <AvatarImage src={(job as any).poster.profile_picture} />
                              <AvatarFallback className="text-xs">
                                {(job as any).poster.first_name?.[0]}{(job as any).poster.last_name?.[0]}
                              </AvatarFallback>
                            </Avatar>
                            <span className="text-sm text-muted-foreground">
                              Posted by {(job as any).poster.first_name} {(job as any).poster.last_name}
                              {(job as any).poster.practice_name && ` • ${(job as any).poster.practice_name}`}
                            </span>
                            <Link 
                              to={`/members/${job.posted_by}`} 
                              className="text-xs text-primary hover:underline"
                              onClick={(e) => e.stopPropagation()}
                            >
                              View profile
                            </Link>
                          </div>
                        )}
                        <CardDescription className="text-base mb-3">
                          {job.job_description.length > 200 
                            ? `${job.job_description.substring(0, 200)}...` 
                            : job.job_description}
                        </CardDescription>
                      </div>
                      <div className="flex flex-col space-y-2 ml-4">
                        <Badge variant={getUrgencyColor(job.urgency_level)}>
                          {job.urgency_level}
                        </Badge>
                        <Badge variant={getConfidentialityColor(job.confidentiality_level)}>
                          {job.confidentiality_level} confidentiality
                        </Badge>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-4">
                      {/* Practice Area and Complexity */}
                      <div className="flex items-center space-x-4 text-sm">
                        <Badge variant="outline">{job.practice_area_required}</Badge>
                        <Badge variant="outline">{job.matter_complexity} complexity</Badge>
                      </div>

                      {/* Job Details */}
                      <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-4 text-sm">
                        {formatPaymentInfo(job) && (
                          <div className="flex items-center">
                            <DollarSign className="h-4 w-4 mr-2 text-muted-foreground" />
                            <span>{formatPaymentInfo(job)}</span>
                          </div>
                        )}
                        
                        {job.estimated_hours && (
                          <div className="flex items-center">
                            <Clock className="h-4 w-4 mr-2 text-muted-foreground" />
                            <span>{job.estimated_hours} hours estimated</span>
                          </div>
                        )}
                        
                        {job.location_requirements && (
                          <div className="flex items-center">
                            <MapPin className="h-4 w-4 mr-2 text-muted-foreground" />
                            <span>{job.location_requirements}</span>
                          </div>
                        )}
                        
                        <div className="flex items-center">
                          <Clock className="h-4 w-4 mr-2 text-muted-foreground" />
                          <span>
                            Posted {new Date(job.posted_date).toLocaleDateString()}
                          </span>
                        </div>
                      </div>

                      {/* Actions */}
                      <div className="flex items-center justify-between pt-4 border-t">
                        <div className="text-sm text-muted-foreground">
                          Click to view full details and submit a proposal
                        </div>
                        <Button onClick={(e) => {
                          e.stopPropagation();
                          navigate(`/jobs/${job.id}`);
                        }}>
                          View & Apply
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default Jobs;
