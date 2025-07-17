import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { FormSection } from "./FormSection";
import { FileUpload } from "@/components/FileUpload";
import { RequirementsAndDocuments } from "@/types/domains/job-form.types";

interface RequirementsSectionProps {
  data: RequirementsAndDocuments;
  onUpdate: (field: keyof RequirementsAndDocuments, value: string | File[]) => void;
}

export function RequirementsSection({ data, onUpdate }: RequirementsSectionProps) {
  return (
    <FormSection
      title="Requirements & Documents"
      description="Specify skills, location requirements, and upload relevant documents"
    >
      <div className="grid md:grid-cols-2 gap-4">
        <div>
          <Label htmlFor="required_skills">Required Skills</Label>
          <Input
            id="required_skills"
            value={data.required_skills}
            onChange={(e) => onUpdate('required_skills', e.target.value)}
            placeholder="e.g., Contract law, M&A experience, Industry knowledge"
          />
        </div>
        <div>
          <Label htmlFor="location_requirements">Location Requirements</Label>
          <Input
            id="location_requirements"
            value={data.location_requirements}
            onChange={(e) => onUpdate('location_requirements', e.target.value)}
            placeholder="e.g., Sydney, Remote, On-site meetings required"
          />
        </div>
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        <div>
          <Label htmlFor="client_industry">Client Industry</Label>
          <Input
            id="client_industry"
            value={data.client_industry}
            onChange={(e) => onUpdate('client_industry', e.target.value)}
            placeholder="e.g., Technology, Healthcare, Finance"
          />
        </div>
        <div>
          <Label htmlFor="matter_complexity">Matter Complexity</Label>
          <Select value={data.matter_complexity} onValueChange={(value) => onUpdate('matter_complexity', value as any)}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="simple">Simple</SelectItem>
              <SelectItem value="moderate">Moderate</SelectItem>
              <SelectItem value="complex">Complex</SelectItem>
              <SelectItem value="highly_complex">Highly Complex</SelectItem>
              <SelectItem value="unknown">Unknown</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <div>
        <Label htmlFor="special_requirements">Special Requirements</Label>
        <Textarea
          id="special_requirements"
          value={data.special_requirements}
          onChange={(e) => onUpdate('special_requirements', e.target.value)}
          placeholder="Any specific requirements, certifications, or constraints..."
          rows={3}
        />
      </div>

      <div>
        <Label htmlFor="document_requirements">Document Requirements</Label>
        <Textarea
          id="document_requirements"
          value={data.document_requirements}
          onChange={(e) => onUpdate('document_requirements', e.target.value)}
          placeholder="Describe any documents that need to be prepared, reviewed, or filed..."
          rows={3}
        />
      </div>

      <div>
        <Label>Supporting Documents</Label>
        <FileUpload
          files={data.documents}
          onFilesChange={(files) => onUpdate('documents', files)}
          multiple={true}
          className="mt-2"
        />
        {data.documents.length > 0 && (
          <div className="mt-2">
            <p className="text-sm text-muted-foreground">
              {data.documents.length} file(s) selected
            </p>
          </div>
        )}
      </div>
    </FormSection>
  );
}