import { useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { createCounterOffer, CounterOfferData } from "@/utils/counterOfferHelpers";

export const useNegotiationFlow = () => {
  const { user } = useAuth();
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);

  const acceptResponse = async (responseId: string, lawyerId: string) => {
    if (!user) return;
    setLoading(true);
    
    try {
      const { error } = await supabase.rpc('finalize_job_acceptance', {
        p_response_id: responseId
      });

      if (error) throw error;

      toast({
        title: "Response Accepted",
        description: "The job has been accepted and a matter has been created.",
      });

      return true;
    } catch (error) {
      console.error('Error accepting response:', error);
      toast({
        title: "Error",
        description: "Failed to accept response. Please try again.",
        variant: "destructive"
      });
      return false;
    } finally {
      setLoading(false);
    }
  };

  const submitCounterOffer = async (data: CounterOfferData) => {
    if (!user) return;
    setLoading(true);
    
    try {
      await createCounterOffer(data);
      
      toast({
        title: "Counter Offer Submitted",
        description: "Your counter offer has been sent to the lawyer.",
      });

      return true;
    } catch (error) {
      console.error('Error submitting counter offer:', error);
      toast({
        title: "Error",
        description: "Failed to submit counter offer. Please try again.",
        variant: "destructive"
      });
      return false;
    } finally {
      setLoading(false);
    }
  };

  const rejectResponse = async (responseId: string) => {
    if (!user) return;
    setLoading(true);
    
    try {
      await supabase
        .from('job_responses')
        .update({ 
          status: 'rejected',
          is_active: false 
        })
        .eq('id', responseId);

      // Also update negotiation thread status
      await supabase
        .from('negotiation_threads')
        .update({ 
          thread_status: 'rejected',
          updated_at: new Date().toISOString()
        })
        .eq('current_active_response_id', responseId);

      toast({
        title: "Response Rejected",
        description: "The response has been rejected.",
      });

      return true;
    } catch (error) {
      console.error('Error rejecting response:', error);
      toast({
        title: "Error", 
        description: "Failed to reject response. Please try again.",
        variant: "destructive"
      });
      return false;
    } finally {
      setLoading(false);
    }
  };

  return {
    acceptResponse,
    submitCounterOffer,
    rejectResponse,
    loading
  };
};