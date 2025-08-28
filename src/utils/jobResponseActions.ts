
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
      console.error('Lawyer profile fetch error:', lawyerError);
      throw new Error(`Lawyer profile not found: ${lawyerError?.message || 'Unknown error'}`);
    }

    const { data: job, error: jobError } = await supabase
      .from('jobs')
      .select('*')
      .eq('id', jobId)
      .single();

    if (jobError || !job) {
      console.error('Job fetch error:', jobError);
      throw new Error(`Job not found: ${jobError?.message || 'Unknown error'}`);
    }

    let acceptanceResponseId = responseId;

    // If no responseId provided, check for existing active response first
    if (!acceptanceResponseId) {
      console.log('No responseId provided, checking for existing active response...');
      
      // Check for existing active response for this job+lawyer
      const { data: existingResponse, error: existingError } = await supabase
        .from('job_responses')
        .select('id, status, is_active')
        .eq('job_id', jobId)
        .eq('lawyer_id', lawyerId)
        .eq('is_active', true)
        .order('created_at', { ascending: false })
        .limit(1);

      if (existingError) {
        console.error('Error checking existing responses:', existingError);
      } else if (existingResponse && existingResponse.length > 0) {
        console.log('Found existing active response:', existingResponse[0]);
        acceptanceResponseId = existingResponse[0].id;
      }
    }

    // If still no responseId, create a new acceptance response
    if (!acceptanceResponseId) {
      console.log('Creating new acceptance response...');
      
      // Normalize payment type - handle "open_to_offer" and null cases
      let normalizedPaymentType = job.payment_type;
      if (!normalizedPaymentType || normalizedPaymentType === 'open_to_offer') {
        normalizedPaymentType = 'hourly'; // Default to hourly for compatibility
      }

      // Prepare acceptance data based on payment type
      const acceptanceData = {
        job_id: jobId,
        lawyer_id: lawyerId,
        response_type: 'acceptance' as const,
        status: 'accepted' as const,
        was_accepted_as_is: true,
        negotiation_round: 1,
        parent_response_id: null,
        is_active: true,
        payment_type: normalizedPaymentType,
        ...(normalizedPaymentType === 'hourly' && job.hourly_rate && {
          proposed_rate: job.hourly_rate
        }),
        ...(normalizedPaymentType === 'fixed_price' && job.fixed_budget && {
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
        console.error('Response error details:', {
          message: responseError.message,
          details: responseError.details,
          hint: responseError.hint,
          code: responseError.code
        });
        throw new Error(`Failed to create job response: ${responseError.message}`);
      }

      console.log('Job response created successfully:', responseData);
      acceptanceResponseId = responseData.id;
    }

    // Use the new atomic function to finalize acceptance
    console.log('Finalizing job acceptance with response ID:', acceptanceResponseId);
    const { data: matterId, error: finalizeError } = await supabase
      .rpc('finalize_job_acceptance', { p_response_id: acceptanceResponseId });

    if (finalizeError) {
      console.error('Error finalizing job acceptance:', finalizeError);
      console.error('Finalize error details:', {
        message: finalizeError.message,
        details: finalizeError.details,
        hint: finalizeError.hint,
        code: finalizeError.code
      });
      throw new Error(`Failed to finalize job acceptance: ${finalizeError.message}`);
    }

    console.log('Job acceptance finalized successfully, matter ID:', matterId);

    // Send notification to job poster about acceptance
    try {
      const { data: posterProfile } = await supabase
        .from('profiles')
        .select('id')
        .eq('user_id', job.posted_by)
        .single();

      if (posterProfile) {
        await supabase
          .from('notifications')
          .insert({
            user_id: posterProfile.id,
            title: 'Job Response Accepted',
            content: `Your job "${job.job_title}" has been accepted by ${lawyerProfile.first_name} ${lawyerProfile.last_name}. The matter has been created.`,
            type: 'response_accepted',
            related_id: matterId
          });
      } else {
        // Fallback: try with auth user ID
        await supabase
          .from('notifications')
          .insert({
            user_id: job.posted_by,
            title: 'Job Response Accepted',
            content: `Your job "${job.job_title}" has been accepted. The matter has been created.`,
            type: 'response_accepted',
            related_id: matterId
          });
      }
    } catch (notificationError) {
      console.error('Error sending acceptance notification:', notificationError);
      // Don't fail the acceptance if notification fails
    }

    return { success: true, matterId };
    
  } catch (error) {
    console.error("acceptJobAsIs failed:", error);
    throw error;
  }
};

