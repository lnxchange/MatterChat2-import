import { useState, useEffect, useCallback, useMemo } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { JobsHeaderBar } from "@/components/jobs/JobsHeaderBar";
import { JobsList } from "@/components/jobs/JobsList";
import { ActiveNegotiationsSection } from "@/components/dashboard/ActiveNegotiationsSection";
import { DiagnosticsBanner } from "@/shared/ui/atoms/DiagnosticsBanner";
import { runSupabaseDiagnostics } from "@/shared/services/diagnostics";
import { withNetworkBackoff } from "@/shared/lib/withNetworkBackoff";
import { JobQueries } from "@/lib/api/queries/job";
import { useToast } from "@/hooks/use-toast";
import { useDebounce } from "@/hooks/useDebounce";
import type { JobStatus, UrgencyLevel } from "@/types/domains/job.types";

const Jobs = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [searchParams] = useSearchParams();
  
  const [jobs, setJobs] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [diag, setDiag] = useState<any>(null);

  // Filter states
  const [search, setSearch] = useState("");
  const [practiceArea, setPracticeArea] = useState("");
  const [urgencyLevel, setUrgencyLevel] = useState<UrgencyLevel[]>([]);
  const [status, setStatus] = useState<JobStatus[]>([]);

  const debouncedSearch = useDebounce(search, 300);
  const isNegotiationsView = searchParams.get('view') === 'negotiations';

  // Stabilize criteria object with useMemo to prevent unnecessary re-renders
  const finalCriteria = useMemo(() => {
    const criteria = {
      search: debouncedSearch,
      practice_area: practiceArea || undefined,
      urgency_level: urgencyLevel.length > 0 ? urgencyLevel : undefined,
      status: status.length > 0 ? (['posted' as JobStatus, ...status]) : (['posted'] as JobStatus[]),
      limit: 50
    };

    return Object.fromEntries(
      Object.entries(criteria).filter(([_, value]) => value !== undefined && value !== "")
    );
  }, [debouncedSearch, practiceArea, urgencyLevel, status]);

  const resetFilters = () => {
    setSearch("");
    setPracticeArea("");
    setUrgencyLevel([]);
    setStatus([]);
  };

  const loadJobs = useCallback(async () => {
    if (!user) return;
    
    try {
      setLoading(true);
      setDiag(null); // Clear any previous diagnostics
      
      const result = await withNetworkBackoff(() => JobQueries.getJobs(finalCriteria));
      
      // Batch state updates to prevent flickering
      setJobs(result.data as any);
    } catch (error: unknown) {
      console.error('Jobs Fetch/network error', error);
      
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
  }, [user, finalCriteria, toast]);

  useEffect(() => {
    loadJobs();
  }, [loadJobs]);

  useEffect(() => {
    if (isNegotiationsView) {
      document.title = 'Active Negotiations | Jobs';
    } else {
      document.title = 'Browse Legal Opportunities | Jobs';
    }
  }, [isNegotiationsView]);

  const handleStatusChange = useCallback((status: JobStatus, checked: boolean) => {
    setStatus(prev => {
      const currentAdditional = prev.filter(s => s !== "posted" as JobStatus);
      
      if (checked) {
        return [...currentAdditional, status] as JobStatus[];
      } else {
        return currentAdditional.filter(s => s !== status) as JobStatus[];
      }
    });
  }, []);

  const handleSortChange = (sortBy: string, sortOrder: "asc" | "desc") => {
    // Implementation would go here when backend supports it
    console.log("Sort changed:", { sortBy, sortOrder });
  };

  const handleJobClick = (jobId: string) => {
    navigate(`/jobs/${jobId}`);
  };

  // Memoize utility functions to prevent unnecessary re-renders
  const getUrgencyColor = useCallback((urgency: string) => {
    switch (urgency) {
      case 'urgent': return 'destructive';
      case 'high': return 'secondary';
      case 'medium': return 'outline';
      default: return 'outline';
    }
  }, []);

  const getConfidentialityColor = useCallback((level: string) => {
    switch (level) {
      case 'strict': return 'destructive';
      case 'high': return 'secondary';
      case 'medium': return 'outline';
      default: return 'outline';
    }
  }, []);

  const formatPaymentInfo = useCallback((job: any) => {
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
  }, []);

  const practiceAreas = [...new Set(jobs.map(job => job.practice_area_required))];

  if (!user) return null;

  if (isNegotiationsView) {
    return (
      <div className="min-h-screen bg-background">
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
          criteria={finalCriteria}
          onSearch={setSearch}
          onPracticeAreaChange={setPracticeArea}
          onUrgencyChange={(urgency: string) => {
            setUrgencyLevel(prev => {
              if (prev.includes(urgency as UrgencyLevel)) {
                return prev.filter(u => u !== urgency);
              } else {
                return [...prev, urgency as UrgencyLevel];
              }
            });
          }}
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
            jobs={jobs as any}
            loading={loading}
            onJobClick={handleJobClick}
          />
        </main>
      </div>
    </div>
  );
};

export default Jobs;