import { supabase } from "@/integrations/supabase/client";

export interface CounterOfferData {
  parent_response_id: string;
  proposed_rate?: number;
  fixed_price_amount?: number;
  payment_terms?: string;
  estimated_hours?: number;
  proposed_start_date?: string;
  estimated_delivery_date?: string;
  counter_terms?: string;
  change_summary?: string;
}

export async function createCounterOffer(data: CounterOfferData) {
  // Get the parent response to copy job_id and lawyer_id
  const { data: parentResponse, error: parentError } = await supabase
    .from('job_responses')
    .select('job_id, lawyer_id, negotiation_round')
    .eq('id', data.parent_response_id)
    .single();

  if (parentError || !parentResponse) {
    throw new Error('Failed to find parent response');
  }

  // Mark parent response as inactive
  await supabase
    .from('job_responses')
    .update({ is_active: false })
    .eq('id', data.parent_response_id);

  // Create new counter offer response
  const { data: newResponse, error: createError } = await supabase
    .from('job_responses')
    .insert({
      job_id: parentResponse.job_id,
      lawyer_id: parentResponse.lawyer_id,
      parent_response_id: data.parent_response_id,
      negotiation_round: (parentResponse.negotiation_round || 1) + 1,
      response_type: 'counter_offer', // Set correct response type
      proposed_rate: data.proposed_rate,
      fixed_price_amount: data.fixed_price_amount,
      payment_terms: data.payment_terms,
      estimated_hours: data.estimated_hours,
      proposed_start_date: data.proposed_start_date,
      estimated_delivery_date: data.estimated_delivery_date,
      counter_terms: data.counter_terms,
      change_summary: data.change_summary,
      status: 'submitted',
      is_active: true
    })
    .select()
    .single();

  if (createError) {
    throw createError;
  }

  return newResponse;
}