export const acceptJobResponse = async (responseId: string, userId: string) => {
  console.log('acceptJobResponse called with:', { responseId, userId });

  try {
    // Use the new atomic function to finalize acceptance
    const { data: matterId, error: finalizeError } = await supabase
      .rpc('finalize_job_acceptance', { p_response_id: responseId });

    if (finalizeError) {
      console.error('Error finalizing job acceptance:', finalizeError);
      throw finalizeError;
    }

    console.log('Job acceptance finalized successfully, matter ID:', matterId);

    // Send notification to job poster about acceptance
    try {
      // Get the response and lawyer details
      const { data: response } = await supabase
        .from('job_responses')
        .select('job_id, lawyer_id')
        .eq('id', responseId)
        .single();

      if (response) {
        // Get job details
        const { data: job } = await supabase
          .from('jobs')
          .select('posted_by, job_title')
          .eq('id', response.job_id)
          .single();

        // Get lawyer details
        const { data: lawyer } = await supabase
          .from('profiles')
          .select('first_name, last_name')
          .eq('id', response.lawyer_id)
          .single();

        if (job) {
          const { data: posterProfile } = await supabase
            .from('profiles')
            .select('id')
            .eq('user_id', job.posted_by)
            .single();

          const lawyerName = lawyer ? `${lawyer.first_name} ${lawyer.last_name}` : 'a lawyer';

          if (posterProfile) {
            await supabase
              .from('notifications')
              .insert({
                user_id: posterProfile.id,
                title: 'Job Response Accepted',
                content: `Your job "${job.job_title}" has been accepted by ${lawyerName}. The matter has been created.`,
                type: 'response_accepted',
                related_id: matterId
              });
          } else {
            // Fallback: try with auth user ID
            await supabase
              .from('notifications')
              .insert({
                user_id: job.posted_by,
                title: 'Job Response Accepted',
                content: `Your job "${job.job_title}" has been accepted. The matter has been created.`,
                type: 'response_accepted',
                related_id: matterId
              });
          }
        }
      }
    } catch (notificationError) {
      console.error('Error sending acceptance notification:', notificationError);
      // Don't fail the acceptance if notification fails
    }

    return { id: matterId };
    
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
    .eq("job_id", jobId)
    .eq("lawyer_id", currentResponse.lawyer_id);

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

    try {
      await supabase
        .from("notifications")
        .insert([{
          user_id: recipientId,  // This is actually a profile ID based on schema
          title: "Counter Offer Received",
          content: `${profile.first_name} ${profile.last_name} has sent a counter offer for "${job.job_title}". Changes: ${changesSummary || "Terms updated"}. Round ${newNegotiationRound}.`,
          type: "counter_offer",
          related_id: jobId
        }]);
    } catch (notificationError) {
      console.error('Error sending counter offer notification to profile ID:', notificationError);
      // Fallback: try with auth user ID if this was for the job poster
      if (!isJobPosterCountering) {
        try {
          await supabase
            .from("notifications")
            .insert([{
              user_id: job.posted_by,
              title: "Counter Offer Received",
              content: `${profile.first_name} ${profile.last_name} has sent a counter offer for "${job.job_title}". Changes: ${changesSummary || "Terms updated"}. Round ${newNegotiationRound}.`,
              type: "counter_offer",
              related_id: jobId
            }]);
        } catch (fallbackError) {
          console.error('Error sending fallback notification:', fallbackError);
        }
      }
    }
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

// Remove the finalizeAcceptedJob function since it's now handled by the database function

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
