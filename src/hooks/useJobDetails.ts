import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { JobService } from "@/services/jobService";
import { useToast } from "@/hooks/use-toast";

interface User {
  id: string;
}

interface Job {
  matter_id: string | null;
  job_status: 'completed' | 'posted' | 'cancelled';
  posted_by?: string;
  poster?: any;
}

export const useJobDetails = (jobId: string | undefined, user: User | null) => {
  const [job, setJob] = useState<Job | null>(null);
  const [responseCount, setResponseCount] = useState(0);
  const [userHasResponded, setUserHasResponded] = useState(false);
  const [loading, setLoading] = useState(true);
  const [cancellingJob, setCancellingJob] = useState(false);
  
  const navigate = useNavigate();
  const { toast } = useToast();

  // Check for matter redirect
  useEffect(() => {
    const checkForMatterRedirect = async () => {
      if (job && jobId) {
        // Check if job has a matter_id or is completed (indicating matter creation)
        if (job.matter_id || job.job_status === 'completed') {
          try {
            const matterId = job.matter_id || await JobService.checkMatterRedirect(jobId);
            if (matterId) {
              navigate(`/matters/${matterId}`);
            }
          } catch (error) {
            console.error('Error checking matter redirect:', error);
          }
        }
      }
    };
    
    checkForMatterRedirect();
  }, [job, jobId, navigate]);

  const loadJob = useCallback(async () => {
    if (!jobId || !user) return;
    
    try {
      const jobData = await JobService.getJobById(jobId);
      setJob(jobData as unknown as Job);
      
      // Fetch response data
      const responseData = await JobService.getJobResponseData(jobId, user.id);
      setResponseCount(responseData.responseCount);
      setUserHasResponded(responseData.userHasResponded);
      
    } catch (error) {
      console.error('Error loading job:', error);
      navigate("/jobs");
    } finally {
      setLoading(false);
    }
  }, [jobId, user, navigate]);

  useEffect(() => {
    if (!user) {
      navigate("/auth");
      return;
    }
    if (!jobId) {
      navigate("/jobs");
      return;
    }
    loadJob();
  }, [user, jobId, navigate, loadJob]);

  const handleCancelJob = async () => {
    if (!jobId || !user?.id) return;
    
    setCancellingJob(true);
    try {
      await JobService.cancelJob(jobId, user.id);

      toast({
        title: "Job Cancelled",
        description: "The job post has been cancelled successfully",
      });

      // Refresh the job data to show updated status
      await loadJob();
    } catch (error) {
      console.error('Error cancelling job:', error);
      toast({
        title: "Error",
        description: "Failed to cancel job",
        variant: "destructive",
      });
    } finally {
      setCancellingJob(false);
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

  return {
    job,
    responseCount,
    userHasResponded,
    loading,
    cancellingJob,
    handleCancelJob,
    getUrgencyColor,
    getConfidentialityColor,
    refetchJob: loadJob
  };
};