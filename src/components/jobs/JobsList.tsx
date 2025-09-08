import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { JobRow } from "./JobRow";
import { Job, JobWithPoster } from "@/types/domains";

interface JobsListProps {
  jobs: JobWithPoster[];
  loading: boolean;
  onJobClick: (jobId: string) => void;
}

function JobRowSkeleton() {
  return (
    <div className="p-6 border-b border-border space-y-3">
      <div className="flex items-start justify-between gap-4">
        <div className="flex-1 space-y-2">
          <Skeleton className="h-6 w-3/4" />
          <div className="flex items-center gap-2">
            <Skeleton className="h-5 w-5 rounded-full" />
            <Skeleton className="h-4 w-48" />
            <Skeleton className="h-3 w-16" />
          </div>
        </div>
        <div className="flex gap-2">
          <Skeleton className="h-5 w-12" />
          <Skeleton className="h-5 w-12" />
          <Skeleton className="h-8 w-20" />
        </div>
      </div>
      <Skeleton className="h-4 w-full" />
      <Skeleton className="h-4 w-5/6" />
      <div className="flex gap-2">
        <Skeleton className="h-5 w-20" />
        <Skeleton className="h-5 w-24" />
      </div>
      <div className="flex items-center justify-between">
        <div className="flex gap-6">
          <Skeleton className="h-4 w-16" />
          <Skeleton className="h-4 w-20" />
          <Skeleton className="h-4 w-24" />
        </div>
        <Skeleton className="h-3 w-20" />
      </div>
    </div>
  );
}

function EmptyState() {
  return (
    <div className="flex flex-col items-center justify-center py-16 px-6 text-center">
      <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center mb-4">
        <svg 
          className="w-8 h-8 text-muted-foreground" 
          fill="none" 
          stroke="currentColor" 
          viewBox="0 0 24 24"
        >
          <path 
            strokeLinecap="round" 
            strokeLinejoin="round" 
            strokeWidth={1.5} 
            d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" 
          />
        </svg>
      </div>
      <h3 className="text-lg font-semibold mb-2">No opportunities found</h3>
      <p className="text-muted-foreground mb-6 max-w-md">
        We couldn't find any jobs matching your current search and filter criteria. 
        Try adjusting your filters or search terms.
      </p>
      <div className="flex flex-col sm:flex-row gap-3">
        <Button variant="outline" onClick={() => window.location.reload()}>
          Reset All Filters
        </Button>
        <Link to="/post-job">
          <Button>Post Your First Job</Button>
        </Link>
      </div>
    </div>
  );
}

export function JobsList({ jobs, loading, onJobClick }: JobsListProps) {
  if (loading) {
    return (
      <section className="bg-card border border-border rounded-lg overflow-hidden">
        <div className="divide-y divide-border">
          {Array.from({ length: 5 }).map((_, index) => (
            <JobRowSkeleton key={index} />
          ))}
        </div>
      </section>
    );
  }

  if (jobs.length === 0) {
    return <EmptyState />;
  }

  return (
    <section 
      className="bg-card border border-border rounded-lg overflow-hidden"
      role="region"
      aria-label="Job opportunities list"
    >
      <div className="divide-y divide-border">
        {jobs.map((job) => (
          <JobRow
            key={job.id}
            job={{
              ...job,
              poster: {
                ...job.poster,
                profile_picture: null
              }
            }}
            onClick={() => onJobClick(job.id)}
          />
        ))}
      </div>
      
      {/* Load More placeholder for future pagination */}
      {jobs.length >= 20 && (
        <div className="p-6 border-t border-border text-center">
          <Button variant="outline" disabled>
            Load More (Coming Soon)
          </Button>
        </div>
      )}
    </section>
  );
}