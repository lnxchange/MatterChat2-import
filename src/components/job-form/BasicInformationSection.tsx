import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { FormSection } from "./FormSection";
import { BasicJobInformation } from "@/types/domains/job-form.types";

interface BasicInformationSectionProps {
  data: BasicJobInformation;
  onUpdate: (field: keyof BasicJobInformation, value: string) => void;
}

export function BasicInformationSection({ data, onUpdate }: BasicInformationSectionProps) {
  return (
    <FormSection
      title="Basic Information"
      description="Provide essential details about the legal matter"
    >
      <div>
        <Label htmlFor="job_title">Job Title *</Label>
        <Input
          id="job_title"
          value={data.job_title}
          onChange={(e) => onUpdate('job_title', e.target.value)}
          placeholder="e.g., Commercial Contract Review and Negotiation"
          required
        />
      </div>

      <div>
        <Label htmlFor="job_description">Job Description *</Label>
        <Textarea
          id="job_description"
          value={data.job_description}
          onChange={(e) => onUpdate('job_description', e.target.value)}
          placeholder="Provide a detailed description of the legal matter, background, and requirements..."
          rows={6}
          required
        />
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        <div>
          <Label htmlFor="practice_area_required">Practice Area Required *</Label>
          <Select value={data.practice_area_required} onValueChange={(value) => onUpdate('practice_area_required', value)}>
            <SelectTrigger>
              <SelectValue placeholder="Select practice area" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="Commercial Law">Commercial Law</SelectItem>
              <SelectItem value="Corporate Law">Corporate Law</SelectItem>
              <SelectItem value="Employment Law">Employment Law</SelectItem>
              <SelectItem value="Property Law">Property Law</SelectItem>
              <SelectItem value="Litigation">Litigation</SelectItem>
              <SelectItem value="Family Law">Family Law</SelectItem>
              <SelectItem value="Criminal Law">Criminal Law</SelectItem>
              <SelectItem value="Immigration Law">Immigration Law</SelectItem>
              <SelectItem value="Intellectual Property">Intellectual Property</SelectItem>
              <SelectItem value="Tax Law">Tax Law</SelectItem>
              <SelectItem value="Other">Other</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div>
          <Label htmlFor="matter_type">Matter Type</Label>
          <Input
            id="matter_type"
            value={data.matter_type}
            onChange={(e) => onUpdate('matter_type', e.target.value)}
            placeholder="e.g., Contract drafting, Due diligence, Court appearance"
          />
        </div>
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        <div>
          <Label htmlFor="your_reference">Your Reference</Label>
          <Input
            id="your_reference"
            value={data.your_reference}
            onChange={(e) => onUpdate('your_reference', e.target.value)}
            placeholder="e.g., Matter ID, Case Number, Internal Reference"
          />
        </div>

        <div>
          <Label htmlFor="scope">Scope *</Label>
          <Select value={data.scope} onValueChange={(value) => onUpdate('scope', value)}>
            <SelectTrigger>
              <SelectValue placeholder="Select project scope" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="large">Large - Assistance on substantial projects with unpredictable timelines/costs</SelectItem>
              <SelectItem value="medium">Medium - Well-defined projects requiring substantial work (2+ weeks)</SelectItem>
              <SelectItem value="small">Small - Projects deliverable within 2 weeks or quick tasks</SelectItem>
              <SelectItem value="ongoing">Ongoing Work</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>
    </FormSection>
  );
}