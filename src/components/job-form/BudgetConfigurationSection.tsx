import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { FormSection } from "./FormSection";
import { BudgetConfiguration } from "@/types/domains/job-form.types";

interface BudgetConfigurationSectionProps {
  data: BudgetConfiguration;
  onUpdate: (field: keyof BudgetConfiguration, value: string) => void;
  paymentTermsOptions: string[];
}

export function BudgetConfigurationSection({ data, onUpdate, paymentTermsOptions }: BudgetConfigurationSectionProps) {
  return (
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
        <div className="grid md:grid-cols-2 gap-4">
          <div>
            <Label htmlFor="hourly_min">Minimum Rate (AUD/hour)</Label>
            <Input
              id="hourly_min"
              type="number"
              value={data.hourly_min || ""}
              onChange={(e) => onUpdate('hourly_min', e.target.value)}
              placeholder="150"
            />
          </div>
          <div>
            <Label htmlFor="hourly_max">Maximum Rate (AUD/hour)</Label>
            <Input
              id="hourly_max"
              type="number"
              value={data.hourly_max || ""}
              onChange={(e) => onUpdate('hourly_max', e.target.value)}
              placeholder="300"
            />
          </div>
        </div>
      )}

      {data.budget_type === "fixed_price" && (
        <div className="grid md:grid-cols-2 gap-4">
          <div>
            <Label htmlFor="fixed_min">Minimum Budget (AUD)</Label>
            <Input
              id="fixed_min"
              type="number"
              value={data.fixed_min || ""}
              onChange={(e) => onUpdate('fixed_min', e.target.value)}
              placeholder="5000"
            />
          </div>
          <div>
            <Label htmlFor="fixed_max">Maximum Budget (AUD)</Label>
            <Input
              id="fixed_max"
              type="number"
              value={data.fixed_max || ""}
              onChange={(e) => onUpdate('fixed_max', e.target.value)}
              placeholder="15000"
            />
          </div>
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
  );
}