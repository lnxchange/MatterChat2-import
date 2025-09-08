// Payment System Migration Utilities
// This file contains utilities for managing the transition from the old payment system to the new one

import { InvoicePaymentTerms, MilestoneBreakdownStrategy } from '@/types/domains/job-form.types';
import { Milestone } from '@/types/domains/milestone.types';

/**
 * Maps legacy payment_terms to new payment system fields
 * This is used during the transition period to maintain backwards compatibility
 */
export const mapLegacyPaymentTerms = (
  legacyPaymentTerms: string,
  budgetType: string
): { 
  invoice_payment_terms: InvoicePaymentTerms; 
  milestone_breakdown_strategy: MilestoneBreakdownStrategy;
  upfront_percentage?: number;
} => {
  // Default values
  let invoice_payment_terms: InvoicePaymentTerms = 'net_30';
  let milestone_breakdown_strategy: MilestoneBreakdownStrategy = 'single_payment_at_completion';
  let upfront_percentage: number | undefined;

  // Extract invoice payment terms from legacy string
  if (legacyPaymentTerms.includes('Due on Receipt')) {
    invoice_payment_terms = 'due_on_receipt';
  } else if (legacyPaymentTerms.includes('Net 7')) {
    invoice_payment_terms = 'net_7';
  } else if (legacyPaymentTerms.includes('Net 15')) {
    invoice_payment_terms = 'net_15';
  } else if (legacyPaymentTerms.includes('Net 30')) {
    invoice_payment_terms = 'net_30';
  } else if (legacyPaymentTerms.includes('Net 60')) {
    invoice_payment_terms = 'net_60';
  } else if (legacyPaymentTerms.includes('Net 90')) {
    invoice_payment_terms = 'net_90';
  }

  // Extract milestone breakdown strategy for fixed-price jobs
  if (budgetType === 'fixed_price') {
    if (legacyPaymentTerms.includes('100% Upfront')) {
      milestone_breakdown_strategy = '100%_upfront';
    } else if (legacyPaymentTerms.includes('50% Upfront')) {
      milestone_breakdown_strategy = 'upfront_and_completion_split';
      upfront_percentage = 50;
    } else if (legacyPaymentTerms.includes('30% Upfront')) {
      milestone_breakdown_strategy = 'upfront_and_completion_split';
      upfront_percentage = 30;
    } else if (legacyPaymentTerms.includes('25% Upfront')) {
      milestone_breakdown_strategy = 'upfront_and_completion_split';
      upfront_percentage = 25;
    } else {
      milestone_breakdown_strategy = 'single_payment_at_completion';
    }
  }

  return {
    invoice_payment_terms,
    milestone_breakdown_strategy,
    upfront_percentage
  };
};

/**
 * Converts new payment system fields back to legacy format for backwards compatibility
 * This should only be used during the transition period
 */
export const toLegacyPaymentTerms = (
  invoice_payment_terms: InvoicePaymentTerms,
  milestone_breakdown_strategy?: MilestoneBreakdownStrategy,
  upfront_percentage?: number
): string => {
  let term = '';

  // Map invoice payment terms
  switch (invoice_payment_terms) {
    case 'due_on_receipt':
      term = 'Due on Receipt';
      break;
    case 'net_7':
      term = 'Net 7';
      break;
    case 'net_15':
      term = 'Net 15';
      break;
    case 'net_30':
      term = 'Net 30';
      break;
    case 'net_60':
      term = 'Net 60';
      break;
    case 'net_90':
      term = 'Net 90';
      break;
    default:
      term = 'Net 30';
  }

  // Add milestone strategy for fixed-price
  if (milestone_breakdown_strategy) {
    switch (milestone_breakdown_strategy) {
      case '100%_upfront':
        term = '100% Upfront, ' + term;
        break;
      case 'upfront_and_completion_split':
        if (upfront_percentage) {
          term = `${upfront_percentage}% Upfront, ${term}`;
        } else {
          term = '50% Upfront, ' + term;
        }
        break;
      default:
        // single_payment_at_completion or custom_milestones - no prefix needed
        break;
    }
  }

  return term;
};

/**
 * Validates payment system configuration
 */
export const validatePaymentConfiguration = (
  budget_type: string,
  milestone_breakdown_strategy?: string,
  upfront_percentage?: number,
  milestones?: Milestone[]
): { isValid: boolean; errors: string[] } => {
  const errors: string[] = [];

  if (budget_type === 'fixed_price') {
    if (!milestone_breakdown_strategy) {
      errors.push('Milestone breakdown strategy is required for fixed-price jobs');
    }

    if (milestone_breakdown_strategy === 'upfront_and_completion_split') {
      if (!upfront_percentage || upfront_percentage < 1 || upfront_percentage > 99) {
        errors.push('Upfront percentage must be between 1% and 99% for split payments');
      }
    }

    if (milestone_breakdown_strategy === 'custom_milestones') {
      if (!milestones || milestones.length === 0) {
        errors.push('At least one milestone is required for custom milestone structure');
      }
    }
  }

  return {
    isValid: errors.length === 0,
    errors
  };
};

/**
 * Legacy field deprecation status
 * Updated with realistic dates - legacy fields are now due for immediate removal
 */
export const LEGACY_FIELD_STATUS = {
  budget_range_min: {
    status: 'remove_immediately',
    replaceWith: 'Use hourly_rate or fixed_budget instead',
    removeAfter: '2025-01-01' // Already past due
  },
  budget_range_max: {
    status: 'remove_immediately', 
    replaceWith: 'Use hourly_rate or fixed_budget instead',
    removeAfter: '2025-01-01' // Already past due
  },
  hourly_rate_min: {
    status: 'remove_immediately',
    replaceWith: 'Use hourly_rate instead',
    removeAfter: '2025-01-01' // Already past due
  },
  hourly_rate_max: {
    status: 'remove_immediately',
    replaceWith: 'Use hourly_rate instead', 
    removeAfter: '2025-01-01' // Already past due
  },
  payment_terms: {
    status: 'remove_immediately',
    replaceWith: 'Use invoice_payment_terms and milestone_breakdown_strategy',
    removeAfter: '2025-01-01' // Already past due - kept only for backwards compatibility in very specific cases
  }
} as const;

/**
 * Generates migration plan for removing legacy fields
 */
export const generateLegacyFieldMigrationPlan = () => {
  const plan = {
    immediate: [] as string[],
    shortTerm: [] as string[],
    longTerm: [] as string[]
  };

  Object.entries(LEGACY_FIELD_STATUS).forEach(([field, config]) => {
    const removeDate = new Date(config.removeAfter);
    const now = new Date();
    const monthsUntilRemoval = (removeDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24 * 30);

    if (monthsUntilRemoval < 3) {
      plan.immediate.push(`${field}: ${config.replaceWith}`);
    } else if (monthsUntilRemoval < 6) {
      plan.shortTerm.push(`${field}: ${config.replaceWith}`);
    } else {
      plan.longTerm.push(`${field}: ${config.replaceWith}`);
    }
  });

  return plan;
};