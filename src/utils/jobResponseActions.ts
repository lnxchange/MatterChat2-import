import { supabase } from "@/integrations/supabase/client";
import { JobResponse } from "@/types/jobResponse";
import { detectChanges, formatChangeForNotification } from "./negotiationHelpers";
import { generateMilestonesForStrategy, prepareMilestonesForDatabase } from "./milestoneGenerator";
import { JobDocumentService } from "@/services/jobDocumentService";

export const acceptJobAsIs = async (
  responseId: string, 
  lawyerId: string, 
  jobId: string, 
  job: any
) => {
  console.log("acceptJobAsIs called with:", { responseId, lawyerId, jobId, job });
  
  try {
    // Validate required parameters
    if (!responseId || !lawyerId || !jobId || !job) {
      console.error("Missing required parameters:", { responseId, lawyerId, jobId, job });
      throw new Error("Missing required parameters for job acceptance");
    }

    // Verify lawyer profile exists
    const { data: lawyerProfile, error: lawyerError } = await supabase
      .from("profiles")
      .select("id, user_id")
      .eq("id", lawyerId)
      .single();

    if (lawyerError || !lawyerProfile) {
      console.error("Lawyer profile not found:", { lawyerId, error: lawyerError });
      throw new Error(`Lawyer profile not found: ${lawyerId}`);
    }

    console.log("Lawyer profile found:", lawyerProfile);

    // Verify job exists
    const { data: jobData, error: jobError } = await supabase
      .from("jobs")
      .select("*")
      .eq("id", jobId)
      .single();

    if (jobError || !jobData) {
      console.error("Job not found:", { jobId, error: jobError });
      throw new Error(`Job not found: ${jobId}`);
    }

    console.log("Job data found:", jobData);

    // Prepare the job response data with explicit validation
    const responseData = {
      job_id: jobId,
      lawyer_id: lawyerId,
      response_type: "acceptance" as const,
      was_accepted_as_is: true,
      parent_response_id: responseId,
      negotiation_round: 1,
      is_active: true,
      payment_type: job.payment_type || "fixed_price",
      proposed_rate: job.payment_type === "hourly" ? (job.hourly_rate ? parseFloat(job.hourly_rate.toString()) : null) : null,
      fixed_price_amount: job.payment_type === "fixed_price" ? (job.fixed_budget ? parseFloat(job.fixed_budget.toString()) : null) : null,
      payment_terms: job.invoice_payment_terms || job.payment_terms || "Net 30",
      estimated_hours: null,
      proposed_start_date: job.preferred_start_date || null,
      estimated_delivery_date: job.timeline_deadline || null,
      status: "accepted" as const
    };

    console.log("Prepared response data:", responseData);

    // Validate response_type explicitly
    const validResponseTypes = ['initial', 'counter_offer', 'acceptance', 'revision'];
    if (!validResponseTypes.includes(responseData.response_type)) {
      console.error("Invalid response_type:", responseData.response_type);
      throw new Error(`Invalid response_type: ${responseData.response_type}. Must be one of: ${validResponseTypes.join(', ')}`);
    }

    // First create a new job response with the job's original terms
    const { data: newResponse, error: responseError } = await supabase
      .from("job_responses")
      .insert([responseData])
      .select()
      .single();

    if (responseError) {
      console.error("Error creating acceptance response:", {
        error: responseError,
        data: responseData,
        errorCode: responseError.code,
        errorMessage: responseError.message,
        errorDetails: responseError.details
      });
      throw responseError;
    }

    console.log("Successfully created job response:", newResponse);

    return acceptJobResponse(newResponse.id, lawyerId, jobId, job);
    
  } catch (error) {
    console.error("acceptJobAsIs failed:", error);
    throw error;
  }
};

