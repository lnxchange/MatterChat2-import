import { supabase } from "@/integrations/supabase/client";
import { JobResponse } from "@/types/jobResponse";
import { detectChanges, formatChangeForNotification } from "./negotiationHelpers";

export const acceptJobAsIs = async (
  responseId: string, 
  lawyerId: string, 
  jobId: string, 
  job: any
) => {
  // First create a new job response with the job's original terms
  const { data: newResponse, error: responseError } = await supabase
    .from("job_responses")
    .insert([{
      job_id: jobId,
      lawyer_id: lawyerId,
      response_type: "accepted_as_is",
      parent_response_id: responseId,
      negotiation_round: 1,
      is_active: true,
      payment_type: job.payment_type,
      proposed_rate: job.payment_type === "hourly" ? job.hourly_rate : null,
      fixed_price_amount: job.payment_type === "fixed_price" ? job.fixed_budget : null,
      payment_terms: job.invoice_payment_terms || job.payment_terms, // Use new invoice terms, fallback to legacy
      estimated_hours: null,
      proposed_start_date: job.preferred_start_date,
      estimated_delivery_date: job.timeline_deadline,
      status: "accepted"
    }])
    .select()
    .single();

  if (responseError) {
    console.error("Error creating acceptance response:", responseError);
    throw responseError;
  }

  return acceptJobResponse(newResponse.id, lawyerId, jobId, job);
};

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

  // Update negotiation thread status to accepted
  const { error: threadUpdateError } = await supabase
    .from("negotiation_threads")
    .update({ thread_status: "accepted" })
    .eq("job_id", jobId)
    .eq("lawyer_id", lawyerId);

  if (threadUpdateError) throw threadUpdateError;

  // Reject all other active responses for this job
  const { error: rejectError } = await supabase
    .from("job_responses")
    .update({ status: "rejected", is_active: false })
    .eq("job_id", jobId)
    .neq("id", responseId)
    .eq("is_active", true);

  if (rejectError) throw rejectError;

  // Mark other negotiation threads as rejected
  const { error: otherThreadsError } = await supabase
    .from("negotiation_threads")
    .update({ thread_status: "rejected" })
    .eq("job_id", jobId)
    .neq("lawyer_id", lawyerId);

  if (otherThreadsError) throw otherThreadsError;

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

  // Generate milestones for fixed-price jobs based on milestone_breakdown_strategy
  if (job.payment_type === "fixed_price" && job.fixed_budget && job.milestone_breakdown_strategy && job.milestone_breakdown_strategy !== "custom_milestones") {
    await generateMilestonesForJob(jobId, job);
  }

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
  currentResponse: JobResponse,
  job: any
) => {
  // Get current user's profile
  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("*")
    .eq("user_id", userId)
    .single();

  if (profileError) throw profileError;

  // Get or create negotiation thread
  let thread;
  const { data: existingThread, error: threadError } = await supabase
    .from("negotiation_threads")
    .select("*")
    .eq("job_id", jobId)
    .eq("lawyer_id", currentResponse.lawyer_id)
    .single();

  if (threadError && threadError.code !== 'PGRST116') {
    throw threadError;
  }

  if (!existingThread) {
    // Create negotiation thread if it doesn't exist
    const { data: newThread, error: createThreadError } = await supabase
      .from("negotiation_threads")
      .insert([{
        job_id: jobId,
        lawyer_id: currentResponse.lawyer_id,
        current_active_response_id: currentResponse.id,
        whose_turn: "job_poster",
        thread_status: "negotiating"
      }])
      .select()
      .single();

    if (createThreadError) throw createThreadError;
    thread = newThread;
  } else {
    thread = existingThread;
  }

  // Determine who is making the counter offer
  const isJobPosterCountering = userId === job.posted_by;
  const newNegotiationRound = currentResponse.negotiation_round ? currentResponse.negotiation_round + 1 : 2;

  // Mark current response as inactive
  await supabase
    .from("job_responses")
    .update({ is_active: false })
    .eq("id", currentResponse.id);

  // Create new counter offer response
  const { data: newResponse, error: newResponseError } = await supabase
    .from("job_responses")
    .insert([{
      job_id: jobId,
      lawyer_id: currentResponse.lawyer_id,
      response_type: "counter_offer",
      parent_response_id: currentResponse.id,
      negotiation_round: newNegotiationRound,
      is_active: true,
      payment_type: counterOfferData.payment_type,
      proposed_rate: counterOfferData.payment_type === "hourly" ? parseFloat(counterOfferData.proposed_rate) : null,
      fixed_price_amount: counterOfferData.payment_type === "fixed_price" ? parseFloat(counterOfferData.fixed_price_amount) : null,
      payment_terms: counterOfferData.payment_terms,
      estimated_hours: parseInt(counterOfferData.estimated_hours) || null,
      proposed_start_date: counterOfferData.proposed_start_date || null,
      estimated_delivery_date: counterOfferData.estimated_delivery_date || null,
      counter_terms: counterOfferData.counter_terms || null,
      special_requirements: counterOfferData.special_requirements || null,
      status: "submitted"
    }])
    .select()
    .single();

  if (newResponseError) throw newResponseError;

  // Track changes for detailed notifications
  const changes = detectChanges(currentResponse, counterOfferData);

  // Record changes in negotiation_changes table
  if (changes.length > 0) {
    const changeRecords = changes.map(change => ({
      from_response_id: currentResponse.id,
      to_response_id: newResponse.id,
      field_name: change.field,
      old_value: change.old,
      new_value: change.new,
      change_type: "modified"
    }));

    await supabase
      .from("negotiation_changes")
      .insert(changeRecords);
  }

  // Update negotiation thread
  const newTurn = isJobPosterCountering ? "lawyer" : "job_poster";
  await supabase
    .from("negotiation_threads")
    .update({
      current_active_response_id: newResponse.id,
      whose_turn: newTurn,
      updated_at: new Date().toISOString()
    })
    .eq("id", thread.id);

  // Create detailed notification
  let recipientId;
  if (isJobPosterCountering) {
    // Job poster is countering, notify the lawyer (use lawyer's profile ID)
    recipientId = currentResponse.lawyer_id;
  } else {
    // Lawyer is countering, notify the job poster (need to get job poster's profile ID)
    const { data: jobPosterProfile } = await supabase
      .from("profiles")
      .select("id")
      .eq("user_id", job.posted_by)
      .single();
    recipientId = jobPosterProfile?.id;
  }
  
  if (recipientId) {
    const changesSummary = formatChangeForNotification(changes);

    await supabase
      .from("notifications")
      .insert([{
        user_id: recipientId,
        title: "Counter Offer Received",
        content: `${profile.first_name} ${profile.last_name} has sent a counter offer for "${job.job_title}". Changes: ${changesSummary || "Terms updated"}. Round ${newNegotiationRound}.`,
        type: "counter_offer",
        related_id: jobId
      }]);
  }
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

// Smart milestone generation function
export const generateMilestonesForJob = async (jobId: string, job: any) => {
  const milestones = [];
  const fixedBudget = parseFloat(job.fixed_budget);
  
  switch (job.milestone_breakdown_strategy) {
    case 'single_payment_at_completion':
      milestones.push({
        job_id: jobId,
        title: "Project Completion",
        description: "100% of fixed budget due upon project completion",
        amount: fixedBudget,
        due_date: job.timeline_deadline || job.estimated_delivery_date,
        order_index: 1,
        status: 'pending',
        milestone_type: 'deliverable'
      });
      break;
      
    case '100%_upfront':
      milestones.push({
        job_id: jobId,
        title: "Full Upfront Payment",
        description: "100% of fixed budget due upon job acceptance",
        amount: fixedBudget,
        due_date: job.preferred_start_date || new Date().toISOString().split('T')[0],
        order_index: 1,
        status: 'pending',
        milestone_type: 'payment_only'
      });
      break;
      
    case 'upfront_and_completion_split':
      const upfrontPercentage = job.upfront_percentage || 50;
      const upfrontAmount = fixedBudget * (upfrontPercentage / 100);
      const completionAmount = fixedBudget - upfrontAmount;
      
      milestones.push({
        job_id: jobId,
        title: `Upfront Payment (${upfrontPercentage}%)`,
        description: `${upfrontPercentage}% of fixed budget due upon job acceptance`,
        amount: upfrontAmount,
        due_date: job.preferred_start_date || new Date().toISOString().split('T')[0],
        order_index: 1,
        status: 'pending',
        milestone_type: 'payment_only'
      }, {
        job_id: jobId,
        title: `Final Payment (${100 - upfrontPercentage}%)`,
        description: `${100 - upfrontPercentage}% of fixed budget due upon project completion`,
        amount: completionAmount,
        due_date: job.timeline_deadline || job.estimated_delivery_date,
        order_index: 2,
        status: 'pending',
        milestone_type: 'deliverable'
      });
      break;
      
    case 'custom_milestones':
      // Custom milestones should already exist, no need to generate
      return;
  }
  
  // Insert generated milestones
  if (milestones.length > 0) {
    const { error: milestonesError } = await supabase
      .from("milestones")
      .insert(milestones);
      
    if (milestonesError) {
      console.error("Error creating milestones:", milestonesError);
      throw milestonesError;
    }
  }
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
