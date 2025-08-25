import { supabase } from "@/integrations/supabase/client";
import { JobResponse } from "@/types/jobResponse";
import { detectChanges, formatChangeForNotification } from "./negotiationHelpers";
import { generateMilestonesForStrategy, prepareMilestonesForDatabase } from "./milestoneGenerator";
import { JobDocumentService } from "@/services/jobDocumentService";

export const acceptJobAsIs = async (jobId: string, lawyerId: string, responseId?: string) => {
  if (!jobId || !lawyerId) {
    throw new Error('Job ID and lawyer ID are required');
  }

  console.log('acceptJobAsIs called with:', { jobId, lawyerId, responseId });

  try {
    // Get the lawyer and job profiles
    const { data: lawyerProfile, error: lawyerError } = await supabase
      .from('profiles')
      .select('id, user_id, first_name, last_name')
      .eq('id', lawyerId)
      .single();

    if (lawyerError || !lawyerProfile) {
      throw new Error('Lawyer profile not found');
    }

    const { data: job, error: jobError } = await supabase
      .from('jobs')
      .select('*')
      .eq('id', jobId)
      .single();

    if (jobError || !job) {
      throw new Error('Job not found');
    }

    let acceptanceResponseId = responseId;

    // If no responseId provided, create a new acceptance response
    if (!acceptanceResponseId) {
      // Prepare acceptance data based on payment type
      const acceptanceData = {
        job_id: jobId,
        lawyer_id: lawyerId,
        response_type: 'acceptance' as const,
        status: 'accepted' as const,
        was_accepted_as_is: true,
        negotiation_round: 1,
        is_active: true,
        payment_type: job.payment_type || 'hourly',
        ...(job.payment_type === 'hourly' && job.hourly_rate && {
          proposed_rate: job.hourly_rate
        }),
        ...(job.payment_type === 'fixed_price' && job.fixed_budget && {
          fixed_price_amount: job.fixed_budget
        }),
        ...(job.estimated_hours && {
          estimated_hours: job.estimated_hours
        }),
        ...(job.preferred_start_date && {
          proposed_start_date: job.preferred_start_date
        }),
        ...(job.timeline_deadline && {
          estimated_delivery_date: job.timeline_deadline
        }),
        ...(job.payment_terms && {
          payment_terms: job.payment_terms
        })
      };

      console.log('Creating job response with data:', acceptanceData);

      // Create the job response
      const { data: responseData, error: responseError } = await supabase
        .from('job_responses')
        .insert(acceptanceData)
        .select()
        .single();

      if (responseError) {
        console.error('Error creating job response:', responseError);
        throw responseError;
      }

      console.log('Job response created successfully:', responseData);
      acceptanceResponseId = responseData.id;
    } else {
      // If responseId provided, update the existing response to mark as accepted
      const { error: updateError } = await supabase
        .from('job_responses')
        .update({
          status: 'accepted',
          was_accepted_as_is: true,
          response_type: 'acceptance'
        })
        .eq('id', responseId);

      if (updateError) {
        console.error('Error updating job response:', updateError);
        throw updateError;
      }

      console.log('Job response updated to accepted:', responseId);
    }

    // Now accept the response
    return await acceptJobResponse(acceptanceResponseId, lawyerProfile.user_id);
    
  } catch (error) {
    console.error("acceptJobAsIs failed:", error);
    throw error;
  }
};

