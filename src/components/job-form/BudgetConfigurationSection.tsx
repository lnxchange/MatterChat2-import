import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { FormSection } from "./FormSection";
import { BudgetConfiguration } from "@/types/domains/job-form.types";
import { MilestoneBuilder } from "./MilestoneBuilder";
import { ExpenseBuilder } from "./ExpenseBuilder";
import { Milestone, JobExpense, ExpensePolicy } from "@/types/domains/milestone.types";

interface BudgetConfigurationSectionProps {
  data: BudgetConfiguration;
  onUpdate: (field: keyof BudgetConfiguration, value: any) => void;
  paymentTermsOptions: string[];
}

export function BudgetConfigurationSection({ data, onUpdate, paymentTermsOptions }: BudgetConfigurationSectionProps) {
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

        <div>
          <Label htmlFor="payment_terms">Payment Terms</Label>
          <Select value={data.payment_terms} onValueChange={(value) => onUpdate('payment_terms', value)}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {paymentTermsOptions.map((term) => (
                <SelectItem key={term} value={term}>{term}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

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

      {/* Milestone Builder for Fixed Price Projects */}
      {data.budget_type === "fixed_price" && fixedBudget > 0 && (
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