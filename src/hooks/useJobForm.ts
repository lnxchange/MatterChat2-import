import { useReducer, useCallback } from 'react';
import { JobFormData } from '@/types/domains/job-form.types';

type JobFormAction = 
  | { type: 'UPDATE_FIELD'; field: keyof JobFormData; value: any }
  | { type: 'UPDATE_MULTIPLE'; updates: Partial<JobFormData> }
  | { type: 'RESET' };

const initialFormData: JobFormData = {
  job_title: "",
  job_description: "",
  practice_area_required: "",
  matter_type: "",
  your_reference: "",
  scope: "",
  budget_type: "hourly",
  hourly_rate: "",
  fixed_budget: "",
  timeline_deadline: "",
  urgency_level: "standard",
  required_skills: "",
  location_requirements: "Remote",
  preferred_start_date: new Date().toISOString().split('T')[0],
  special_requirements: "",
  client_industry: "",
  matter_complexity: "moderate",
  document_requirements: "",
  // Legacy field - kept for backwards compatibility
  payment_terms: "Net 30",
  // New payment system fields
  invoice_payment_terms: "net_30",
  milestone_breakdown_strategy: "single_payment_at_completion",
  upfront_percentage: undefined,
  distribution_method: "jobs_board",
  selected_members: [],
  post_to_jobs_board: false,
  documents: [],
  job_expiry: "no_expiry",
  milestones: [],
  expenses: [],
  expense_policy: {
    approval_required: true,
    auto_approval_limit: 0,
    categories: []
  },
  estimated_expenses: 0
};

function jobFormReducer(state: JobFormData, action: JobFormAction): JobFormData {
  switch (action.type) {
    case 'UPDATE_FIELD':
      return {
        ...state,
        [action.field]: action.field === 'post_to_jobs_board' 
          ? action.value === 'true' || action.value === true 
          : action.value
      };
    case 'UPDATE_MULTIPLE':
      return { ...state, ...action.updates };
    case 'RESET':
      return initialFormData;
    default:
      return state;
  }
}

export function useJobForm() {
  const [formData, dispatch] = useReducer(jobFormReducer, initialFormData);

  const updateField = useCallback((field: keyof JobFormData, value: any) => {
    dispatch({ type: 'UPDATE_FIELD', field, value });
  }, []);

  const updateMultiple = useCallback((updates: Partial<JobFormData>) => {
    dispatch({ type: 'UPDATE_MULTIPLE', updates });
  }, []);

  const resetForm = useCallback(() => {
    dispatch({ type: 'RESET' });
  }, []);

  // Updated to return only invoice payment terms (when invoices are due)
  const getInvoicePaymentTermsOptions = useCallback(() => {
    return [
      { value: "due_on_receipt", label: "Due on Receipt" },
      { value: "net_7", label: "Net 7" },
      { value: "net_15", label: "Net 15" },
      { value: "net_30", label: "Net 30" },
      { value: "net_60", label: "Net 60" },
      { value: "net_90", label: "Net 90" }
    ];
  }, []);

  // New function for milestone breakdown strategies (how fixed-price is split)
  const getMilestoneStrategyOptions = useCallback(() => {
    return [
      { value: "single_payment_at_completion", label: "Single Payment at Completion" },
      { value: "100%_upfront", label: "100% Upfront" },
      { value: "upfront_and_completion_split", label: "Upfront and Completion Split" },
      { value: "custom_milestones", label: "Custom Milestones" }
    ];
  }, []);

  // Legacy function for backwards compatibility
  const getPaymentTermsOptions = useCallback(() => {
    const baseOptions = ["Net 7", "Net 14", "Net 30", "Net 60", "Net 90", "Monthly", "Quarterly"];
    const fixedPriceOptions = ["Due on Receipt", "50% Upfront", "100% Upfront"];
    
    if (formData.budget_type === "fixed_price") {
      return [...baseOptions, ...fixedPriceOptions];
    }
    return baseOptions;
  }, [formData.budget_type]);

  return {
    formData,
    updateField,
    updateMultiple,
    resetForm,
    getPaymentTermsOptions, // Legacy - kept for backwards compatibility
    getInvoicePaymentTermsOptions,
    getMilestoneStrategyOptions
  };
}