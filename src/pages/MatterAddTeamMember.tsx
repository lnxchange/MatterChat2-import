import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useNavigate, useParams, Link } from "react-router-dom";
import Navigation from "@/components/Navigation";
import { Button } from "@/components/ui/button";
import { ArrowLeft } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useJobForm } from "@/hooks/useJobForm";
import { BasicInformationSection } from "@/components/job-form/BasicInformationSection";
import { RequirementsSection } from "@/components/job-form/RequirementsSection";
import { BudgetConfigurationSection } from "@/components/job-form/BudgetConfigurationSection";
import { DistributionSection } from "@/components/job-form/DistributionSection";
import { CreateJobRequest } from "@/types/domains";
import { JobMutations } from "@/lib/api/mutations/jobMutations";
import { JobDocumentService } from "@/services/jobDocumentService";
import { safeParseNumber, safeParseNumberOrNull } from "@/utils/numericUtils";

const MatterAddTeamMember = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { matterId } = useParams();
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);

  const { formData, updateField, getInvoicePaymentTermsOptions, getMilestoneStrategyOptions } = useJobForm();

  // Prefill distribution to selected members and set SEO title
  useEffect(() => {
    if (!user) return;
    updateField('distribution_method', 'selected_members' as any);
    document.title = `Add Team Member to Matter | ${matterId}`;
    // Optional meta description update
    const metaDesc = document.querySelector('meta[name="description"]');
    if (metaDesc) metaDesc.setAttribute('content', 'Add a team member to your matter via a targeted job post and negotiation.');
  }, [user, matterId, updateField]);

  useEffect(() => {
    if (!user) navigate('/auth');
  }, [user, navigate]);

  if (!user) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !matterId) return;

    setLoading(true);
    try {
      if (!formData.job_title || !formData.job_description || !formData.practice_area_required || !formData.scope) {
        throw new Error("Please fill in all required fields");
      }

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
      let timeout_date: string | null = null;
      let auto_timeout_hours: number | null = null;
      if (formData.job_expiry !== "no_expiry") {
        const hoursMap: Record<string, number> = { '7_days': 168, '14_days': 336, '30_days': 720, '60_days': 1440 };
        auto_timeout_hours = hoursMap[formData.job_expiry as keyof typeof hoursMap];
        const now = new Date();
        const t = new Date(now.getTime() + (auto_timeout_hours || 0) * 3600 * 1000);
        timeout_date = t.toISOString();
      }

      // Map form to CreateJobRequest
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
        matter_complexity: formData.matter_complexity === 'unknown' ? 'moderate' : formData.matter_complexity,
        document_requirements: formData.document_requirements || undefined,
        timeline_deadline: formData.timeline_deadline || undefined,
        confidentiality_level: 'medium',
        payment_type: formData.budget_type,
        payment_terms: formData.payment_terms,
        invoice_payment_terms: formData.invoice_payment_terms,
        milestone_breakdown_strategy: formData.milestone_breakdown_strategy,
        upfront_percentage: formData.upfront_percentage,
        hourly_rate: formData.budget_type === 'hourly' ? safeParseNumberOrNull(formData.hourly_rate) : undefined,
        fixed_budget: formData.budget_type === 'fixed_price' ? safeParseNumberOrNull(formData.fixed_budget) : undefined,
        estimated_expenses: safeParseNumber(formData.estimated_expenses, 0),
        expense_policy: formData.expense_policy,
        distribution_method: formData.distribution_method,
        timeout_date,
        auto_timeout_hours,
        client_payment_contingent: formData.client_payment_contingent,
        fee_split_enabled: formData.fee_split_enabled,
      };

      // Include matter_id while creating the job (cast to any to allow extra field)
      const jobWithExtras = {
        ...(jobData as any),
        matter_id: matterId,
        milestones: formData.milestones,
        expenses: formData.expenses,
        expense_policy: formData.expense_policy,
        estimated_expenses: safeParseNumber(formData.estimated_expenses, 0)
      } as any;

      const jobResult = await JobMutations.createJobWithMilestonesAndExpenses(jobWithExtras, String(user.id));

      // Create job distributions if targeted
      if (formData.distribution_method === 'selected_members' || formData.distribution_method === 'both') {
        const distributions = formData.selected_members.map(memberId => ({ job_id: jobResult.job.id, member_id: memberId }));
        try { await JobMutations.createJobDistributions(distributions); } catch (e) { console.warn('Distribution creation failed', e); }
      }

      // Upload supporting documents to job (will migrate to matter upon acceptance)
      if (formData.documents && formData.documents.length > 0) {
        try {
          await JobDocumentService.uploadJobDocuments(jobResult.job.id, formData.documents, String(user.id));
        } catch (e) {
          console.warn('Some documents failed to upload', e);
          toast({ title: 'Some files failed to upload', description: 'The job was created, but some files could not be uploaded.' });
        }
      }

      toast({
        title: 'Job Created',
        description: 'Your targeted job was created. Once accepted, the lawyer will be added to this matter.'
      });
      navigate(`/matters/${matterId}`);
    } catch (error) {
      console.error('Error creating targeted job:', error);
      toast({ title: 'Error', description: error instanceof Error ? error.message : 'Failed to create job.', variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <Navigation />
      <div className="max-w-4xl mx-auto px-3 sm:px-6 py-8">
        <div className="mb-8">
          <Link to={`/matters/${matterId}`} className="inline-flex items-center text-muted-foreground hover:text-foreground mb-4">
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Matter
          </Link>
          <h1 className="text-3xl font-bold mb-2">Add Team Member to Matter</h1>
          <p className="text-muted-foreground">Create a targeted job linked to this matter. When accepted, the lawyer joins the matter team.</p>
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
                fee_split_enabled: formData.fee_split_enabled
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

            <div className="flex items-center justify-between">
              <Link to={`/matters/${matterId}`}>
                <Button variant="outline">Cancel</Button>
              </Link>
              <Button type="submit" disabled={loading}>
                {loading ? 'Creating…' : 'Create Job'}
              </Button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};

export default MatterAddTeamMember;
