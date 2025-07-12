import { 
  NegotiationThread, 
  JobResponse, 
  NegotiationChange, 
  ThreadStatus, 
  ResponseStatus,
  CreateCounterOfferRequest,
  NegotiationStatus
} from "@/types/domains";

/**
 * Business logic for handling job response negotiations
 */
export class NegotiationEngine {
  
  /**
   * Determine whose turn it is in the negotiation
   */
  static getWhoseTurn(thread: NegotiationThread, responses: JobResponse[]): 'job_poster' | 'lawyer' {
    if (responses.length === 0) return 'lawyer'; // Initial response expected
    
    const lastResponse = responses[responses.length - 1];
    
    // If last response was from lawyer, it's job poster's turn
    // If last response was from job poster (counter offer), it's lawyer's turn
    return lastResponse.response_type === 'counter_offer' ? 'lawyer' : 'job_poster';
  }

  /**
   * Calculate the next negotiation round number
   */
  static getNextRound(responses: JobResponse[]): number {
    return Math.max(...responses.map(r => r.negotiation_round || 0), 0) + 1;
  }

  /**
   * Validate if a counter offer can be made
   */
  static canMakeCounterOffer(
    thread: NegotiationThread, 
    currentUserId: string,
    userRole: 'job_poster' | 'lawyer'
  ): { canCounter: boolean; reason?: string } {
    if (thread.thread_status !== 'negotiating') {
      return { canCounter: false, reason: 'Negotiation is not active' };
    }

    if (thread.whose_turn !== userRole) {
      return { canCounter: false, reason: 'Not your turn to respond' };
    }

    return { canCounter: true };
  }

  /**
   * Validate if a response can be accepted
   */
  static canAcceptResponse(
    thread: NegotiationThread,
    response: JobResponse,
    currentUserId: string,
    userRole: 'job_poster' | 'lawyer'
  ): { canAccept: boolean; reason?: string } {
    if (thread.thread_status !== 'negotiating') {
      return { canAccept: false, reason: 'Negotiation is not active' };
    }

    if (response.status !== 'submitted' && response.status !== 'under_review') {
      return { canAccept: false, reason: 'Response is not in acceptable state' };
    }

    if (!response.is_active) {
      return { canAccept: false, reason: 'Response is not active' };
    }

    // Only job poster can accept lawyer responses, and vice versa
    if (userRole === 'job_poster' && thread.whose_turn !== 'job_poster') {
      return { canAccept: false, reason: 'Wait for lawyer response' };
    }

    return { canAccept: true };
  }

  /**
   * Generate change summary for counter offers
   */
  static generateChangeSummary(
    originalResponse: JobResponse,
    counterOffer: CreateCounterOfferRequest
  ): string {
    const changes: string[] = [];

    if (counterOffer.proposed_rate && counterOffer.proposed_rate !== originalResponse.proposed_rate) {
      changes.push(`Rate: $${originalResponse.proposed_rate || 0} → $${counterOffer.proposed_rate}`);
    }

    if (counterOffer.fixed_price_amount && counterOffer.fixed_price_amount !== originalResponse.fixed_price_amount) {
      changes.push(`Price: $${originalResponse.fixed_price_amount || 0} → $${counterOffer.fixed_price_amount}`);
    }

    if (counterOffer.estimated_hours && counterOffer.estimated_hours !== originalResponse.estimated_hours) {
      changes.push(`Hours: ${originalResponse.estimated_hours || 0} → ${counterOffer.estimated_hours}`);
    }

    if (counterOffer.proposed_start_date && counterOffer.proposed_start_date !== originalResponse.proposed_start_date) {
      changes.push(`Start Date: ${originalResponse.proposed_start_date || 'TBD'} → ${counterOffer.proposed_start_date}`);
    }

    if (counterOffer.estimated_delivery_date && counterOffer.estimated_delivery_date !== originalResponse.estimated_delivery_date) {
      changes.push(`Delivery: ${originalResponse.estimated_delivery_date || 'TBD'} → ${counterOffer.estimated_delivery_date}`);
    }

    return changes.length > 0 ? changes.join('; ') : 'Terms updated';
  }

  /**
   * Calculate negotiation status for UI
   */
  static getNegotiationStatus(
    thread: NegotiationThread,
    responses: JobResponse[],
    currentUserId: string,
    userRole: 'job_poster' | 'lawyer'
  ): NegotiationStatus {
    const activeResponse = responses.find(r => r.is_active);
    const totalRounds = Math.max(...responses.map(r => r.negotiation_round || 0), 0);

    return {
      status: thread.thread_status,
      whose_turn: this.getWhoseTurn(thread, responses),
      current_round: totalRounds,
      total_rounds: totalRounds,
      last_activity: thread.updated_at,
      can_accept: activeResponse ? this.canAcceptResponse(thread, activeResponse, currentUserId, userRole).canAccept : false,
      can_counter: this.canMakeCounterOffer(thread, currentUserId, userRole).canCounter,
      can_reject: thread.thread_status === 'negotiating' && thread.whose_turn === userRole
    };
  }

  /**
   * Determine if negotiation has exceeded reasonable rounds
   */
  static isNegotiationStale(responses: JobResponse[], maxRounds: number = 10): boolean {
    const rounds = Math.max(...responses.map(r => r.negotiation_round || 0), 0);
    return rounds > maxRounds;
  }

  /**
   * Calculate negotiation metrics for analytics
   */
  static calculateNegotiationMetrics(responses: JobResponse[]) {
    const rounds = Math.max(...responses.map(r => r.negotiation_round || 0), 0);
    const initialResponse = responses.find(r => r.response_type === 'initial');
    const finalResponse = responses[responses.length - 1];
    
    const rateChanges = responses
      .filter(r => r.proposed_rate)
      .map(r => r.proposed_rate!)
      .filter((rate, index, arr) => index === 0 || rate !== arr[index - 1]);

    return {
      total_rounds: rounds,
      rate_negotiations: rateChanges.length - 1,
      initial_rate: initialResponse?.proposed_rate,
      final_rate: finalResponse?.proposed_rate,
      negotiation_duration_days: initialResponse && finalResponse 
        ? Math.ceil((new Date(finalResponse.created_at).getTime() - new Date(initialResponse.created_at).getTime()) / (1000 * 60 * 60 * 24))
        : 0,
      rate_change_percentage: initialResponse?.proposed_rate && finalResponse?.proposed_rate
        ? ((finalResponse.proposed_rate - initialResponse.proposed_rate) / initialResponse.proposed_rate) * 100
        : 0
    };
  }

  /**
   * Generate status message for UI display
   */
  static getStatusMessage(
    thread: NegotiationThread,
    userRole: 'job_poster' | 'lawyer'
  ): string {
    const isYourTurn = thread.whose_turn === userRole;
    
    switch (thread.thread_status) {
      case 'negotiating':
        return isYourTurn 
          ? "Your turn - Review and respond to the proposal"
          : "Waiting for response from other party";
      case 'accepted':
        return "Negotiation completed - Response accepted";
      case 'rejected':
        return "Negotiation ended - Response rejected";
      case 'expired':
        return "Negotiation expired - No response received in time";
      case 'withdrawn':
        return "Negotiation withdrawn by respondent";
      default:
        return "Negotiation status unknown";
    }
  }
}