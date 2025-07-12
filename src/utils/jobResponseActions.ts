import { supabase } from "@/integrations/supabase/client";
import { JobResponse } from "@/types/jobResponse";

export const acceptJobResponse = async (
  responseId: string, 
  lawyerId: string, 
  jobId: string, 
  job: any
) => {
  // Update response status to accepted
  const { error: updateError } = await supabase
    .from("job_responses")
    .update({ status: "accepted" })
    .eq("id", responseId);

  if (updateError) throw updateError;

  // Reject all other responses for this job
  const { error: rejectError } = await supabase
    .from("job_responses")
    .update({ status: "rejected" })
    .eq("job_id", jobId)
    .neq("id", responseId);

  if (rejectError) throw rejectError;

  // Create a matter for the accepted response
  const { data: matterData, error: matterError } = await supabase
    .from("matters")
    .insert([{
      job_id: jobId,
      instructing_lawyer_id: job.posted_by,
      responding_lawyer_id: lawyerId,
      accepted_response_id: responseId,
      start_date: new Date().toISOString().split('T')[0],
      status: 'active'
    }])
    .select()
    .single();

  if (matterError) throw matterError;

  // Create notification for the responding lawyer
  await supabase
    .from("notifications")
    .insert([{
      user_id: lawyerId,
      title: "Response Accepted",
      content: `Your response to "${job.job_title}" has been accepted. The matter is now active.`,
      type: "response_accepted",
      related_id: matterData.id
    }]);

  return matterData;
};

export const rejectJobResponse = async (responseId: string) => {
  const { error } = await supabase
    .from("job_responses")
    .update({ status: "rejected" })
    .eq("id", responseId);

  if (error) throw error;
};

export const submitCounterOffer = async (
  jobId: string,
  userId: string,
  counterOfferData: any,
  counterOfferResponse: JobResponse,
  job: any
) => {
  // Get current user's profile
  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("*")
    .eq("user_id", userId)
    .single();

  if (profileError) throw profileError;

  // Update the existing response instead of creating a new one
  const { error } = await supabase
    .from("job_responses")
    .update({
      payment_type: counterOfferData.payment_type,
      proposed_rate: counterOfferData.payment_type === "hourly" ? parseFloat(counterOfferData.proposed_rate) : null,
      fixed_price_amount: counterOfferData.payment_type === "fixed_price" ? parseFloat(counterOfferData.fixed_price_amount) : null,
      payment_terms: counterOfferData.payment_terms,
      estimated_hours: parseInt(counterOfferData.estimated_hours) || null,
      proposed_start_date: counterOfferData.proposed_start_date || null,
      estimated_delivery_date: counterOfferData.estimated_delivery_date || null,
      counter_terms: counterOfferData.counter_terms || null,
      special_requirements: counterOfferData.special_requirements || null,
      status: "submitted",
      updated_at: new Date().toISOString()
    })
    .eq("id", counterOfferResponse.id);

  if (error) throw error;

  // Create notification for the responding lawyer
  await supabase
    .from("notifications")
    .insert([{
      user_id: counterOfferResponse.profiles.id,
      title: "Counter Offer Received",
      content: `${profile.first_name} ${profile.last_name} has sent a counter offer for "${job.job_title}"`,
      type: "counter_offer",
      related_id: jobId
    }]);
};

export const sendJobMessage = async (
  senderId: string,
  recipientId: string,
  jobTitle: string,
  messageContent: string
) => {
  const { error } = await supabase
    .from('messages')
    .insert({
      sender_id: senderId,
      recipient_id: recipientId,
      subject: jobTitle,
      content: messageContent.trim(),
    });

  if (error) throw error;
};

export const getCounterOfferInitialData = (response: JobResponse | null) => ({
  payment_type: response?.payment_type as "hourly" | "fixed_price" || "hourly",
  proposed_rate: response?.proposed_rate?.toString() || "",
  fixed_price_amount: response?.fixed_price_amount?.toString() || "",
  estimated_hours: response?.estimated_hours?.toString() || "",
  proposed_start_date: response?.proposed_start_date || "",
  estimated_delivery_date: response?.estimated_delivery_date || "",
  payment_terms: response?.payment_terms || "Net 30",
  counter_terms: "",
  special_requirements: ""
});