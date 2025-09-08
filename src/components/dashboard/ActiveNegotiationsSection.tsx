import { useState, useEffect, useMemo, useCallback } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { DashboardQueries, CombinedActiveNegotiation } from "@/lib/api/queries/job/dashboardQueries";
import { useToast } from "@/hooks/use-toast";
import { NegotiationsToolbar } from "./NegotiationsToolbar";
import { NegotiationsList } from "./NegotiationsList";

export const ActiveNegotiationsSection = ({ refreshToken }: { refreshToken?: number }) => {
  const { user } = useAuth();
  const { toast } = useToast();
  const [negotiations, setNegotiations] = useState<CombinedActiveNegotiation[]>([]);
  const [loading, setLoading] = useState(true);
  const [sortBy, setSortBy] = useState('updated');
  const [filterBy, setFilterBy] = useState('all');

  const loadActiveNegotiations = useCallback(async () => {
    if (!user) return;
    try {
      setLoading(true);
      const data = await DashboardQueries.getActiveNegotiationsCombined(user!.id, 20);
      setNegotiations(data);
    } catch (error) {
      console.error('Error loading active negotiations:', error);
      toast({
        title: "Error",
        description: "Failed to load active negotiations.",
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  }, [user, toast]);

  useEffect(() => {
    if (user) {
      loadActiveNegotiations();
    }
  }, [user, refreshToken, loadActiveNegotiations]);

  const filteredAndSortedNegotiations = useMemo(() => {
    let filtered = [...negotiations];
    
    // Apply filters
    if (filterBy === 'poster') {
      filtered = filtered.filter(n => n.actor === 'poster');
    } else if (filterBy === 'respondent') {
      filtered = filtered.filter(n => n.actor === 'respondent');
    } else if (filterBy === 'my_turn') {
      filtered = filtered.filter(n => n.actor === 'poster');
    }
    
    // Apply sorting
    filtered.sort((a, b) => {
      switch (sortBy) {
        case 'updated':
          return new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime();
        case 'created':
          return new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime();
        case 'round':
          return b.negotiation_round - a.negotiation_round;
        case 'title':
          return a.job.job_title.localeCompare(b.job.job_title);
        default:
          return 0;
      }
    });
    
    return filtered;
  }, [negotiations, filterBy, sortBy]);

  return (
    <div className="space-y-0">
      <NegotiationsToolbar
        sortBy={sortBy}
        onSortChange={setSortBy}
        filterBy={filterBy}
        onFilterChange={setFilterBy}
        onRefresh={loadActiveNegotiations}
        count={filteredAndSortedNegotiations.length}
      />
      <NegotiationsList 
        negotiations={filteredAndSortedNegotiations}
        loading={loading}
      />
    </div>
  );
};