export const acceptJobResponse = async (
  responseId: string, 
  lawyerId: string, 
  jobId: string, 
  job: any
) => {
  console.log("acceptJobResponse called with:", { responseId, lawyerId, jobId });
  
  try {
    // Update response status to accepted
    const { error: updateError } = await supabase
      .from("job_responses")
      .update({ status: "accepted" })
      .eq("id", responseId);

    if (updateError) {
      console.error("Error updating response status:", updateError);
      throw updateError;
    }

    // Update negotiation thread status to accepted
    const { error: threadUpdateError } = await supabase
      .from("negotiation_threads")
      .update({ thread_status: "accepted" })
      .eq("job_id", jobId)
      .eq("lawyer_id", lawyerId);

    if (threadUpdateError) {
      console.error("Error updating negotiation thread:", threadUpdateError);
      throw threadUpdateError;
    }

    // Check if job already has a matter_id to prevent creating duplicate matters
    const { data: currentJob, error: jobCheckError } = await supabase
      .from("jobs")
      .select("job_status, matter_id")
      .eq("id", jobId)
      .single();

    if (jobCheckError) {
      console.error("Error checking current job status:", jobCheckError);
      throw jobCheckError;
    }

    // If job is already in_progress or completed, don't process again
    if (currentJob.job_status === 'in_progress' || currentJob.job_status === 'completed') {
      console.log("Job already processed, skipping acceptance");
      return;
    }

    // Update job status to in_progress (before creating matter)
    const { error: jobStatusError } = await supabase
      .from("jobs")
      .update({ job_status: "in_progress" })
      .eq("id", jobId);

    if (jobStatusError) {
      console.error("Error updating job status to in_progress:", jobStatusError);
      throw jobStatusError;
    }

    // Reject all other active responses for this job
    const { error: rejectError } = await supabase
      .from("job_responses")
      .update({ status: "rejected", is_active: false })
      .eq("job_id", jobId)
      .neq("id", responseId)
      .eq("is_active", true);

    if (rejectError) {
      console.error("Error rejecting other responses:", rejectError);
      throw rejectError;
    }

    // Mark other negotiation threads as rejected
    const { error: otherThreadsError } = await supabase
      .from("negotiation_threads")
      .update({ thread_status: "rejected" })
      .eq("job_id", jobId)
      .neq("lawyer_id", lawyerId);

    if (otherThreadsError) {
      console.error("Error updating other threads:", otherThreadsError);
      throw otherThreadsError;
    }

    // Get job poster's profile ID
    const { data: jobPosterProfile, error: posterError } = await supabase
      .from("profiles")
      .select("id, user_id")
      .eq("user_id", job.posted_by)
      .single();

    if (posterError) {
      console.error("Error getting job poster profile:", posterError);
      throw posterError;
    }

    // Get accepting lawyer's profile (and user_id)
    const { data: lawyerProfile, error: lawyerProfileError } = await supabase
      .from("profiles")
      .select("id, user_id")
      .eq("id", lawyerId)
      .single();

    if (lawyerProfileError) {
      console.error("Error getting lawyer profile:", lawyerProfileError);
      throw lawyerProfileError;
    }

    // If this job is linked to an existing matter, add lawyer as participant instead of creating a new matter
    if (job && job.matter_id) {
      const existingMatterId = job.matter_id as string;

      // Mark the job as completed
      const { error: jobCompleteError } = await supabase
        .from("jobs")
        .update({ job_status: "completed" })
        .eq("id", jobId);
      if (jobCompleteError) {
        console.error("Error completing job linked to matter:", jobCompleteError);
        throw jobCompleteError;
      }

      // Add the accepting lawyer to existing matter participants as contributing lawyer
      const { error: addParticipantError } = await supabase
        .from("matter_participants")
        .insert([{
          matter_id: existingMatterId,
          lawyer_profile_id: lawyerId,
          role: 'contributing_lawyer',
          joined_via_job_id: jobId
        }]);
      if (addParticipantError) {
        console.error("Error adding participant to existing matter:", addParticipantError);
        throw addParticipantError;
      }

      // Migrate any job-level documents into the existing matter
      try {
        await JobDocumentService.migrateJobDocumentsToMatter(jobId, existingMatterId);
      } catch (docErr) {
        console.warn("Document migration failed during acceptance (existing matter)", docErr);
      }

      // Notify the lawyer they were added to the matter
      await supabase
        .from("notifications")
        .insert([{
          user_id: lawyerId,
          title: "Response Accepted",
          content: `Your response to "${job.job_title}" has been accepted. You've been added to the matter team.`,
          type: "response_accepted",
          related_id: existingMatterId
        }]);

      console.log("Job acceptance completed for existing matter");
      return { id: existingMatterId } as any;
    } else {
      // Create a new matter for the accepted response
      const { data: matterData, error: matterError } = await supabase
        .from("matters")
        .insert([{
          job_id: jobId,
          title: job.job_title,
          description: job.job_description,
          poster_profile_id: jobPosterProfile.id,
          instructing_lawyer_id: job.posted_by,
          responding_lawyer_id: lawyerProfile.user_id,
          accepted_response_id: responseId,
          start_date: new Date().toISOString().split('T')[0],
          status: 'active',
          last_activity_at: new Date().toISOString()
        }])
        .select()
        .single();

      if (matterError) {
        console.error("Error creating matter:", matterError);
        throw matterError;
      }

      // Update job to link to the matter and change status to completed
      const { error: jobUpdateError } = await supabase
        .from("jobs")
        .update({ 
          matter_id: matterData.id,
          job_status: "completed"
        })
        .eq("id", jobId);

      if (jobUpdateError) {
        console.error("Error linking job to matter:", jobUpdateError);
        throw jobUpdateError;
      }

      // Add the accepting lawyer to matter participants
      const { error: participantError } = await supabase
        .from("matter_participants")
        .insert([{
          matter_id: matterData.id,
          lawyer_profile_id: lawyerId,
          role: 'lead_lawyer',
          joined_via_job_id: jobId
        }]);

      if (participantError) {
        console.error("Error adding matter participant:", participantError);
        throw participantError;
      }

      console.log("Successfully created matter and added participant:", matterData);

      // Note: Milestones should already exist from job creation, but if they don't exist for older jobs,
      // we can generate them here as a fallback
      if (job.payment_type === "fixed_price" && job.fixed_budget && job.milestone_breakdown_strategy) {
        // Check if milestones already exist
        const { data: existingMilestones } = await supabase
          .from("milestones")
          .select("id")
          .eq("job_id", jobId);

        if (!existingMilestones || existingMilestones.length === 0) {
          console.log("No existing milestones found, generating fallback milestones");
          // Generate milestones as fallback for older jobs
          await generateMilestonesForJob(jobId, job);
        }
      }

      // Migrate job-level supporting documents to matter correspondence folder
      try {
        await JobDocumentService.migrateJobDocumentsToMatter(jobId, matterData.id);
      } catch (docErr) {
        console.warn("Document migration failed during acceptance", docErr);
      }

      // Create notification for the responding lawyer (using profile ID)
      await supabase
        .from("notifications")
        .insert([{
          user_id: lawyerId,
          title: "Response Accepted",
          content: `Your response to "${job.job_title}" has been accepted. The matter is now active.`,
          type: "response_accepted",
          related_id: matterData.id
        }]);

      console.log("Job acceptance process completed successfully");
      return matterData;
    }
    
  } catch (error) {
    console.error("acceptJobResponse failed:", error);
    throw error;
  }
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

  // Update negotiation thread with corrected whose_turn logic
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
        user_id: recipientId,  // This is actually a profile ID based on schema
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

export const generateMilestonesForJob = async (jobId: string, job: any) => {
  const milestones = generateMilestonesForStrategy({
    jobId,
    fixedBudget: parseFloat(job.fixed_budget),
    strategy: job.milestone_breakdown_strategy,
    upfrontPercentage: job.upfront_percentage || undefined,
    preferredStartDate: job.preferred_start_date || undefined,
    timelineDeadline: job.timeline_deadline || undefined,
    estimatedDeliveryDate: job.estimated_delivery_date || undefined
  });
  
  // Insert generated milestones
  if (milestones.length > 0) {
    const milestonesData = prepareMilestonesForDatabase(jobId, milestones);
    
    const { error: milestonesError } = await supabase
      .from("milestones")
      .insert(milestonesData);
      
    if (milestonesError) {
      console.error("Error creating milestones:", milestonesError);
      throw milestonesError;
    }
  }
};

export const finalizeAcceptedJob = async (
  responseId: string,
  lawyerId: string,
  jobId: string,
  job: any
) => {
  console.log("finalizeAcceptedJob called with:", { responseId, lawyerId, jobId });
  
  try {
    // Find the negotiation thread and update its finalization status
    const { data: thread, error: threadError } = await supabase
      .from("negotiation_threads")
      .select("*")
      .eq("job_id", jobId)
      .eq("lawyer_id", lawyerId)
      .eq("thread_status", "accepted")
      .single();

    if (threadError || !thread) {
      throw new Error("Accepted negotiation thread not found");
    }

    // Get job poster's profile ID
    const { data: jobPosterProfile, error: posterError } = await supabase
      .from("profiles")
      .select("id, user_id")
      .eq("user_id", job.posted_by)
      .single();

    if (posterError) {
      console.error("Error getting job poster profile:", posterError);
      throw posterError;
    }

    // Get accepting lawyer's profile (and user_id)
    const { data: lawyerProfile, error: lawyerProfileError } = await supabase
      .from("profiles")
      .select("id, user_id")
      .eq("id", lawyerId)
      .single();

    if (lawyerProfileError) {
      console.error("Error getting lawyer profile:", lawyerProfileError);
      throw lawyerProfileError;
    }

    // Create a matter for the finalized job
    const { data: matterData, error: matterError } = await supabase
      .from("matters")
      .insert([{
        job_id: jobId,
        title: job.job_title,
        description: job.job_description,
        poster_profile_id: jobPosterProfile.id,
        instructing_lawyer_id: job.posted_by,
        responding_lawyer_id: lawyerProfile.user_id,
        accepted_response_id: responseId,
        start_date: new Date().toISOString().split('T')[0],
        status: 'active',
        last_activity_at: new Date().toISOString()
      }])
      .select()
      .single();

    if (matterError) {
      console.error("Error creating matter:", matterError);
      throw matterError;
    }

    // Update job to link to the matter and change status to completed
    const { error: jobUpdateError } = await supabase
      .from("jobs")
      .update({ 
        matter_id: matterData.id,
        job_status: "completed"
      })
      .eq("id", jobId);

    if (jobUpdateError) {
      console.error("Error linking job to matter:", jobUpdateError);
      throw jobUpdateError;
    }

    // Add the accepting lawyer to matter participants
    const { error: participantError } = await supabase
      .from("matter_participants")
      .insert([{
        matter_id: matterData.id,
        lawyer_profile_id: lawyerId,
        role: 'lead_lawyer',
        joined_via_job_id: jobId
      }]);

    if (participantError) {
      console.error("Error adding matter participant:", participantError);
      throw participantError;
    }

    // Update negotiation thread to finalized status (optional custom status)
    const { error: finalThreadUpdateError } = await supabase
      .from("negotiation_threads")
      .update({ thread_status: "accepted" }) // Keep as accepted, matter creation indicates finalization
      .eq("id", thread.id);

    if (finalThreadUpdateError) {
      console.error("Error finalizing negotiation thread:", finalThreadUpdateError);
      throw finalThreadUpdateError;
    }

    // Migrate job-level supporting documents to matter correspondence folder
    try {
      await JobDocumentService.migrateJobDocumentsToMatter(jobId, matterData.id);
    } catch (docErr) {
      console.warn("Document migration failed during finalization", docErr);
    }

    // Create notification for the lawyer
    await supabase
      .from("notifications")
      .insert([{
        user_id: lawyerId,
        title: "Job Finalized",
        content: `The job "${job.job_title}" has been finalized. You can now begin work on the matter.`,
        type: "job_finalized",
        related_id: matterData.id
      }]);

    console.log("Job finalization completed successfully");
    return matterData;
    
  } catch (error) {
    console.error("finalizeAcceptedJob failed:", error);
    throw error;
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