export const acceptJobResponse = async (responseId: string, userId: string) => {
  console.log('acceptJobResponse called with:', { responseId, userId });

  try {
    // Get the response and job details
    const { data: response, error: responseError } = await supabase
      .from('job_responses')
      .select('*, jobs(*)')
      .eq('id', responseId)
      .single();

    if (responseError || !response) {
      throw new Error('Job response not found');
    }

    const job = response.jobs;
    if (!job) {
      throw new Error('Associated job not found');
    }

    console.log('Response and job data loaded:', { response, job });

    // Check if job is already converted to a matter - make acceptance idempotent
    if (job.matter_id || job.job_status === 'completed') {
      console.log('Job already has matter or is completed, skipping acceptance process');
      return { success: true, matterId: job.matter_id };
    }

    // Update response status to accepted
    const { error: updateError } = await supabase
      .from('job_responses')
      .update({ status: 'accepted' })
      .eq('id', responseId);

    if (updateError) {
      console.error('Error updating response status:', updateError);
      throw updateError;
    }

    // Update negotiation thread status to accepted
    const { error: threadUpdateError } = await supabase
      .from('negotiation_threads')
      .update({ thread_status: 'accepted' })
      .eq('job_id', job.id)
      .eq('lawyer_id', response.lawyer_id);

    if (threadUpdateError) {
      console.error('Error updating negotiation thread:', threadUpdateError);
      throw threadUpdateError;
    }

    // Reject all other active responses for this job
    const { error: rejectError } = await supabase
      .from('job_responses')
      .update({ status: 'rejected', is_active: false })
      .eq('job_id', job.id)
      .neq('id', responseId)
      .eq('is_active', true);

    if (rejectError) {
      console.error('Error rejecting other responses:', rejectError);
      throw rejectError;
    }

    // Mark other negotiation threads as rejected
    const { error: otherThreadsError } = await supabase
      .from('negotiation_threads')
      .update({ thread_status: 'rejected' })
      .eq('job_id', job.id)
      .neq('lawyer_id', response.lawyer_id);

    if (otherThreadsError) {
      console.error('Error updating other threads:', otherThreadsError);
      throw otherThreadsError;
    }

    // Get job poster's profile ID
    const { data: jobPosterProfile, error: posterError } = await supabase
      .from('profiles')
      .select('id, user_id')
      .eq('user_id', job.posted_by)
      .single();

    if (posterError) {
      console.error('Error getting job poster profile:', posterError);
      throw posterError;
    }

    // Get accepting lawyer's profile (and user_id)
    const { data: lawyerProfile, error: lawyerProfileError } = await supabase
      .from('profiles')
      .select('id, user_id')
      .eq('id', response.lawyer_id)
      .single();

    if (lawyerProfileError) {
      console.error('Error getting lawyer profile:', lawyerProfileError);
      throw lawyerProfileError;
    }

    let newMatter = null;

    // If this job is linked to an existing matter, add lawyer as participant instead of creating a new matter
    if (job.matter_id) {
      const existingMatterId = job.matter_id as string;

      // Add the accepting lawyer to existing matter participants as contributing lawyer
      const { error: addParticipantError } = await supabase
        .from('matter_participants')
        .insert([{
          matter_id: existingMatterId,
          lawyer_profile_id: response.lawyer_id,
          role: 'contributing_lawyer',
          joined_via_job_id: job.id
        }]);

      if (addParticipantError) {
        console.error('Error adding participant to existing matter:', addParticipantError);
        throw addParticipantError;
      }

      // Migrate any job-level documents into the existing matter
      try {
        await JobDocumentService.migrateJobDocumentsToMatter(job.id, existingMatterId);
      } catch (docErr) {
        console.warn('Document migration failed during acceptance (existing matter)', docErr);
      }

      console.log('Job acceptance completed for existing matter');
    } else {
      // Create a new matter for the accepted response
      const { data: matterData, error: matterError } = await supabase
        .from('matters')
        .insert([{
          job_id: job.id,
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
        console.error('Error creating matter:', matterError);
        throw matterError;
      }

      newMatter = matterData;

      // Add the accepting lawyer to matter participants
      const { error: participantError } = await supabase
        .from('matter_participants')
        .insert([{
          matter_id: matterData.id,
          lawyer_profile_id: response.lawyer_id,
          role: 'lead_lawyer',
          joined_via_job_id: job.id
        }]);

      if (participantError) {
        console.error('Error adding matter participant:', participantError);
        throw participantError;
      }

      console.log('Successfully created matter and added participant:', matterData);

      // Note: Milestones should already exist from job creation, but if they don't exist for older jobs,
      // we can generate them here as a fallback
      if (job.payment_type === 'fixed_price' && job.fixed_budget && job.milestone_breakdown_strategy) {
        // Check if milestones already exist
        const { data: existingMilestones } = await supabase
          .from('milestones')
          .select('id')
          .eq('job_id', job.id);

        if (!existingMilestones || existingMilestones.length === 0) {
          console.log('No existing milestones found, generating fallback milestones');
          // Generate milestones as fallback for older jobs
          await generateMilestonesForJob(job.id, job);
        }
      }

      // Migrate job-level supporting documents to matter correspondence folder
      try {
        await JobDocumentService.migrateJobDocumentsToMatter(job.id, matterData.id);
      } catch (docErr) {
        console.warn('Document migration failed during acceptance', docErr);
      }
    }

    // Always set job status to completed and link matter
    const { error: jobUpdateError } = await supabase
      .from('jobs')
      .update({ 
        job_status: 'completed',
        matter_id: newMatter ? newMatter.id : job.matter_id
      })
      .eq('id', job.id);

    if (jobUpdateError) {
      console.error('Error updating job status:', jobUpdateError);
      throw jobUpdateError;
    }

    console.log('Job status updated to completed with matter_id:', newMatter ? newMatter.id : job.matter_id);

    // Create notification for the responding lawyer (using correct profile ID)
    await supabase
      .from('notifications')
      .insert([{
        user_id: response.lawyer_id,
        title: 'Response Accepted',
        content: `Your response to "${job.job_title}" has been accepted. The matter is now active.`,
        type: 'response_accepted',
        related_id: newMatter ? newMatter.id : job.matter_id
      }]);

    console.log('Job acceptance process completed successfully');
    return newMatter || { id: job.matter_id };
    
  } catch (error) {
    console.error('acceptJobResponse failed:', error);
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

  // Update negotiation thread (created by trigger)
  const { data: thread, error: threadError } = await supabase
    .from('negotiation_threads')
    .update({
      current_active_response_id: counterOfferData.id,
      whose_turn: 'job_poster',
      thread_status: 'negotiating'
    })
    .eq('job_id', jobId)
    .eq('lawyer_id', currentResponse.lawyer_id)
    .select()
    .single();

  if (threadError) {
    console.error('Error updating negotiation thread:', threadError);
    // Thread might not exist yet due to timing, so create it
    const { data: newThread, error: createError } = await supabase
      .from('negotiation_threads')
      .insert({
        job_id: jobId,
        lawyer_id: currentResponse.lawyer_id,
        current_active_response_id: counterOfferData.id,
        whose_turn: 'job_poster',
        thread_status: 'negotiating'
      })
      .select()
      .single();
    
    if (createError) {
      console.error('Error creating negotiation thread:', createError);
      throw createError;
    }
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
