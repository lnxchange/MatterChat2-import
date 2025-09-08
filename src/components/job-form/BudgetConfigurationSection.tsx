import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { FormSection } from "./FormSection";
import { BudgetConfiguration, MilestoneBreakdownStrategy, InvoicePaymentTerms } from "@/types/domains/job-form.types";
import { MilestoneBuilder } from "./MilestoneBuilder";
import { ExpenseBuilder } from "./ExpenseBuilder";
import { Milestone, JobExpense, ExpensePolicy } from "@/types/domains/milestone.types";

interface BudgetConfigurationSectionProps {
  data: BudgetConfiguration;
  onUpdate: <K extends keyof BudgetConfiguration>(field: K, value: BudgetConfiguration[K]) => void;
  invoicePaymentTermsOptions: { value: string; label: string }[];
  milestoneStrategyOptions: { value: string; label: string }[];
}

export function BudgetConfigurationSection({ 
  data, 
  onUpdate, 
  invoicePaymentTermsOptions, 
  milestoneStrategyOptions 
}: BudgetConfigurationSectionProps) {
  const fixedBudget = parseFloat(data.fixed_budget || "0") || 0;

  const handleMilestoneChange = (milestones: Milestone[]) => {
    onUpdate('milestones', milestones);
  };

  const handleExpenseChange = (expenses: JobExpense[]) => {
    const totalEstimated = expenses.reduce((sum, expense) => sum + expense.estimated_amount, 0);
    onUpdate('expenses', expenses);
    onUpdate('estimated_expenses', totalEstimated);
  };

  const handleExpensePolicyChange = (policy: ExpensePolicy) => {
    onUpdate('expense_policy', policy);
  };

  return (
    <div className="space-y-8">
      <FormSection
        title="Budget & Timeline"
        description="Specify budget type, payment terms, and project timeline"
      >
        <div>
          <Label htmlFor="budget_type">Budget Type *</Label>
          <Select value={data.budget_type} onValueChange={(value) => onUpdate('budget_type', value as "hourly" | "fixed_price" | "open_to_offer")}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="hourly">Hourly</SelectItem>
              <SelectItem value="fixed_price">Fixed Price</SelectItem>
              <SelectItem value="open_to_offer">Open to Offer</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {data.budget_type === "hourly" && (
          <div>
            <Label htmlFor="hourly_rate">Hourly Rate (AUD/hour) *</Label>
            <Input
              id="hourly_rate"
              type="number"
              value={data.hourly_rate || ""}
              onChange={(e) => onUpdate('hourly_rate', e.target.value)}
              placeholder="250"
            />
          </div>
        )}

        {data.budget_type === "fixed_price" && (
          <div>
            <Label htmlFor="fixed_budget">Project Budget (AUD) *</Label>
            <Input
              id="fixed_budget"
              type="number"
              value={data.fixed_budget || ""}
              onChange={(e) => onUpdate('fixed_budget', e.target.value)}
              placeholder="10000"
            />
          </div>
        )}

        {/* For Fixed Price Jobs: Milestone Breakdown Strategy */}
        {data.budget_type === "fixed_price" && (
          <div>
            <Label htmlFor="milestone_breakdown_strategy">How do you want to structure payments? *</Label>
            <Select 
              value={data.milestone_breakdown_strategy} 
              onValueChange={(value) => onUpdate('milestone_breakdown_strategy', value as MilestoneBreakdownStrategy)}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select payment structure" />
              </SelectTrigger>
              <SelectContent>
                {milestoneStrategyOptions.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-sm text-muted-foreground mt-1">
              This determines how your fixed budget will be broken into milestone payments
            </p>
          </div>
        )}

        {/* Upfront Percentage Input for Split Payments */}
        {data.budget_type === "fixed_price" && data.milestone_breakdown_strategy === "upfront_and_completion_split" && (
          <div>
            <Label htmlFor="upfront_percentage">Upfront Percentage (%) *</Label>
            <Input
              id="upfront_percentage"
              type="number"
              min="1"
              max="99"
              value={data.upfront_percentage || ""}
              onChange={(e) => onUpdate('upfront_percentage', parseFloat(e.target.value) || undefined)}
              placeholder="50"
            />
            <p className="text-sm text-muted-foreground mt-1">
              What percentage should be paid upfront? The remainder will be due on completion.
            </p>
          </div>
        )}

        {/* Invoice Payment Terms - applies to all jobs */}
        <div>
          <Label htmlFor="invoice_payment_terms">When should invoices be paid? *</Label>
          <Select 
            value={data.invoice_payment_terms} 
            onValueChange={(value) => onUpdate('invoice_payment_terms', value as InvoicePaymentTerms)}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {invoicePaymentTermsOptions.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <p className="text-sm text-muted-foreground mt-1">
            This determines when invoices must be paid after they're issued (applies to all milestone payments)
          </p>
        </div>

        {/* Advanced billing flags */}
        <div className="grid md:grid-cols-2 gap-4">
          <div className="flex items-center justify-between rounded-lg border p-3">
            <div>
              <Label htmlFor="client_payment_contingent">Release only after end-client pays</Label>
              <p className="text-sm text-muted-foreground">Hold milestone release until your client has paid their bill</p>
            </div>
            <Switch
              id="client_payment_contingent"
              checked={!!data.client_payment_contingent}
              onCheckedChange={(checked) => onUpdate('client_payment_contingent', checked)}
            />
          </div>
          <div className="flex items-center justify-between rounded-lg border p-3">
            <div>
              <Label htmlFor="fee_split_enabled">Enable fee split on client bill</Label>
              <p className="text-sm text-muted-foreground">Configure split after posting or during negotiation</p>
            </div>
            <Switch
              id="fee_split_enabled"
              checked={!!data.fee_split_enabled}
              onCheckedChange={(checked) => onUpdate('fee_split_enabled', checked)}
            />
          </div>
        </div>

        {data.client_payment_contingent && (
          <div className="grid md:grid-cols-2 gap-4 mt-4">
            <div>
              <Label htmlFor="contingent_release_days">Auto-release timeout (days)</Label>
              <Input
                id="contingent_release_days"
                type="number"
                min="1"
                value={String(data.contingent_release_days ?? 60)}
                onChange={(e) => onUpdate('contingent_release_days', Math.max(1, parseInt(e.target.value || '60', 10)))}
              />
              <p className="text-sm text-muted-foreground">Funds release automatically {`on the earlier of end-client payment or after N days`}. Default 60.</p>
            </div>
            <div>
              <Label htmlFor="release_grace_business_days">Grace window after client payment (business days)</Label>
              <Input
                id="release_grace_business_days"
                type="number"
                min="0"
                value={String(data.release_grace_business_days ?? 5)}
                onChange={(e) => onUpdate('release_grace_business_days', Math.max(0, parseInt(e.target.value || '5', 10)))}
              />
              <p className="text-sm text-muted-foreground">Release must occur within this window after client payment. Default 5.</p>
            </div>
          </div>
        )}

        <div className="grid md:grid-cols-2 gap-4">
          <div>
            <Label htmlFor="preferred_start_date">Preferred Start Date</Label>
            <Input
              id="preferred_start_date"
              type="date"
              value={data.preferred_start_date}
              onChange={(e) => onUpdate('preferred_start_date', e.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="timeline_deadline">Deadline</Label>
            <Input
              id="timeline_deadline"
              type="date"
              value={data.timeline_deadline}
              onChange={(e) => onUpdate('timeline_deadline', e.target.value)}
            />
          </div>
        </div>

        <div>
          <Label htmlFor="urgency_level">Urgency Level</Label>
          <Select value={data.urgency_level} onValueChange={(value) => onUpdate('urgency_level', value as "urgent" | "standard" | "flexible")}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="urgent">Urgent</SelectItem>
              <SelectItem value="standard">Standard</SelectItem>
              <SelectItem value="flexible">Flexible</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </FormSection>

      {/* Milestone Builder for Fixed Price Projects - Only show for custom milestones */}
      {data.budget_type === "fixed_price" && 
       fixedBudget > 0 && 
       data.milestone_breakdown_strategy === "custom_milestones" && (
        <MilestoneBuilder
          milestones={data.milestones || []}
          fixedBudget={fixedBudget}
          onChange={handleMilestoneChange}
        />
      )}

      {/* Expense Builder */}
      <ExpenseBuilder
        expenses={data.expenses || []}
        expensePolicy={data.expense_policy || { approval_required: true, auto_approval_limit: 0, categories: [] }}
        onChange={handleExpenseChange}
        onPolicyChange={handleExpensePolicyChange}
      />
    </div>
  );
}