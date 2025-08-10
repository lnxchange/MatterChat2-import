import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import Navigation from "@/components/Navigation";
import { JobMutations } from "@/lib/api/mutations/jobMutations";
import { CreateJobRequest } from "@/types/domains";
import { useJobForm } from "@/hooks/useJobForm";
import { BasicInformationSection } from "@/components/job-form/BasicInformationSection";
import { BudgetConfigurationSection } from "@/components/job-form/BudgetConfigurationSection";
import { RequirementsSection } from "@/components/job-form/RequirementsSection";
import { DistributionSection } from "@/components/job-form/DistributionSection";
import { safeParseNumber, safeParseNumberOrNull } from "@/utils/numericUtils";
import { JobDocumentService } from "@/services/jobDocumentService";

const PostJob = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  
  const { 
    formData, 
    updateField, 
    getInvoicePaymentTermsOptions, 
    getMilestoneStrategyOptions 
  } = useJobForm();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    setLoading(true);
    try {
      // Validation
      if (!formData.job_title || !formData.job_description || !formData.practice_area_required || !formData.scope) {
        throw new Error("Please fill in all required fields");
      }

      // Additional validation for new payment system
      if (formData.budget_type === "fixed_price") {
        if (!formData.milestone_breakdown_strategy) {
          throw new Error("Please select how you want to structure payments for your fixed-price job");
        }
        if (formData.milestone_breakdown_strategy === "upfront_and_completion_split" && !formData.upfront_percentage) {
          throw new Error("Please specify the upfront percentage for split payments");
        }
        if (formData.milestone_breakdown_strategy === "custom_milestones" && formData.milestones.length === 0) {
          throw new Error("Please add at least one milestone for custom milestone structure");
        }
      }

      if (!formData.invoice_payment_terms) {
        throw new Error("Please select when invoices should be paid");
      }

      if (formData.distribution_method === "selected_members" && formData.selected_members.length === 0) {
        throw new Error("Please select at least one member to send the job to");
      }

      // Calculate timeout date based on expiry selection
      let timeout_date = null;
      let auto_timeout_hours = null;
      
      if (formData.job_expiry !== "no_expiry") {
        const hoursMap = {
          "7_days": 7 * 24,
          "14_days": 14 * 24,
          "30_days": 30 * 24,
          "60_days": 60 * 24
        };
        
        auto_timeout_hours = hoursMap[formData.job_expiry as keyof typeof hoursMap];
        const now = new Date();
        timeout_date = new Date(now.getTime() + auto_timeout_hours * 60 * 60 * 1000);
      }

      // Map the new form structure to database fields with robust numeric conversions
      const jobData: CreateJobRequest = {
        job_title: formData.job_title,
        job_description: formData.job_description,
        practice_area_required: formData.practice_area_required,
        job_scope: formData.scope,
        matter_type: formData.matter_type || undefined,
        client_name_coded: formData.your_reference || undefined,
        urgency_level: formData.urgency_level,
        required_skills: formData.required_skills ? formData.required_skills.split(',').map(s => s.trim()) : undefined,
        location_requirements: formData.location_requirements || undefined,
        preferred_start_date: formData.preferred_start_date || undefined,
        special_requirements: formData.special_requirements || undefined,
        client_industry: formData.client_industry || undefined,
        matter_complexity: formData.matter_complexity === "unknown" ? "moderate" : formData.matter_complexity,
        document_requirements: formData.document_requirements || undefined,
        timeline_deadline: formData.timeline_deadline || undefined,
        confidentiality_level: "medium" as const,
        // Handle payment information with robust numeric conversion
        payment_type: formData.budget_type,
        payment_terms: formData.payment_terms, // Legacy field
        // New payment system fields
        invoice_payment_terms: formData.invoice_payment_terms,
        milestone_breakdown_strategy: formData.milestone_breakdown_strategy,
        upfront_percentage: formData.upfront_percentage,
        hourly_rate: formData.budget_type === "hourly" ? safeParseNumberOrNull(formData.hourly_rate) : undefined,
        fixed_budget: formData.budget_type === "fixed_price" ? safeParseNumberOrNull(formData.fixed_budget) : undefined,
        // Handle estimated expenses with safe conversion
        estimated_expenses: safeParseNumber(formData.estimated_expenses, 0),
        expense_policy: formData.expense_policy,
        // Distribution and expiry
        distribution_method: formData.distribution_method,
        timeout_date: timeout_date ? new Date(timeout_date).toISOString() : null,
        auto_timeout_hours: auto_timeout_hours ?? null,
        client_payment_contingent: formData.client_payment_contingent,
        contingent_release_days: formData.contingent_release_days ?? 60,
        release_grace_business_days: formData.release_grace_business_days ?? 5,
        fee_split_enabled: formData.fee_split_enabled,
      };

      // Create job with milestones and expenses
      // The new system will automatically generate milestones for all strategies
      const jobWithExtras = {
        ...jobData,
        milestones: formData.milestones, // Only used for custom_milestones strategy
        expenses: formData.expenses,
        expense_policy: formData.expense_policy,
        estimated_expenses: safeParseNumber(formData.estimated_expenses, 0)
      };
      
      const jobResult = await JobMutations.createJobWithMilestonesAndExpenses(jobWithExtras, String(user.id));

      // If sending to selected members, create job distributions
      if (formData.distribution_method === "selected_members" || formData.distribution_method === "both") {
        const distributions = formData.selected_members.map(memberId => ({
          job_id: jobResult.job.id,
          member_id: memberId
        }));

        try {
          await JobMutations.createJobDistributions(distributions);
        } catch (distributionError) {
          console.error('Error creating job distributions:', distributionError);
          // Don't fail the whole operation, just log the error
        }
      }

      // Upload supporting documents (job-level; will migrate to matter upon acceptance)
      if (formData.documents && formData.documents.length > 0) {
        try {
          await JobDocumentService.uploadJobDocuments(jobResult.job.id, formData.documents, String(user.id));
        } catch (uploadErr) {
          console.error('Error uploading job documents:', uploadErr);
          // Non-blocking: continue flow but inform user
          toast({
            title: "Some files failed to upload",
            description: "Your job was posted, but some supporting documents could not be uploaded.",
          });
        }
      }

      toast({
        title: "Job Posted Successfully!",
        description: formData.distribution_method === "selected_members" 
          ? `Your job has been sent to ${formData.selected_members.length} selected members.`
          : formData.distribution_method === "both"
          ? `Your job has been posted to the jobs board and sent to ${formData.selected_members.length} selected members.`
          : "Your job has been posted to the jobs board.",
      });

      navigate('/dashboard');
    } catch (error) {
      console.error('Error posting job:', error);
      toast({
        title: "Error Posting Job",
        description: error instanceof Error ? error.message : "There was an error posting your job. Please try again.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!user) {
      navigate("/auth");
    }
  }, [user, navigate]);
  
  if (!user) {
    return null;
  }

  return (
    <div className="min-h-screen bg-background">
      <Navigation />

      <div className="max-w-4xl mx-auto px-3 sm:px-6 py-8">
        <div className="mb-8">
          <Link to="/dashboard" className="inline-flex items-center text-muted-foreground hover:text-foreground mb-4">
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Dashboard
          </Link>
          <h1 className="text-3xl font-bold mb-2">Post a New Job</h1>
          <p className="text-muted-foreground">Create a detailed brief for legal professionals to review and submit proposals</p>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="space-y-8">
            <BasicInformationSection
              data={{
                job_title: formData.job_title,
                job_description: formData.job_description,
                practice_area_required: formData.practice_area_required,
                matter_type: formData.matter_type,
                your_reference: formData.your_reference,
                scope: formData.scope
              }}
              onUpdate={updateField}
            />

            <RequirementsSection
              data={{
                required_skills: formData.required_skills,
                location_requirements: formData.location_requirements,
                special_requirements: formData.special_requirements,
                client_industry: formData.client_industry,
                matter_complexity: formData.matter_complexity,
                document_requirements: formData.document_requirements,
                documents: formData.documents
              }}
              onUpdate={updateField}
            />

            <BudgetConfigurationSection
              data={{
                budget_type: formData.budget_type,
                hourly_rate: formData.hourly_rate,
                fixed_budget: formData.fixed_budget,
                payment_terms: formData.payment_terms,
                invoice_payment_terms: formData.invoice_payment_terms,
                milestone_breakdown_strategy: formData.milestone_breakdown_strategy,
                upfront_percentage: formData.upfront_percentage,
                preferred_start_date: formData.preferred_start_date,
                timeline_deadline: formData.timeline_deadline,
                urgency_level: formData.urgency_level,
                milestones: formData.milestones,
                expenses: formData.expenses,
                expense_policy: formData.expense_policy,
                estimated_expenses: formData.estimated_expenses,
                client_payment_contingent: formData.client_payment_contingent,
                fee_split_enabled: formData.fee_split_enabled,
                contingent_release_days: formData.contingent_release_days,
                release_grace_business_days: formData.release_grace_business_days,
              }}
              onUpdate={updateField}
              invoicePaymentTermsOptions={getInvoicePaymentTermsOptions()}
              milestoneStrategyOptions={getMilestoneStrategyOptions()}
            />

            <DistributionSection
              data={{
                distribution_method: formData.distribution_method,
                selected_members: formData.selected_members,
                post_to_jobs_board: formData.post_to_jobs_board,
                job_expiry: formData.job_expiry
              }}
              onUpdate={updateField}
            />

            {/* Submit */}
            <div className="flex items-center justify-between">
              <Link to="/dashboard">
                <Button variant="outline">Cancel</Button>
              </Link>
              <Button type="submit" disabled={loading}>
                {loading ? (
                  <>
                    <ArrowLeft className="h-4 w-4 mr-2 animate-spin" />
                    Posting Job...
                  </>
                ) : (
                  "Post Job"
                )}
              </Button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};

export default PostJob;
