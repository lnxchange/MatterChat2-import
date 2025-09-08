import { useState, useCallback } from "react";
import { JobSearchCriteria, JobStatus } from "@/types/domains";

export function useJobFilters(initialCriteria: JobSearchCriteria = {}) {
  const [criteria, setCriteria] = useState<JobSearchCriteria>({
    limit: 20,
    offset: 0,
    sort_by: "posted_date",
    sort_order: "desc",
    status: ["posted"],
    ...initialCriteria
  });

  const updateCriteria = useCallback((updates: Partial<JobSearchCriteria>) => {
    setCriteria(prev => ({
      ...prev,
      ...updates,
      offset: 0 // Reset pagination when filters change
    }));
  }, []);

  const resetFilters = useCallback(() => {
    setCriteria({
      limit: 20,
      offset: 0,
      sort_by: "posted_date",
      sort_order: "desc",
      status: ["posted"]
    });
  }, []);

  const setSearch = useCallback((query: string) => {
    updateCriteria({ query });
  }, [updateCriteria]);

  const setPracticeArea = useCallback((practice_area: string) => {
    updateCriteria({ practice_area: practice_area === "all" ? undefined : practice_area });
  }, [updateCriteria]);

  const setUrgencyLevel = useCallback((urgency: string) => {
    updateCriteria({ 
      urgency_level: urgency === "all" ? undefined : [urgency as "urgent" | "high" | "medium" | "low"]
    });
  }, [updateCriteria]);

  const setStatus = useCallback((additionalStatuses: JobStatus[]) => {
    const allStatuses: JobStatus[] = ["posted", ...additionalStatuses];
    updateCriteria({ status: allStatuses });
  }, [updateCriteria]);

  const setBudgetRange = useCallback((min?: number, max?: number) => {
    updateCriteria({ budget_min: min, budget_max: max });
  }, [updateCriteria]);

  const setSorting = useCallback((sort_by: "posted_date" | "deadline" | "budget" | "urgency", sort_order: "asc" | "desc" = "desc") => {
    updateCriteria({ sort_by, sort_order });
  }, [updateCriteria]);

  const loadMore = useCallback(() => {
    setCriteria(prev => ({
      ...prev,
      offset: (prev.offset || 0) + (prev.limit || 20)
    }));
  }, []);

  return {
    criteria,
    updateCriteria,
    resetFilters,
    setSearch,
    setPracticeArea,
    setUrgencyLevel,
    setStatus,
    setBudgetRange,
    setSorting,
    loadMore
  };
}