import React, { useState, useMemo } from "react";
import { useUserMatters } from "@/hooks/queries/useMatters";
import { useAuth } from "@/contexts/AuthContext";
import { MattersToolbar } from "./MattersToolbar";
import { MattersList } from "./MattersList";

interface Matter {
  id: string;
  job_id: string;
  status: string;
  start_date: string;
  jobs: {
    id: string;
    job_title: string;
    job_description: string;
    payment_type?: string;
    hourly_rate?: number;
    fixed_budget?: number;
  };
}

interface MyMattersSectionProps {
  className?: string;
}

export function MyMattersSection({ className }: MyMattersSectionProps) {
  const { user } = useAuth();
  const { data: matters = [], isLoading, refetch } = useUserMatters(user?.id);
  const [sortBy, setSortBy] = useState('start_date');
  const [filterBy, setFilterBy] = useState('all');

  const filteredAndSortedMatters = useMemo(() => {
    let filtered = [...matters];
    
    // Apply filters
    if (filterBy !== 'all') {
      filtered = filtered.filter(m => m.status === filterBy);
    }
    
    // Apply sorting
    filtered.sort((a, b) => {
      switch (sortBy) {
        case 'start_date':
          return new Date(b.start_date).getTime() - new Date(a.start_date).getTime();
        case 'title':
          return a.jobs.job_title.localeCompare(b.jobs.job_title);
        case 'status':
          return a.status.localeCompare(b.status);
        default:
          return 0;
      }
    });
    
    return filtered;
  }, [matters, filterBy, sortBy]);

  return (
    <div className={className}>
      <div className="space-y-0">
        <MattersToolbar
          sortBy={sortBy}
          onSortChange={setSortBy}
          filterBy={filterBy}
          onFilterChange={setFilterBy}
          onRefresh={refetch}
          count={filteredAndSortedMatters.length}
        />
        <MattersList 
          matters={filteredAndSortedMatters}
          loading={isLoading}
        />
      </div>
    </div>
  );
}