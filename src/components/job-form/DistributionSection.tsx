import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { FormSection } from "./FormSection";
import MemberSelector from "@/components/MemberSelector";
import { DistributionConfiguration } from "@/types/domains/job-form.types";

interface DistributionSectionProps {
  data: DistributionConfiguration;
  onUpdate: (field: keyof DistributionConfiguration, value: string | string[]) => void;
}

export function DistributionSection({ data, onUpdate }: DistributionSectionProps) {
  return (
    <FormSection
      title="Distribution"
      description="Choose how to distribute this job to legal professionals"
    >
      <div>
        <Label htmlFor="distribution_method">Distribution Method</Label>
        <Select 
          value={data.distribution_method} 
          onValueChange={(value) => onUpdate('distribution_method', value as "selected_members" | "jobs_board" | "both")}
        >
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="jobs_board">Jobs Board Only</SelectItem>
            <SelectItem value="selected_members">Selected Members Only</SelectItem>
            <SelectItem value="both">Both Jobs Board and Selected Members</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {(data.distribution_method === "selected_members" || data.distribution_method === "both") && (
        <div>
          <Label>Select Members</Label>
          <MemberSelector
            selectedMembers={data.selected_members}
            onMembersChange={(members) => onUpdate('selected_members', members)}
          />
        </div>
      )}

      <div>
        <Label htmlFor="job_expiry">Job Expiry</Label>
        <Select 
          value={data.job_expiry} 
          onValueChange={(value) => onUpdate('job_expiry', value as "no_expiry" | "7_days" | "14_days" | "30_days" | "60_days")}
        >
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="no_expiry">No Expiry</SelectItem>
            <SelectItem value="7_days">7 Days</SelectItem>
            <SelectItem value="14_days">14 Days</SelectItem>
            <SelectItem value="30_days">30 Days</SelectItem>
            <SelectItem value="60_days">60 Days</SelectItem>
          </SelectContent>
        </Select>
      </div>
    </FormSection>
  );
}