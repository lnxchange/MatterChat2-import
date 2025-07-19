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
  payment_terms: "Net 30",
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
    getPaymentTermsOptions
  };
}